import { Router, Request, Response } from "express";
import { OSStatus, PaymentMethod } from "@prisma/client";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

// Helper: gerar próximo número de OS
async function generateOSNumber(): Promise<string> {
  const last = await prisma.serviceOrder.findFirst({ orderBy: { id: "desc" } });
  const next = last ? parseInt(last.number.replace("OS-", "")) + 1 : 1;
  return `OS-${String(next).padStart(4, "0")}`;
}

// Helper: recalcular totais da OS
async function recalcTotals(osId: number) {
  const [services, parts, payments] = await Promise.all([
    prisma.oSService.findMany({ where: { osId } }),
    prisma.oSPart.findMany({ where: { osId } }),
    prisma.payment.findMany({ where: { osId } }),
  ]);
  const totalServices = services.reduce((s, x) => s + Number(x.total), 0);
  const totalParts = parts.reduce((s, x) => s + Number(x.total), 0);
  const paidAmount = payments.reduce((s, x) => s + Number(x.amount), 0);
  const os = await prisma.serviceOrder.findUnique({ where: { id: osId } });
  const discount = Number(os?.discount || 0);
  const totalAmount = totalServices + totalParts - discount;
  await prisma.serviceOrder.update({ where: { id: osId }, data: { totalServices, totalParts, totalAmount, paidAmount } });
  return { totalServices, totalParts, totalAmount, paidAmount };
}

// GET /api/service-orders
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const { status, search, mechanicId, page = "1", limit = "20" } = req.query;
  const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

  const where: any = {};
  if (status && status !== "all") where.status = status as OSStatus;
  if (mechanicId) where.mechanicId = parseInt(mechanicId as string);
  if (search) {
    where.OR = [
      { number: { contains: search as string, } },
      { vehicle: { plate: { contains: search as string, } } },
      { vehicle: { client: { name: { contains: search as string, } } } },
    ];
  }

  const [orders, total] = await Promise.all([
    prisma.serviceOrder.findMany({
      where, skip, take: parseInt(limit as string),
      include: {
        vehicle: { include: { client: { select: { id: true, name: true, phone: true } } } },
        mechanic: { include: { user: { select: { name: true } } } },
        _count: { select: { payments: true } },
      },
      orderBy: { entryDate: "desc" },
    }),
    prisma.serviceOrder.count({ where }),
  ]);

  res.json({ data: orders, total, page: parseInt(page as string), limit: parseInt(limit as string) });
});

// GET /api/service-orders/:id
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  const os = await prisma.serviceOrder.findUnique({
    where: { id: parseInt(req.params.id as string) },
    include: {
      vehicle: { include: { client: true } },
      mechanic: { include: { user: { select: { name: true, email: true } } } },
      services: { include: { catalog: true } },
      parts: { include: { part: true } },
      payments: { orderBy: { paidAt: "desc" } },
      checklist: true,
      history: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!os) { res.status(404).json({ error: "OS não encontrada" }); return; }
  res.json(os);
});

// POST /api/service-orders
router.post("/", async (req: Request, res: Response): Promise<void> => {
  const { vehicleId, mechanicId, complaint, diagnosis, internalNotes, kmEntry, expectedDate, services = [], parts = [] } = req.body;
  if (!vehicleId || !complaint) { res.status(400).json({ error: "vehicleId e complaint são obrigatórios" }); return; }

  const number = await generateOSNumber();
  const userName = req.user?.userId ? (await prisma.user.findUnique({ where: { id: req.user.userId }, select: { name: true } }))?.name : "Sistema";

  const os = await prisma.serviceOrder.create({
    data: {
      number,
      vehicleId: parseInt(vehicleId),
      mechanicId: mechanicId ? parseInt(mechanicId) : null,
      complaint, diagnosis, internalNotes,
      kmEntry: kmEntry ? parseInt(kmEntry) : null,
      expectedDate: expectedDate ? new Date(expectedDate) : null,
      services: {
        create: services.map((s: any) => ({
          catalogId: s.catalogId || null,
          name: s.name,
          description: s.description || null,
          quantity: s.quantity || 1,
          unitPrice: parseFloat(s.unitPrice),
          total: (s.quantity || 1) * parseFloat(s.unitPrice),
        })),
      },
      parts: {
        create: parts.map((p: any) => ({
          partId: p.partId || null,
          name: p.name,
          quantity: p.quantity || 1,
          costPrice: parseFloat(p.costPrice),
          salePrice: parseFloat(p.salePrice),
          total: (p.quantity || 1) * parseFloat(p.salePrice),
        })),
      },
      history: { create: [{ toStatus: OSStatus.BUDGET, notes: "OS criada", changedBy: userName }] },
    },
    include: {
      vehicle: { include: { client: true } },
      services: true,
      parts: true,
    },
  });

  await recalcTotals(os.id);
  const updated = await prisma.serviceOrder.findUnique({ where: { id: os.id }, include: { vehicle: { include: { client: true } }, services: true, parts: true, payments: true } });
  res.status(201).json(updated);
});

// PUT /api/service-orders/:id
router.put("/:id", async (req: Request, res: Response): Promise<void> => {
  const { mechanicId, complaint, diagnosis, internalNotes, kmEntry, expectedDate, discount } = req.body;
  const osId = parseInt(req.params.id as string);

  await prisma.serviceOrder.update({
    where: { id: osId },
    data: {
      mechanicId: mechanicId !== undefined ? (mechanicId ? parseInt(mechanicId) : null) : undefined,
      complaint, diagnosis, internalNotes,
      kmEntry: kmEntry !== undefined ? parseInt(kmEntry) : undefined,
      expectedDate: expectedDate ? new Date(expectedDate) : undefined,
      discount: discount !== undefined ? parseFloat(discount) : undefined,
    },
  });

  await recalcTotals(osId);
  const os = await prisma.serviceOrder.findUnique({ where: { id: osId }, include: { vehicle: { include: { client: true } }, mechanic: { include: { user: { select: { name: true } } } }, services: true, parts: true, payments: true, history: true } });
  res.json(os);
});

// PATCH /api/service-orders/:id/status  → avançar status
router.patch("/:id/status", async (req: Request, res: Response): Promise<void> => {
  const { status, notes } = req.body;
  const osId = parseInt(req.params.id as string);
  const os = await prisma.serviceOrder.findUnique({ where: { id: osId } });
  if (!os) { res.status(404).json({ error: "OS não encontrada" }); return; }

  const validTransitions: Record<OSStatus, OSStatus[]> = {
    BUDGET: [OSStatus.APPROVED, OSStatus.CANCELLED],
    APPROVED: [OSStatus.IN_PROGRESS],
    IN_PROGRESS: [OSStatus.WAITING_PART, OSStatus.DONE],
    WAITING_PART: [OSStatus.IN_PROGRESS],
    DONE: [OSStatus.DELIVERED],
    DELIVERED: [],
    CANCELLED: [],
  };

  if (!validTransitions[os.status].includes(status)) {
    res.status(400).json({ error: `Transição inválida: ${os.status} → ${status}` });
    return;
  }

  const userName = (await prisma.user.findUnique({ where: { id: req.user!.userId }, select: { name: true } }))?.name;
  const extraData: any = {};
  if (status === OSStatus.APPROVED) extraData.approved = true, extraData.approvedAt = new Date();
  if (status === OSStatus.DONE) extraData.completedDate = new Date();
  if (status === OSStatus.DELIVERED) extraData.deliveredDate = new Date();

  const updated = await prisma.serviceOrder.update({
    where: { id: osId },
    data: {
      status,
      ...extraData,
      history: { create: [{ fromStatus: os.status, toStatus: status, notes, changedBy: userName }] },
    },
    include: { vehicle: { include: { client: true } }, mechanic: { include: { user: { select: { name: true } } } }, services: true, parts: true, payments: true, history: { orderBy: { createdAt: "asc" } } },
  });

  res.json(updated);
});

// PATCH /api/service-orders/:id/approve
router.patch("/:id/approve", async (req: Request, res: Response): Promise<void> => {
  const osId = parseInt(req.params.id as string);
  const updated = await prisma.serviceOrder.update({
    where: { id: osId },
    data: { approved: true, approvedAt: new Date(), status: OSStatus.APPROVED },
  });
  res.json(updated);
});

// POST /api/service-orders/:id/services — adicionar serviço
router.post("/:id/services", async (req: Request, res: Response): Promise<void> => {
  const osId = parseInt(req.params.id as string);
  const { catalogId, name, description, quantity = 1, unitPrice } = req.body;
  await prisma.oSService.create({ data: { osId, catalogId: catalogId || null, name, description, quantity: parseInt(quantity), unitPrice: parseFloat(unitPrice), total: parseInt(quantity) * parseFloat(unitPrice) } });
  const totals = await recalcTotals(osId);
  res.json({ message: "Serviço adicionado", ...totals });
});

// DELETE /api/service-orders/:id/services/:serviceId
router.delete("/:id/services/:serviceId", async (req: Request, res: Response): Promise<void> => {
  const osId = parseInt(req.params.id as string);
  await prisma.oSService.delete({ where: { id: parseInt(req.params.serviceId as string) } });
  const totals = await recalcTotals(osId);
  res.json({ message: "Serviço removido", ...totals });
});

// POST /api/service-orders/:id/parts — adicionar peça
router.post("/:id/parts", async (req: Request, res: Response): Promise<void> => {
  const osId = parseInt(req.params.id as string);
  const { partId, name, quantity = 1, costPrice, salePrice } = req.body;
  await prisma.oSPart.create({ data: { osId, partId: partId || null, name, quantity: parseInt(quantity), costPrice: parseFloat(costPrice), salePrice: parseFloat(salePrice), total: parseInt(quantity) * parseFloat(salePrice) } });
  const totals = await recalcTotals(osId);
  res.json({ message: "Peça adicionada", ...totals });
});

// DELETE /api/service-orders/:id/parts/:partId
router.delete("/:id/parts/:partId", async (req: Request, res: Response): Promise<void> => {
  const osId = parseInt(req.params.id as string);
  await prisma.oSPart.delete({ where: { id: parseInt(req.params.partId as string) } });
  const totals = await recalcTotals(osId);
  res.json({ message: "Peça removida", ...totals });
});

// GET /api/service-orders/:id/print — dados para impressão
router.get("/:id/print", async (req: Request, res: Response): Promise<void> => {
  const os = await prisma.serviceOrder.findUnique({
    where: { id: parseInt(req.params.id as string) },
    include: { vehicle: { include: { client: true } }, mechanic: { include: { user: { select: { name: true } } } }, services: true, parts: true, payments: true },
  });
  if (!os) { res.status(404).json({ error: "OS não encontrada" }); return; }
  res.json(os);
});

export default router;
