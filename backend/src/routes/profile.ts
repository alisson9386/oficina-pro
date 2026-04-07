import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

// GET /api/profile - Dados do usuário logado
router.get("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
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
    });

    if (!user) {
      res.status(404).json({ error: "Usuário não encontrado" });
      return;
    }

    res.json(user);
  } catch (error) {
    console.error("Erro ao buscar perfil:", error);
    res.status(500).json({ error: "Erro ao buscar perfil" });
  }
});

// PUT /api/profile/password - Alterar própria senha
router.put("/password", async (req: Request, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: "Senhas atual e nova são obrigatórias" });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ error: "Nova senha deve ter no mínimo 6 caracteres" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
    });

    if (!user) {
      res.status(404).json({ error: "Usuário não encontrado" });
      return;
    }

    // Verifica senha atual
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      res.status(401).json({ error: "Senha atual incorreta" });
      return;
    }

    // Atualiza senha
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: req.user!.userId },
      data: { password: hashedPassword },
    });

    res.json({ message: "Senha alterada com sucesso" });
  } catch (error) {
    console.error("Erro ao alterar senha:", error);
    res.status(500).json({ error: "Erro ao alterar senha" });
  }
});

export default router;