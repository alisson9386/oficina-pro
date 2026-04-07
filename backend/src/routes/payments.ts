import { Router, Request, Response } from "express";
import { PaymentMethod } from "@prisma/client";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

router.post("/", async (req: Request, res: Response): Promise<void> => {
  const { osId, method, amount, installments, notes, paidAt } = req.body;
  if (!osId || !method || !amount) { res.status(400).json({ error: "osId, method e amount são obrigatórios" }); return; }
  const payment = await prisma.payment.create({
    data: { osId: parseInt(osId), method: method as PaymentMethod, amount: parseFloat(amount), installments: installments ? parseInt(installments) : null, notes, paidAt: paidAt ? new Date(paidAt) : new Date() },
  });
  const all = await prisma.payment.findMany({ where: { osId: parseInt(osId) } });
  const paidAmount = all.reduce((s, p) => s + Number(p.amount), 0);
  await prisma.serviceOrder.update({ where: { id: parseInt(osId) }, data: { paidAmount } });
  res.status(201).json(payment);
});

router.delete("/:id", async (req: Request, res: Response): Promise<void> => {
  const payment = await prisma.payment.findUnique({ where: { id: parseInt(req.params.id as string) } });
  if (!payment) { res.status(404).json({ error: "Pagamento não encontrado" }); return; }
  await prisma.payment.delete({ where: { id: payment.id } });
  const all = await prisma.payment.findMany({ where: { osId: payment.osId } });
  const paidAmount = all.reduce((s, p) => s + Number(p.amount), 0);
  await prisma.serviceOrder.update({ where: { id: payment.osId }, data: { paidAmount } });
  res.json({ message: "Pagamento removido" });
});

export default router;
