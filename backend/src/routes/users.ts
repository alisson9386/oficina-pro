import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";
import { UserRole } from "@prisma/client";

const router = Router();
router.use(authenticate);

// Middleware: só admin
const adminOnly = (req: Request, res: Response, next: Function) => {
  if (req.user?.role !== "OWNER") {
    res.status(403).json({ error: "Acesso negado" });
    return;
  }
  next();
};

// GET /api/users - Listar todos os usuários (ADMIN)
router.get("/", adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
        mechanic: {
          select: {
            phone: true,
            role: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    res.json(users);
  } catch (error) {
    console.error("Erro ao listar usuários:", error);
    res.status(500).json({ error: "Erro ao listar usuários" });
  }
});

// PUT /api/users/:id/password - Admin alterar senha de qualquer usuário
router.put("/:id/password", adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const { newPassword } = req.body;
    const userId = parseInt(req.params.id as string);

    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ error: "Senha deve ter no mínimo 6 caracteres" });
      return;
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    res.json({ message: "Senha alterada com sucesso" });
  } catch (error) {
    console.error("Erro ao alterar senha:", error);
    res.status(500).json({ error: "Erro ao alterar senha" });
  }
});

// PATCH /api/users/:id/toggle - Ativar/Desativar usuário
router.patch("/:id/toggle", adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = parseInt(req.params.id as string);

    // Não pode desativar a si mesmo
    if (userId === req.user!.userId) {
      res.status(400).json({ error: "Você não pode desativar sua própria conta" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      res.status(404).json({ error: "Usuário não encontrado" });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { active: !user.active },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
      },
    });

    res.json(updated);
  } catch (error) {
    console.error("Erro ao alterar status:", error);
    res.status(500).json({ error: "Erro ao alterar status" });
  }
});

// PUT /api/users/:id/role - Alterar role do usuário
router.put("/:id/role", adminOnly, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = parseInt(req.params.id as string);
    const { role } = req.body;

    if (!["OWNER", "MECHANIC", "RECEPTIONIST"].includes(role)) {
      res.status(400).json({ error: "Role inválida" });
      return;
    }

    // Não pode remover próprio admin
    if (userId === req.user!.userId && role !== "OWNER") {
      res.status(400).json({ error: "Você não pode remover seu próprio acesso de admin" });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role: role as UserRole },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
      },
    });

    res.json(updated);
  } catch (error) {
    console.error("Erro ao alterar role:", error);
    res.status(500).json({ error: "Erro ao alterar role" });
  }
});

export default router;