import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";
import { OSStatus } from "@prisma/client";

const router = Router();
router.use(authenticate);

// GET /api/reports/revenue - Relatório de faturamento detalhado
router.get("/revenue", async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, mechanicId } = req.query;

    const where: any = {
      status: { in: [OSStatus.DONE, OSStatus.DELIVERED] },
      completedDate: {},
    };

    if (startDate) where.completedDate.gte = new Date(startDate as string);
    if (endDate) where.completedDate.lte = new Date(endDate as string);
    if (mechanicId) where.mechanicId = parseInt(mechanicId as string);

    const orders = await prisma.serviceOrder.findMany({
      where,
      include: {
        vehicle: { include: { client: { select: { name: true } } } },
        mechanic: { include: { user: { select: { name: true } } } },
        services: true,
        parts: true,
        payments: true,
      },
      orderBy: { completedDate: "desc" },
    });

    const totalFaturamento = orders.reduce((sum, os) => sum + Number(os.totalAmount), 0);
    const totalPago = orders.reduce((sum, os) => sum + Number(os.paidAmount), 0);
    const totalPendente = totalFaturamento - totalPago;

    // Faturamento por mecânico
    const porMecanico: Record<string, { nome: string; total: number; osCount: number }> = {};
    orders.forEach(os => {
      const mecName = os.mechanic?.user?.name || "Sem mecânico";
      if (!porMecanico[mecName]) {
        porMecanico[mecName] = { nome: mecName, total: 0, osCount: 0 };
      }
      porMecanico[mecName].total += Number(os.totalAmount);
      porMecanico[mecName].osCount += 1;
    });

    // Serviços mais lucrativos
    const servicosMap: Record<string, { nome: string; total: number; count: number }> = {};
    orders.forEach(os => {
      os.services.forEach(s => {
        if (!servicosMap[s.name]) {
          servicosMap[s.name] = { nome: s.name, total: 0, count: 0 };
        }
        servicosMap[s.name].total += Number(s.total);
        servicosMap[s.name].count += 1;
      });
    });

    const topServicos = Object.values(servicosMap)
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    // Formas de pagamento
    const formasPagamento: Record<string, number> = {};
    orders.forEach(os => {
      os.payments.forEach(p => {
        formasPagamento[p.method] = (formasPagamento[p.method] || 0) + Number(p.amount);
      });
    });

    res.json({
      periodo: { inicio: startDate, fim: endDate },
      resumo: {
        totalFaturamento,
        totalPago,
        totalPendente,
        osFinalizadas: orders.length,
        ticketMedio: orders.length > 0 ? totalFaturamento / orders.length : 0,
      },
      porMecanico: Object.values(porMecanico).sort((a, b) => b.total - a.total),
      topServicos,
      formasPagamento,
      ordens: orders,
    });
  } catch (error) {
    console.error("Erro ao gerar relatório de faturamento:", error);
    res.status(500).json({ error: "Erro ao gerar relatório" });
  }
});

// GET /api/reports/performance - Performance dos mecânicos
router.get("/performance", async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {};
    if (startDate || endDate) {
      where.completedDate = {};
      if (startDate) where.completedDate.gte = new Date(startDate as string);
      if (endDate) where.completedDate.lte = new Date(endDate as string);
    }

    const mechanics = await prisma.mechanic.findMany({
      where: { active: true, user: { isHidden: false } },
      include: {
        user: { select: { name: true } },
        serviceOrders: {
          where: { ...where, status: { in: [OSStatus.DONE, OSStatus.DELIVERED] } },
          include: { payments: true },
        },
      },
    });

    const performance = mechanics.map(mec => {
      const osFinalizadas = mec.serviceOrders.length;
      const totalFaturado = mec.serviceOrders.reduce((sum, os) => sum + Number(os.totalAmount), 0);
      const totalPago = mec.serviceOrders.reduce((sum, os) => sum + Number(os.paidAmount), 0);

      // Tempo médio de conclusão
      const tempos = mec.serviceOrders
        .filter(os => os.completedDate && os.entryDate)
        .map(os => {
          const diff = new Date(os.completedDate!).getTime() - new Date(os.entryDate).getTime();
          return diff / (1000 * 60 * 60 * 24); // dias
        });
      const tempoMedio = tempos.length > 0 ? tempos.reduce((a, b) => a + b, 0) / tempos.length : 0;

      return {
        mecanico: mec.user.name,
        osFinalizadas,
        totalFaturado,
        totalPago,
        ticketMedio: osFinalizadas > 0 ? totalFaturado / osFinalizadas : 0,
        tempoMedioDias: Math.round(tempoMedio * 10) / 10,
      };
    });

    res.json({
      performance: performance.sort((a, b) => b.totalFaturado - a.totalFaturado),
    });
  } catch (error) {
    console.error("Erro ao gerar relatório de performance:", error);
    res.status(500).json({ error: "Erro ao gerar relatório" });
  }
});

// GET /api/reports/clients-inactive - Clientes inativos
router.get("/clients-inactive", async (req: Request, res: Response): Promise<void> => {
  try {
    const { days = "90" } = req.query;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(days as string));

    // Busca todos os clientes ativos
    const allClients = await prisma.client.findMany({
      where: { active: true },
      include: {
        vehicles: {
          include: {
            serviceOrders: {
              orderBy: { entryDate: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    // Filtra clientes inativos
    const inactiveClients = allClients
      .map(client => {
        // Pega a OS mais recente de qualquer veículo do cliente
        const lastOS = client.vehicles
          .flatMap(v => v.serviceOrders)
          .sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime())[0];

        const diasInativo = lastOS
          ? Math.floor((Date.now() - new Date(lastOS.entryDate).getTime()) / (1000 * 60 * 60 * 24))
          : null;

        return {
          id: client.id,
          nome: client.name,
          telefone: client.phone,
          email: client.email,
          veiculos: client.vehicles.length,
          ultimaVisita: lastOS?.entryDate || null,
          diasInativo,
        };
      })
      .filter(c => !c.ultimaVisita || c.diasInativo! >= parseInt(days as string))
      .sort((a, b) => (b.diasInativo || 999999) - (a.diasInativo || 999999));

    res.json({
      total: inactiveClients.length,
      diasFiltro: parseInt(days as string),
      clientes: inactiveClients,
    });
  } catch (error) {
    console.error("Erro ao buscar clientes inativos:", error);
    res.status(500).json({ error: "Erro ao buscar clientes inativos" });
  }
});

// GET /api/reports/inventory-alerts - Alertas de estoque baixo
router.get("/inventory-alerts", async (req: Request, res: Response): Promise<void> => {
  try {
    const lowStockParts = await prisma.part.findMany({
      where: {
        active: true,
        stock: { lte: prisma.part.fields.minStock },
      },
      orderBy: { stock: "asc" },
    });

    const alerts = lowStockParts.map(part => ({
      id: part.id,
      nome: part.name,
      codigo: part.code,
      estoque: part.stock,
      estoqueMinimo: part.minStock,
      faltam: Math.max(0, part.minStock - part.stock),
      precoCusto: Number(part.costPrice),
      precoVenda: Number(part.salePrice),
    }));

    res.json({
      total: alerts.length,
      pecas: alerts,
    });
  } catch (error) {
    console.error("Erro ao buscar alertas de estoque:", error);
    res.status(500).json({ error: "Erro ao buscar alertas de estoque" });
  }
});

export default router;
