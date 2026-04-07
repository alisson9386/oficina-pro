import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";

import authRoutes from "./routes/auth";
import clientRoutes from "./routes/clients";
import vehicleRoutes from "./routes/vehicles";
import mechanicRoutes from "./routes/mechanics";
import serviceOrderRoutes from "./routes/serviceOrders";
import paymentRoutes from "./routes/payments";
import catalogRoutes from "./routes/catalog";
import dashboardRoutes from "./routes/dashboard";
import partRoutes from "./routes/parts";
import reportsRoutes from "./routes/reports";
import printRoutes from "./routes/print";
import appointmentsRoutes from "./routes/appointments";
import scheduleRoutes from "./routes/schedule";
import profileRoutes from "./routes/profile";
import usersRoutes from "./routes/users";

const app = express();
const PORT = process.env.PORT || 3333;

// ─── MIDDLEWARES ─────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || "*", credentials: true }));
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── ROTAS ───────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/mechanics", mechanicRoutes);
app.use("/api/service-orders", serviceOrderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/parts", partRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/print", printRoutes);
app.use("/api/appointments", appointmentsRoutes);
app.use("/api/schedule", scheduleRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/users", usersRoutes);

// ─── HEALTH CHECK ─────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString(), version: "1.0.0" });
});

// ─── 404 ─────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Rota não encontrada" });
});

// ─── ERROR HANDLER ────────────────────────────────────────────
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Erro interno do servidor", message: err.message });
});

app.listen(PORT, () => {
  console.log(`\n🚀 OficinaPro API rodando em http://localhost:${PORT}`);
  console.log(`📊 Ambiente: ${process.env.NODE_ENV}`);
});

export default app;
