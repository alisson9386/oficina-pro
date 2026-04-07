import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import prisma from "../prisma/client";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();
router.use(authenticate);

router.get("/", async (_req: Request, res: Response): Promise<void> => {
  const mechanics = await prisma.mechanic.findMany({
    where: { active: true, user: { isHidden: false } },
    include: { user: { select: { id: true, name: true, email: true, role: true } }, _count: { select: { serviceOrders: true } } },
    orderBy: { user: { name: "asc" } },
  });
  res.json(mechanics);
});

router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  const m = await prisma.mechanic.findUnique({
    where: { id: parseInt(req.params.id as string) },
    include: { user: { select: { id: true, name: true, email: true } }, serviceOrders: { where: { status: { in: ["BUDGET","APPROVED","IN_PROGRESS","WAITING_PART"] } }, include: { vehicle: { include: { client: { select: { name: true } } } } } } },
  });
  if (!m) { res.status(404).json({ error: "Mecânico não encontrado" }); return; }
  res.json(m);
});

router.post("/", requireRole(UserRole.OWNER), async (req: Request, res: Response): Promise<void> => {
  const { name, email, password, phone, role: mecRole } = req.body;
  if (!name || !email || !password) { res.status(400).json({ error: "name, email e password obrigatórios" }); return; }
  const hashed = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { name, email, password: hashed, role: UserRole.MECHANIC, mechanic: { create: { phone, role: mecRole || "Mecânico" } } }, include: { mechanic: true } });
  res.status(201).json(user);
});

router.put("/:id", requireRole(UserRole.OWNER), async (req: Request, res: Response): Promise<void> => {
  const { name, phone, role: mecRole, active } = req.body;
  const mec = await prisma.mechanic.update({ where: { id: parseInt(req.params.id as string) }, data: { phone, role: mecRole, active } });
  if (name) await prisma.user.update({ where: { id: mec.userId }, data: { name } });
  res.json(mec);
});

export default router;
