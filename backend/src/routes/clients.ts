import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();

// ─── ROTA PÚBLICA ─────────────────────────────────────────────────────────────
//
// POST /api/clients/public/register
//
// Cadastra um cliente junto com um ou mais veículos em uma única transação.
// Não requer autenticação — usada no formulário público de cadastro.
//
// Body:
// {
//   name: string              (obrigatório)
//   phone: string             (obrigatório)
//   cpfCnpj?: string
//   email?: string
//   address?: string
//   vehicles: [              (ao menos 1 veículo obrigatório)
//     { plate, brand, model, year, color?, km?, fuel? }
//   ]
// }
//
// Comportamento:
//   - Se já existir um cliente com o mesmo CPF/CNPJ → retorna 409
//   - Para cada veículo, se a placa já existir → retorna 409 com qual placa
//   - Tudo é criado numa transação; se qualquer parte falhar, nada é salvo
// ─────────────────────────────────────────────────────────────────────────────
router.post("/public/register", async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, phone, cpfCnpj, email, address, vehicles } = req.body;

    if (!name || !phone) {
      res.status(400).json({ error: "Nome e telefone são obrigatórios" });
      return;
    }

    if (!vehicles || !Array.isArray(vehicles) || vehicles.length === 0) {
      res.status(400).json({ error: "Informe ao menos um veículo" });
      return;
    }

    for (const v of vehicles) {
      if (!v.plate || !v.brand || !v.model || !v.year) {
        res.status(400).json({ error: "Placa, marca, modelo e ano são obrigatórios para cada veículo" });
        return;
      }
    }

    if (cpfCnpj) {
      const existing = await prisma.client.findUnique({ where: { cpfCnpj } });
      if (existing) {
        res.status(409).json({ error: "CPF/CNPJ já cadastrado" });
        return;
      }
    }

    for (const v of vehicles) {
      const plate = (v.plate as string).toUpperCase().replace(/[^A-Z0-9]/g, "");
      const existing = await prisma.vehicle.findUnique({ where: { plate } });
      if (existing) {
        res.status(409).json({ error: `Placa ${plate} já está cadastrada` });
        return;
      }
    }

    const client = await prisma.$transaction(async (tx) => {
      const newClient = await tx.client.create({
        data: {
          name: name.trim(),
          phone: phone.trim(),
          cpfCnpj: cpfCnpj?.trim() || undefined,
          email: email?.trim() || undefined,
          address: address?.trim() || undefined,
        },
      });

      for (const v of vehicles) {
        const plate = (v.plate as string).toUpperCase().replace(/[^A-Z0-9]/g, "");
        await tx.vehicle.create({
          data: {
            clientId: newClient.id,
            plate,
            brand: v.brand.trim(),
            model: v.model.trim(),
            year: parseInt(v.year),
            color: v.color?.trim() || undefined,
            km: v.km ? parseInt(v.km) : undefined,
            fuel: v.fuel?.trim() || undefined,
          },
        });
      }

      return tx.client.findUnique({
        where: { id: newClient.id },
        include: { vehicles: true },
      });
    });

    res.status(201).json(client);
  } catch (error) {
    console.error("Erro ao cadastrar cliente público:", error);
    res.status(500).json({ error: "Erro ao realizar cadastro" });
  }
});

// ─── ROTAS AUTENTICADAS ───────────────────────────────────────────────────────
router.use(authenticate);

// GET /api/clients
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const { search, page = "1", limit = "20" } = req.query;
  const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

  const where = search
    ? { AND: [{ active: true }, { OR: [
        { name: { contains: search as string } },
        { cpfCnpj: { contains: search as string } },
        { phone: { contains: search as string } },
        { email: { contains: search as string } },
      ]}]}
    : { active: true };

  const [clients, total] = await Promise.all([
    prisma.client.findMany({ where, skip, take: parseInt(limit as string), include: { vehicles: { where: { active: true }, select: { id: true, plate: true, brand: true, model: true, year: true } } }, orderBy: { name: "asc" } }),
    prisma.client.count({ where }),
  ]);

  res.json({ data: clients, total, page: parseInt(page as string), limit: parseInt(limit as string) });
});

// GET /api/clients/:id
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  const client = await prisma.client.findUnique({
    where: { id: parseInt(req.params.id as string) },
    include: {
      vehicles: { where: { active: true }, include: { serviceOrders: { orderBy: { entryDate: "desc" }, take: 5, select: { id: true, number: true, status: true, totalAmount: true, entryDate: true } } } },
    },
  });
  if (!client) { res.status(404).json({ error: "Cliente não encontrado" }); return; }
  res.json(client);
});

// POST /api/clients
router.post("/", async (req: Request, res: Response): Promise<void> => {
  const { name, cpfCnpj, phone, email, address, notes } = req.body;
  if (!name) { res.status(400).json({ error: "Nome é obrigatório" }); return; }
  const client = await prisma.client.create({ data: { name, cpfCnpj, phone, email, address, notes } });
  res.status(201).json(client);
});

// PUT /api/clients/:id
router.put("/:id", async (req: Request, res: Response): Promise<void> => {
  const { name, cpfCnpj, phone, email, address, notes } = req.body;
  const client = await prisma.client.update({
    where: { id: parseInt(req.params.id as string) },
    data: { name, cpfCnpj, phone, email, address, notes },
  });
  res.json(client);
});

// DELETE /api/clients/:id (soft delete)
router.delete("/:id", async (req: Request, res: Response): Promise<void> => {
  await prisma.client.update({ where: { id: parseInt(req.params.id as string) }, data: { active: false } });
  res.json({ message: "Cliente removido" });
});

// GET /api/clients/:id/service-orders
router.get("/:id/service-orders", async (req: Request, res: Response): Promise<void> => {
  const orders = await prisma.serviceOrder.findMany({
    where: { vehicle: { clientId: parseInt(req.params.id as string) } },
    include: { vehicle: true, mechanic: { include: { user: { select: { name: true } } } } },
    orderBy: { entryDate: "desc" },
  });
  res.json(orders);
});

export default router;