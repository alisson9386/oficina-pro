import { Router, Request, Response } from "express";
import { OSStatus } from "@prisma/client";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

// GET /api/dashboard
router.get("/", async (_req: Request, res: Response): Promise<void> => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

  const [
    totalClients,
    totalVehicles,
    openOS,
    doneOS,
    monthRevenue,
    lastMonthRevenue,
    pendingAmount,
    osToday,
    overdueOS,
    osByStatus,
    recentOS,
    topMechanics,
  ] = await Promise.all([
    prisma.client.count({ where: { active: true } }),
    prisma.vehicle.count({ where: { active: true } }),
    prisma.serviceOrder.count({ where: { status: { in: [OSStatus.BUDGET, OSStatus.APPROVED, OSStatus.IN_PROGRESS, OSStatus.WAITING_PART] } } }),
    prisma.serviceOrder.count({ where: { status: OSStatus.DONE } }),

    // Faturado no mês (paidAmount de OS finalizadas/entregues)
    prisma.serviceOrder.aggregate({
      where: { status: { in: [OSStatus.DONE, OSStatus.DELIVERED] }, completedDate: { gte: startOfMonth } },
      _sum: { paidAmount: true },
    }),

    // Faturado no mês anterior
    prisma.serviceOrder.aggregate({
      where: { status: { in: [OSStatus.DONE, OSStatus.DELIVERED] }, completedDate: { gte: startOfLastMonth, lte: endOfLastMonth } },
      _sum: { paidAmount: true },
    }),

    // A receber
    prisma.serviceOrder.findMany({
      where: { status: { not: { in: [OSStatus.DELIVERED, OSStatus.CANCELLED] } } },
      select: { totalAmount: true, paidAmount: true },
    }).then((list) => list.reduce((s, x) => s + Math.max(0, Number(x.totalAmount) - Number(x.paidAmount)), 0)),

    // OS abertas hoje
    prisma.serviceOrder.count({ where: { entryDate: { gte: new Date(now.setHours(0, 0, 0, 0)) } } }),

    // OS atrasadas
    prisma.serviceOrder.findMany({
      where: { status: { in: [OSStatus.BUDGET, OSStatus.APPROVED, OSStatus.IN_PROGRESS, OSStatus.WAITING_PART] }, expectedDate: { lt: new Date() } },
      select: { id: true, number: true, expectedDate: true, vehicle: { select: { plate: true, client: { select: { name: true } } } } },
    }),

    // OS por status
    prisma.serviceOrder.groupBy({ by: ["status"], _count: { status: true } }),

    // OS recentes
    prisma.serviceOrder.findMany({
      take: 8,
      orderBy: { entryDate: "desc" },
      include: { vehicle: { include: { client: { select: { name: true } } } }, mechanic: { include: { user: { select: { name: true } } } } },
    }),

    // Top mecânicos por OS concluídas no mês
    prisma.mechanic.findMany({
      where: { active: true, user: { isHidden: false } },
      include: {
        user: { select: { name: true } },
        _count: { select: { serviceOrders: true } },
        serviceOrders: {
          where: { status: { in: [OSStatus.DONE, OSStatus.DELIVERED] }, completedDate: { gte: startOfMonth } },
          select: { totalAmount: true },
        },
      },
    }),
  ]);

  const monthRev = Number(monthRevenue._sum.paidAmount || 0);
  const lastMonthRev = Number(lastMonthRevenue._sum.paidAmount || 0);
  const revGrowth = lastMonthRev > 0 ? ((monthRev - lastMonthRev) / lastMonthRev) * 100 : 0;

  const statusMap = osByStatus.reduce((acc: Record<string, number>, x) => {
    acc[x.status] = x._count.status;
    return acc;
  }, {});

  const mechanics = topMechanics
    .map((m) => ({
      id: m.id,
      name: m.user.name,
      role: m.role,
      totalOS: m._count.serviceOrders,
      monthOS: m.serviceOrders.length,
      monthRevenue: m.serviceOrders.reduce((s, o) => s + Number(o.totalAmount), 0),
    }))
    .sort((a, b) => b.monthOS - a.monthOS);

  res.json({
    kpis: {
      totalClients,
      totalVehicles,
      openOS,
      doneOS,
      monthRevenue: monthRev,
      lastMonthRevenue: lastMonthRev,
      revGrowth,
      pendingAmount,
      osToday,
      overdueCount: overdueOS.length,
    },
    overdueOS,
    osByStatus: statusMap,
    recentOS,
    topMechanics: mechanics,
  });
});

// GET /api/dashboard/revenue  → dados para gráfico dos últimos 6 meses
router.get("/revenue", authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const months = [];
    const d = new Date();
    for (let i = 5; i >= 0; i--) {
      const start = new Date(d.getFullYear(), d.getMonth() - i, 1);
      const end = new Date(d.getFullYear(), d.getMonth() - i + 1, 0, 23, 59, 59);

      const [agg, count] = await Promise.all([
        prisma.serviceOrder.aggregate({
          where: {
            status: { in: [OSStatus.DONE, OSStatus.DELIVERED] },
            completedDate: { gte: start, lte: end },
          },
          _sum: { paidAmount: true },
        }),
        // ADICIONAR ESTA CONTAGEM
        prisma.serviceOrder.count({
          where: {
            status: { in: [OSStatus.DONE, OSStatus.DELIVERED] },
            completedDate: { gte: start, lte: end },
          },
        }),
      ]);

      months.push({
        month: start.toLocaleDateString("pt-BR", { month: "short" }),
        revenue: Number(agg._sum.paidAmount || 0),
        osCount: count, // ADICIONAR ESTE CAMPO
      });
    }
    res.json(months);
  } catch (error) {
    console.error("Erro ao buscar receita:", error);
    res.status(500).json({ error: "Erro ao buscar receita" });
  }
});

export default router;
