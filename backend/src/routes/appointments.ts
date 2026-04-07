import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();

// GET /api/appointments/public/services - Serviços agendáveis (PÚBLICO)
router.get("/public/services", async (req: Request, res: Response): Promise<void> => {
  try {
    const services = await prisma.serviceCatalog.findMany({
      where: { active: true, bookable: true },
      select: {
        id: true,
        name: true,
        description: true,
        basePrice: true,
        estimatedTime: true,
      },
      orderBy: { name: "asc" },
    });
    res.json(services);
  } catch (error) {
    console.error("Erro ao listar serviços:", error);
    res.status(500).json({ error: "Erro ao listar serviços" });
  }
});

// GET /api/appointments/public/availability - Horários disponíveis (PÚBLICO)
router.get("/public/availability", async (req: Request, res: Response): Promise<void> => {
  try {
    const { date, serviceId } = req.query;
    if (!date || !serviceId) {
      res.status(400).json({ error: "date e serviceId são obrigatórios" });
      return;
    }

    const [year, month, day] = (date as string).split("-").map(Number);
    const targetDate = new Date(year, month - 1, day);
    const dayOfWeek = targetDate.getDay();

    const config = await (prisma as any).scheduleConfig.findUnique({
      where: { dayOfWeek },
    });

    if (!config || !config.isOpen) {
      res.json({ available: false, slots: [] });
      return;
    }

    const slots = generateTimeSlots(
      config.openTime,
      config.closeTime,
      config.slotDuration
    );

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingAppointments = await (prisma as any).appointment.findMany({
      where: {
        scheduledDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      select: { scheduledTime: true },
    });

    const bookedTimes = existingAppointments.map((a: { scheduledTime: any }) => a.scheduledTime);

    const availableSlots = slots.map((time) => ({
      time,
      available: !bookedTimes.includes(time),
    }));

    res.json({
      available: true,
      date: date,
      slots: availableSlots,
      config: {
        maxSlots: config.maxSlots,
        slotDuration: config.slotDuration,
      },
    });
  } catch (error) {
    console.error("Erro ao buscar disponibilidade:", error);
    res.status(500).json({ error: "Erro ao buscar disponibilidade" });
  }
});

// POST /api/appointments/public/book - Criar agendamento (PÚBLICO)
router.post("/public/book", async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      clientName,
      clientPhone,
      clientEmail,
      vehiclePlate,
      vehicleBrand,
      vehicleModel,
      vehicleYear,
      serviceId,
      scheduledDate,
      scheduledTime,
      notes,
      address,
      addressNumber,
      neighborhood,
      city,
      state,
      zipCode,
    } = req.body;

    if (!clientName || !clientPhone || !vehiclePlate || !vehicleBrand || !vehicleModel || !vehicleYear || !serviceId || !scheduledDate || !scheduledTime) {
      res.status(400).json({ error: "Dados obrigatórios faltando" });
      return;
    }

    const date = new Date(scheduledDate);
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const existing = await (prisma as any).appointment.count({
      where: {
        scheduledDate: { gte: startOfDay, lte: endOfDay },
        scheduledTime,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
    });

    const config = await (prisma as any).scheduleConfig.findUnique({
      where: { dayOfWeek: date.getDay() },
    });

    if (existing >= (config?.maxSlots || 1)) {
      res.status(409).json({ error: "Horário já está lotado" });
      return;
    }

    const appointment = await (prisma as any).appointment.create({
      data: {
        clientName,
        clientPhone,
        clientEmail,
        vehiclePlate: vehiclePlate.toUpperCase(),
        vehicleBrand,
        vehicleModel,
        vehicleYear,
        serviceId: parseInt(serviceId),
        scheduledDate: date,
        scheduledTime,
        notes,
        address,
        addressNumber,
        neighborhood,
        city,
        state,
        zipCode,
      },
      include: { service: true },
    });

    res.status(201).json(appointment);
  } catch (error) {
    console.error("Erro ao criar agendamento:", error);
    res.status(500).json({ error: "Erro ao criar agendamento" });
  }
});

// ─── NOVA ROTA ────────────────────────────────────────────────────────────────
// GET /api/appointments/monthly-summary?year=2025&month=4 (AUTENTICADO)
// Retorna por dia do mês a contagem de agendamentos por status,
// para que o calendário frontend possa exibir indicadores visuais.
//
// Resposta exemplo:
// {
//   "2025-04-07": { "PENDING": 2, "CONFIRMED": 1, "CANCELLED": 0, "COMPLETED": 0 },
//   "2025-04-10": { "PENDING": 0, "CONFIRMED": 3, "CANCELLED": 0, "COMPLETED": 1 }
// }
// ─────────────────────────────────────────────────────────────────────────────
router.get("/monthly-summary", authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { year, month } = req.query;

    if (!year || !month) {
      res.status(400).json({ error: "year e month são obrigatórios" });
      return;
    }

    const y = parseInt(year as string);
    const m = parseInt(month as string); // 1-based

    const startOfMonth = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(y, m, 0, 23, 59, 59, 999); // dia 0 do próximo mês = último dia do mês atual

    const appointments = await (prisma as any).appointment.findMany({
      where: {
        scheduledDate: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
      select: {
        scheduledDate: true,
        status: true,
      },
    });

    // Agrupa por data (YYYY-MM-DD) e status
    const summary: Record<string, Record<string, number>> = {};

    for (const apt of appointments) {
      const d = apt.scheduledDate as Date;
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
      if (!summary[key]) {
        summary[key] = { PENDING: 0, CONFIRMED: 0, CANCELLED: 0, COMPLETED: 0 };
      }
      const s = apt.status as string;
      if (summary[key][s] !== undefined) {
        summary[key][s]++;
      } else {
        summary[key][s] = 1;
      }
    }

    res.json(summary);
  } catch (error) {
    console.error("Erro ao buscar resumo mensal:", error);
    res.status(500).json({ error: "Erro ao buscar resumo mensal" });
  }
});
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/appointments - Listar agendamentos (AUTENTICADO)
router.get("/", authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { date, status } = req.query;
    const where: any = {};

    if (date) {
      const targetDate = new Date(date as string);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);
      where.scheduledDate = { gte: startOfDay, lte: endOfDay };
    }

    if (status) {
      where.status = status;
    }

    const appointments = await (prisma as any).appointment.findMany({
      where,
      include: { service: true },
      orderBy: [{ scheduledDate: "asc" }, { scheduledTime: "asc" }],
    });

    res.json(appointments);
  } catch (error) {
    console.error("Erro ao listar agendamentos:", error);
    res.status(500).json({ error: "Erro ao listar agendamentos" });
  }
});

// PATCH /api/appointments/:id/status - Atualizar status (AUTENTICADO)
router.patch("/:id/status", authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { status } = req.body;
    const appointment = await (prisma as any).appointment.update({
      where: { id: parseInt(req.params.id as string) },
      data: { status },
      include: { service: true },
    });
    res.json(appointment);
  } catch (error) {
    console.error("Erro ao atualizar agendamento:", error);
    res.status(500).json({ error: "Erro ao atualizar agendamento" });
  }
});

// Função auxiliar para gerar slots de tempo
function generateTimeSlots(start: string, end: string, duration: number): string[] {
  const slots: string[] = [];
  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);

  let current = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  while (current < endMinutes) {
    const h = Math.floor(current / 60);
    const m = current % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    current += duration;
  }

  return slots;
}

export default router;