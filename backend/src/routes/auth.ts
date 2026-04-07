import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();

// POST /api/auth/login
router.post("/login", async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;
  if (!email || !password) { res.status(400).json({ error: "Email e senha obrigatórios" }); return; }

  const user = await prisma.user.findUnique({
    where: { email },
    include: { mechanic: true },
  });

  if (!user || !user.active) { res.status(401).json({ error: "Credenciais inválidas" }); return; }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) { res.status(401).json({ error: "Credenciais inválidas" }); return; }

  const token = jwt.sign(
    { userId: user.id, role: user.role, mechanicId: user.mechanic?.id },
    process.env.JWT_SECRET as string,
    { expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as `${number}${"s" | "m" | "h" | "d"}` }
  );

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, mechanicId: user.mechanic?.id },
  });
});

// GET /api/auth/me
router.get("/me", authenticate, async (req: Request, res: Response): Promise<void> => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { id: true, name: true, email: true, role: true, mechanic: { select: { id: true, role: true } } },
  });
  if (!user) { res.status(404).json({ error: "Usuário não encontrado" }); return; }
  res.json(user);
});

// POST /api/auth/change-password
router.post("/change-password", authenticate, async (req: Request, res: Response): Promise<void> => {
  const { currentPassword, newPassword } = req.body;
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
  if (!user) { res.status(404).json({ error: "Usuário não encontrado" }); return; }

  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) { res.status(400).json({ error: "Senha atual incorreta" }); return; }

  const hashed = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id: user.id }, data: { password: hashed } });
  res.json({ message: "Senha alterada com sucesso" });
});

export default router;
