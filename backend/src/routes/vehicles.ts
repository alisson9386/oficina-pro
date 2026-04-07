import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

// GET /api/vehicles
router.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const { search, clientId, page = "1", limit = "20" } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where: any = { active: true };
    if (clientId) where.clientId = parseInt(clientId as string);
    if (search) {
      where.OR = [
        { plate: { contains: search as string } },
        { model: { contains: search as string } },
        { brand: { contains: search as string } },
        { client: { name: { contains: search as string } } },
      ];
    }

    const [vehicles, total] = await Promise.all([
      prisma.vehicle.findMany({
        where, skip, take: parseInt(limit as string),
        include: { client: { select: { id: true, name: true, phone: true } } },
        orderBy: { plate: "asc" },
      }),
      prisma.vehicle.count({ where }),
    ]);

    res.json({ data: vehicles, total, page: parseInt(page as string), limit: parseInt(limit as string) });
  } catch (error) {
    console.error("Erro ao listar veículos:", error);
    res.status(500).json({ error: "Erro ao listar veículos" });
  }
});

// GET /api/vehicles/:id
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: parseInt(req.params.id as string) },
      include: {
        client: true,
        serviceOrders: { orderBy: { entryDate: "desc" }, include: { mechanic: { include: { user: { select: { name: true } } } } } },
      },
    });
    if (!vehicle) { res.status(404).json({ error: "Veículo não encontrado" }); return; }
    res.json(vehicle);
  } catch (error) {
    console.error("Erro ao buscar veículo:", error);
    res.status(500).json({ error: "Erro ao buscar veículo" });
  }
});

// GET /api/vehicles/:id/history - NOVO: Histórico completo + alertas
router.get("/:id/history", async (req: Request, res: Response): Promise<void> => {
  try {
    const vehicleId = parseInt(req.params.id as string);
    
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: {
        client: true,
        serviceOrders: {
          where: { status: { in: ["DONE", "DELIVERED"] } },
          orderBy: { entryDate: "desc" },
          include: {
            mechanic: { include: { user: { select: { name: true } } } },
            services: true,
            parts: true,
            payments: true,
          },
        },
      },
    });

    if (!vehicle) {
      res.status(404).json({ error: "Veículo não encontrado" });
      return;
    }

    // Calcula estatísticas
    const totalOS = vehicle.serviceOrders.length;
    const totalGasto = vehicle.serviceOrders.reduce((sum, os) => sum + Number(os.totalAmount), 0);
    const mediaGasto = totalOS > 0 ? totalGasto / totalOS : 0;

    // Última manutenção
    const ultimaOS = vehicle.serviceOrders[0];
    const diasDesdeUltima = ultimaOS ? Math.floor((Date.now() - new Date(ultimaOS.entryDate).getTime()) / (1000 * 60 * 60 * 24)) : null;

    // Alertas de manutenção preventiva
    const alerts: Array<{type: string; message: string; severity: "warning" | "danger" | "info"}> = [];

    // Alerta: Sem manutenção há muito tempo
    if (!ultimaOS || diasDesdeUltima! > 180) {
      alerts.push({
        type: "maintenance_overdue",
        message: ultimaOS ? `Sem manutenção há ${diasDesdeUltima} dias` : "Veículo sem histórico de manutenção",
        severity: "danger",
      });
    } else if (diasDesdeUltima! > 90) {
      alerts.push({
        type: "maintenance_due",
        message: `Última manutenção há ${diasDesdeUltima} dias`,
        severity: "warning",
      });
    }

    // Alerta: KM alta
    if (vehicle.km && vehicle.km > 100000) {
      const ultimaTrocaOleo = vehicle.serviceOrders.find(os =>
        os.services.some(s => s.name.toLowerCase().includes("óleo") || s.name.toLowerCase().includes("oleo"))
      );
      if (!ultimaTrocaOleo || (vehicle.km - (ultimaTrocaOleo.kmEntry || 0)) > 10000) {
        alerts.push({
          type: "oil_change",
          message: "Veículo pode estar precisando de troca de óleo",
          severity: "warning",
        });
      }
    }

    // Serviços mais comuns
    const servicosCount: Record<string, number> = {};
    vehicle.serviceOrders.forEach(os => {
      os.services.forEach(s => {
        servicosCount[s.name] = (servicosCount[s.name] || 0) + 1;
      });
    });
    const topServicos = Object.entries(servicosCount)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([nome, count]) => ({ nome, count }));

    res.json({
      vehicle,
      stats: {
        totalOS,
        totalGasto,
        mediaGasto,
        diasDesdeUltima,
      },
      alerts,
      topServicos,
    });
  } catch (error) {
    console.error("Erro ao buscar histórico do veículo:", error);
    res.status(500).json({ error: "Erro ao buscar histórico" });
  }
});

// POST /api/vehicles
router.post("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const { clientId, plate, brand, model, year, color, km, fuel, chassis, notes } = req.body;
    if (!clientId || !plate || !model) {
      res.status(400).json({ error: "clientId, placa e modelo são obrigatórios" });
      return;
    }

    const existing = await prisma.vehicle.findUnique({ where: { plate: plate.toUpperCase() } });
    if (existing) {
      res.status(409).json({ error: "Placa já cadastrada" });
      return;
    }

    const vehicle = await prisma.vehicle.create({
      data: {
        clientId: parseInt(clientId),
        plate: plate.toUpperCase(),
        brand,
        model,
        year: parseInt(year),
        color,
        km: km ? parseInt(km) : null,
        fuel,
        chassis,
        notes,
      },
      include: { client: { select: { id: true, name: true } } },
    });
    res.status(201).json(vehicle);
  } catch (error) {
    console.error("Erro ao criar veículo:", error);
    res.status(500).json({ error: "Erro ao criar veículo" });
  }
});

// PUT /api/vehicles/:id
router.put("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const { clientId, plate, brand, model, year, color, km, fuel, chassis, notes } = req.body;
    const vehicle = await prisma.vehicle.update({
      where: { id: parseInt(req.params.id as string) },
      data: {
        clientId: clientId ? parseInt(clientId) : undefined,
        plate: plate?.toUpperCase(),
        brand,
        model,
        year: year ? parseInt(year) : undefined,
        color,
        km: km ? parseInt(km) : undefined,
        fuel,
        chassis,
        notes,
      },
      include: { client: { select: { id: true, name: true } } },
    });
    res.json(vehicle);
  } catch (error) {
    console.error("Erro ao atualizar veículo:", error);
    res.status(500).json({ error: "Erro ao atualizar veículo" });
  }
});

// DELETE /api/vehicles/:id
router.delete("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    await prisma.vehicle.update({
      where: { id: parseInt(req.params.id as string) },
      data: { active: false },
    });
    res.json({ message: "Veículo removido" });
  } catch (error) {
    console.error("Erro ao remover veículo:", error);
    res.status(500).json({ error: "Erro ao remover veículo" });
  }
});

export default router;
