// prisma/seed.ts
import { PrismaClient, OSStatus, PaymentMethod, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // ─── USERS ────────────────────────────────────────────────
  const ownerUser = await prisma.user.upsert({
    where: { email: "dono@oficina.com" },
    update: {},
    create: {
      name: "Antonio",
      email: "dono@oficina.com",
      password: await bcrypt.hash("oficina123", 10),
      role: UserRole.OWNER,
      mechanic: { create: { phone: "(31) 99000-0001", role: "Dono / Mecânico Chefe" } },
    },
  });

  const mec1 = await prisma.user.upsert({
    where: { email: "roberto@oficina.com" },
    update: {},
    create: {
      name: "Roberto Silva",
      email: "roberto@oficina.com",
      password: await bcrypt.hash("oficina123", 10),
      role: UserRole.MECHANIC,
      mechanic: { create: { phone: "(31) 99111-2222", role: "Mecânico" } },
    },
  });

  const mec2 = await prisma.user.upsert({
    where: { email: "marcos@oficina.com" },
    update: {},
    create: {
      name: "Marcos Lima",
      email: "marcos@oficina.com",
      password: await bcrypt.hash("oficina123", 10),
      role: UserRole.MECHANIC,
      mechanic: { create: { phone: "(31) 99333-4444", role: "Auxiliar" } },
    },
  });

  // ─── CATÁLOGO DE SERVIÇOS ──────────────────────────────────
  const services = await Promise.all([
    prisma.serviceCatalog.upsert({ where: { id: 1 }, update: {}, create: { name: "Troca de Óleo + Filtro", basePrice: 80, estimatedTime: 30 } }),
    prisma.serviceCatalog.upsert({ where: { id: 2 }, update: {}, create: { name: "Alinhamento e Balanceamento", basePrice: 120, estimatedTime: 60 } }),
    prisma.serviceCatalog.upsert({ where: { id: 3 }, update: {}, create: { name: "Freios Dianteiros (par)", basePrice: 280, estimatedTime: 90 } }),
    prisma.serviceCatalog.upsert({ where: { id: 4 }, update: {}, create: { name: "Revisão Geral 30.000 km", basePrice: 350, estimatedTime: 180 } }),
    prisma.serviceCatalog.upsert({ where: { id: 5 }, update: {}, create: { name: "Troca de Correia Dentada", basePrice: 420, estimatedTime: 240 } }),
    prisma.serviceCatalog.upsert({ where: { id: 6 }, update: {}, create: { name: "Diagnóstico Eletrônico", basePrice: 90, estimatedTime: 60 } }),
    prisma.serviceCatalog.upsert({ where: { id: 7 }, update: {}, create: { name: "Troca de Amortecedor (par)", basePrice: 360, estimatedTime: 120 } }),
    prisma.serviceCatalog.upsert({ where: { id: 8 }, update: {}, create: { name: "Higienização do Ar-Condicionado", basePrice: 150, estimatedTime: 90 } }),
  ]);

  // ─── CLIENTES ─────────────────────────────────────────────
  const client1 = await prisma.client.upsert({
    where: { cpfCnpj: "123.456.789-00" },
    update: {},
    create: { name: "Carlos Mendes", cpfCnpj: "123.456.789-00", phone: "(31) 99812-3456", email: "carlos@email.com", address: "Rua das Flores, 123 - BH" },
  });
  const client2 = await prisma.client.upsert({
    where: { cpfCnpj: "987.654.321-00" },
    update: {},
    create: { name: "Ana Paula Rocha", cpfCnpj: "987.654.321-00", phone: "(31) 98765-4321", email: "ana@email.com", address: "Av. Contorno, 456 - BH" },
  });
  const client3 = await prisma.client.upsert({
    where: { cpfCnpj: "456.789.123-00" },
    update: {},
    create: { name: "João Ferreira", cpfCnpj: "456.789.123-00", phone: "(31) 97654-3210", email: "joao@email.com", address: "Rua das Pedras, 789 - BH" },
  });

  // ─── VEÍCULOS ─────────────────────────────────────────────
  const v1 = await prisma.vehicle.upsert({ where: { plate: "ABC-1234" }, update: {}, create: { clientId: client1.id, plate: "ABC-1234", brand: "Volkswagen", model: "Gol", year: 2018, color: "Branco", km: 85000, fuel: "Flex" } });
  const v2 = await prisma.vehicle.upsert({ where: { plate: "GHI-9012" }, update: {}, create: { clientId: client2.id, plate: "GHI-9012", brand: "Honda", model: "Civic", year: 2021, color: "Preto", km: 32000, fuel: "Gasolina" } });
  const v3 = await prisma.vehicle.upsert({ where: { plate: "JKL-3456" }, update: {}, create: { clientId: client3.id, plate: "JKL-3456", brand: "Chevrolet", model: "Onix", year: 2020, color: "Vermelho", km: 54000, fuel: "Flex" } });

  const ownerMechanic = await prisma.mechanic.findUnique({ where: { userId: ownerUser.id } });
  const mec1Mechanic = await prisma.mechanic.findUnique({ where: { userId: mec1.id } });

  // ─── ORDENS DE SERVIÇO ────────────────────────────────────
  const os1 = await prisma.serviceOrder.upsert({
    where: { number: "OS-0001" },
    update: {},
    create: {
      number: "OS-0001", vehicleId: v1.id, mechanicId: ownerMechanic!.id,
      status: OSStatus.IN_PROGRESS, complaint: "Motor fazendo barulho ao acelerar, freios duros",
      diagnosis: "Correia do alternador desgastada, pastilhas de freio no limite",
      internalNotes: "Verificar também o nível do líquido de freio",
      kmEntry: 85000, entryDate: new Date("2026-02-10"), expectedDate: new Date("2026-02-17"),
      approved: true, approvedAt: new Date("2026-02-10"),
      totalServices: 360, totalParts: 140, totalAmount: 500, paidAmount: 0,
      services: { create: [
        { catalogId: 3, name: "Freios Dianteiros (par)", quantity: 1, unitPrice: 280, total: 280 },
        { catalogId: 1, name: "Troca de Óleo + Filtro", quantity: 1, unitPrice: 80, total: 80 },
      ]},
      parts: { create: [
        { name: "Pastilha Freio Bosch", quantity: 1, costPrice: 80, salePrice: 140, total: 140 },
      ]},
      history: { create: [{ toStatus: OSStatus.BUDGET, notes: "OS criada", changedBy: "Carlos Proprietário" }, { fromStatus: OSStatus.BUDGET, toStatus: OSStatus.IN_PROGRESS, notes: "Aprovado pelo cliente", changedBy: "Carlos Proprietário" }] },
    },
  });

  const os2 = await prisma.serviceOrder.upsert({
    where: { number: "OS-0002" },
    update: {},
    create: {
      number: "OS-0002", vehicleId: v2.id, mechanicId: mec1Mechanic!.id,
      status: OSStatus.BUDGET, complaint: "Carro puxando para o lado direito",
      kmEntry: 32000, entryDate: new Date("2026-02-14"), expectedDate: new Date("2026-02-18"),
      approved: false,
      totalServices: 120, totalParts: 0, totalAmount: 120, paidAmount: 0,
      services: { create: [{ catalogId: 2, name: "Alinhamento e Balanceamento", quantity: 1, unitPrice: 120, total: 120 }] },
      history: { create: [{ toStatus: OSStatus.BUDGET, notes: "OS criada, aguardando aprovação", changedBy: "Carlos Proprietário" }] },
    },
  });

  const os3 = await prisma.serviceOrder.upsert({
    where: { number: "OS-0003" },
    update: {},
    create: {
      number: "OS-0003", vehicleId: v3.id, mechanicId: ownerMechanic!.id,
      status: OSStatus.DONE, complaint: "Revisão dos 50.000 km",
      diagnosis: "Filtros trocados, freios OK, amortecedores com 30% de vida",
      internalNotes: "Recomendar troca dos amortecedores na próxima visita",
      kmEntry: 54000, entryDate: new Date("2026-02-08"), expectedDate: new Date("2026-02-12"),
      completedDate: new Date("2026-02-12"), approved: true, approvedAt: new Date("2026-02-08"),
      totalServices: 440, totalParts: 110, totalAmount: 550, paidAmount: 550,
      services: { create: [
        { catalogId: 4, name: "Revisão Geral 30.000 km", quantity: 1, unitPrice: 350, total: 350 },
        { catalogId: 6, name: "Diagnóstico Eletrônico", quantity: 1, unitPrice: 90, total: 90 },
      ]},
      parts: { create: [
        { name: "Filtro de Ar Mann", quantity: 1, costPrice: 35, salePrice: 65, total: 65 },
        { name: "Filtro de Óleo WIX", quantity: 1, costPrice: 25, salePrice: 45, total: 45 },
      ]},
      payments: { create: [{ method: PaymentMethod.PIX, amount: 550, notes: "Pago na entrega", paidAt: new Date("2026-02-12") }] },
      history: { create: [{ toStatus: OSStatus.DONE, notes: "Serviço concluído", changedBy: "Carlos Proprietário" }] },
    },
  });

  console.log("✅ Seed completo!");
  console.log("\n📋 Credenciais de acesso:");
  console.log("  Dono:     dono@oficina.com     / oficina123");
  console.log("  Mecânico: roberto@oficina.com  / oficina123");
  console.log("  Auxiliar: marcos@oficina.com   / oficina123");
}

main().catch(console.error).finally(() => prisma.$disconnect());
