import { Router, Request, Response } from "express";
import prisma from "../prisma/client";
import { authenticate } from "../middleware/auth";

const router = Router();
router.use(authenticate);

// GET /api/print/:id - Gerar dados formatados para impressão de OS
router.get("/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const osId = parseInt(req.params.id as string);

    const os = await prisma.serviceOrder.findUnique({
      where: { id: osId },
      include: {
        vehicle: {
          include: { client: true },
        },
        mechanic: {
          include: { user: { select: { name: true, email: true } } },
        },
        services: {
          include: { catalog: true },
        },
        parts: {
          include: { part: true },
        },
        payments: {
          orderBy: { paidAt: "desc" },
        },
        checklist: true,
        history: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!os) {
      res.status(404).json({ error: "OS não encontrada" });
      return;
    }

    // Formata dados para o PDF
    const pdfData = {
      os: {
        numero: os.number,
        status: os.status,
        dataEntrada: os.entryDate,
        previsao: os.expectedDate,
        conclusao: os.completedDate,
        entrega: os.deliveredDate,
        aprovado: os.approved,
        dataAprovacao: os.approvedAt,
      },
      cliente: {
        nome: os.vehicle.client.name,
        cpfCnpj: os.vehicle.client.cpfCnpj,
        telefone: os.vehicle.client.phone,
        email: os.vehicle.client.email,
        endereco: os.vehicle.client.address,
      },
      veiculo: {
        placa: os.vehicle.plate,
        marca: os.vehicle.brand,
        modelo: os.vehicle.model,
        ano: os.vehicle.year,
        cor: os.vehicle.color,
        kmEntrada: os.kmEntry,
      },
      mecanico: {
        nome: os.mechanic?.user?.name || "Não atribuído",
        funcao: os.mechanic?.role,
      },
      diagnostico: {
        reclamacao: os.complaint,
        diagnostico: os.diagnosis,
        observacoesInternas: os.internalNotes,
      },
      servicos: os.services.map(s => ({
        nome: s.name,
        descricao: s.description,
        quantidade: s.quantity,
        valorUnitario: Number(s.unitPrice),
        total: Number(s.total),
      })),
      pecas: os.parts.map(p => ({
        nome: p.name,
        quantidade: p.quantity,
        valorUnitario: Number(p.salePrice),
        total: Number(p.total),
      })),
      valores: {
        servicos: Number(os.totalServices),
        pecas: Number(os.totalParts),
        desconto: Number(os.discount),
        total: Number(os.totalAmount),
        pago: Number(os.paidAmount),
        pendente: Number(os.totalAmount) - Number(os.paidAmount),
      },
      pagamentos: os.payments.map(p => ({
        forma: p.method,
        valor: Number(p.amount),
        data: p.paidAt,
        observacoes: p.notes,
      })),
      checklist: os.checklist,
    };

    res.json(pdfData);
  } catch (error) {
    console.error("Erro ao gerar dados para impressão:", error);
    res.status(500).json({ error: "Erro ao gerar dados para impressão" });
  }
});

export default router;
