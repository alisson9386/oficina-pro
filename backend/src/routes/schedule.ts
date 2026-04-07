import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

// GET /api/schedule - Buscar configuração da semana
router.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const configs = await (prisma as any).scheduleConfig.findMany({
      orderBy: { dayOfWeek: "asc" },
    });

    // Se não existir configuração, cria padrão
    if (configs.length === 0) {
      const defaultSchedule = [];
      for (let day = 0; day < 7; day++) {
        defaultSchedule.push({
          dayOfWeek: day,
          isOpen: day >= 1 && day <= 5, // Seg-Sex
          openTime: "08:00",
          closeTime: "18:00",
          slotDuration: 60,
          maxSlots: 4,
        });
      }
      await (prisma as any).scheduleConfig.createMany({ data: defaultSchedule });
      const newConfigs = await (prisma as any).scheduleConfig.findMany({ orderBy: { dayOfWeek: "asc" } });
      res.json(newConfigs);
      return;
    }

    res.json(configs);
  } catch (error) {
    console.error("Erro ao buscar configuração:", error);
    res.status(500).json({ error: "Erro ao buscar configuração" });
  }
});

// PUT /api/schedule/:dayOfWeek - Atualizar dia específico
router.put("/:dayOfWeek", async (req: Request, res: Response): Promise<void> => {
  try {
    const dayOfWeek = parseInt(req.params.dayOfWeek as string);
    const { isOpen, openTime, closeTime, slotDuration, maxSlots } = req.body;

    const config = await (prisma as any).scheduleConfig.upsert({
      where: { dayOfWeek },
      update: { isOpen, openTime, closeTime, slotDuration, maxSlots },
      create: { dayOfWeek, isOpen, openTime, closeTime, slotDuration, maxSlots },
    });

    res.json(config);
  } catch (error) {
    console.error("Erro ao atualizar configuração:", error);
    res.status(500).json({ error: "Erro ao atualizar configuração" });
  }
});

export default router;