import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";
const router = Router();
router.use(authenticate);
router.get("/", async (_req, res: Response) => {
  const catalog = await prisma.serviceCatalog.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  res.json(catalog);
});
router.post("/", async (req: Request, res: Response) => {
  const { name, description, basePrice, estimatedTime, bookable } = req.body;
  const item = await prisma.serviceCatalog.create({ data: { name, description: description  ?? null, basePrice: parseFloat(basePrice), estimatedTime: estimatedTime ? parseInt(estimatedTime) : null,  bookable: bookable ?? false } });
  res.status(201).json(item);
});
router.put("/:id", async (req: Request, res: Response) => {
  const { name, description, basePrice, estimatedTime, active, bookable } = req.body;
  const item = await prisma.serviceCatalog.update({ where: { id: parseInt(req.params.id as string) }, data: { name, description: description ?? null, basePrice: basePrice ? parseFloat(basePrice) : undefined, estimatedTime: estimatedTime ? parseInt(estimatedTime) : undefined, active, bookable: bookable ?? false } });
  res.json(item);
});
router.delete("/:id", async (req: Request, res: Response) => {
  await prisma.serviceCatalog.update({ where: { id: parseInt(req.params.id as string) }, data: { active: false } });
  res.json({ message: "Serviço desativado" });
});
export default router;
