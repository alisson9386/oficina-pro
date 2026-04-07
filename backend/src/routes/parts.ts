import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";
const router = Router();
router.use(authenticate);
router.get("/", async (req: Request, res: Response) => {
  const { search } = req.query;
  const where: any = { active: true };
  if (search) where.OR = [{ name: { contains: search as string,  } }, { code: { contains: search as string,  } }];
  const parts = await prisma.part.findMany({ where, orderBy: { name: "asc" } });
  res.json(parts);
});
router.post("/", async (req: Request, res: Response) => {
  const { name, code, brand, unit, costPrice, salePrice, stock, minStock } = req.body;
  const part = await prisma.part.create({ data: { name, code, brand, unit: unit || "un", costPrice: parseFloat(costPrice), salePrice: parseFloat(salePrice), stock: parseInt(stock) || 0, minStock: parseInt(minStock) || 0 } });
  res.status(201).json(part);
});
router.put("/:id", async (req: Request, res: Response) => {
  const { name, code, brand, unit, costPrice, salePrice, stock, minStock, active } = req.body;
  const part = await prisma.part.update({ where: { id: parseInt(req.params.id as string) }, data: { name, code, brand, unit, costPrice: costPrice ? parseFloat(costPrice) : undefined, salePrice: salePrice ? parseFloat(salePrice) : undefined, stock: stock !== undefined ? parseInt(stock) : undefined, minStock: minStock !== undefined ? parseInt(minStock) : undefined, active } });
  res.json(part);
});
export default router;
