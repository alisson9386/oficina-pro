import { useQuery } from "@tanstack/react-query";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { AlertTriangle, TrendingUp, TrendingDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { dashboardApi, fmtCurrency, fmtDate, STATUS_LABELS, STATUS_COLORS, OSStatus } from "../lib/api";
import { useAuth } from "../hooks/useAuth";

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "OWNER";

  const { data: dash, isLoading } = useQuery({ 
    queryKey: ["dashboard"], 
    queryFn: () => dashboardApi.get(), 
    select: (r) => r.data 
  });
  
  const { data: revenue } = useQuery({ 
    queryKey: ["dashboard-revenue"], 
    queryFn: () => dashboardApi.revenue(), 
    select: (r) => r.data 
  });

  if (isLoading) return <div className="page-content"><div style={{ color: "var(--text-dim)", padding: 40 }}>Carregando...</div></div>;

  const k = dash?.kpis;
  
  // Stats adaptados por role
  interface Stat {
    label: string;
    value: any;
    icon: string;
    c: string;
    delta?: string | null;
    up?: boolean;
  }

  const stats: Stat[] = isAdmin ? [
    { label: "OS Abertas", value: k?.openOS ?? 0, icon: "🔧", c: "var(--accent)", delta: k?.osToday ? `+${k.osToday} hoje` : null },
    { label: "Faturado no Mês", value: fmtCurrency(k?.monthRevenue ?? 0), icon: "💰", c: "var(--green)", delta: k?.revGrowth != null ? `${k.revGrowth >= 0 ? "+" : ""}${k.revGrowth.toFixed(1)}% vs mês anterior` : null, up: (k?.revGrowth ?? 0) >= 0 },
    { label: "A Receber", value: fmtCurrency(k?.pendingAmount ?? 0), icon: "📋", c: "var(--yellow)" },
    { label: "Clientes", value: k?.totalClients ?? 0, icon: "👤", c: "var(--blue)", delta: `${k?.totalVehicles ?? 0} veículos` },
  ] : [
    { label: "OS Abertas", value: k?.openOS ?? 0, icon: "🔧", c: "var(--accent)", delta: k?.osToday ? `+${k.osToday} hoje` : null },
    { label: "OS Finalizadas", value: k?.doneOS ?? 0, icon: "✅", c: "var(--green)", delta: "Este mês" },
    { label: "Clientes", value: k?.totalClients ?? 0, icon: "👤", c: "var(--blue)", delta: `${k?.totalVehicles ?? 0} veículos` },
    { label: "Veículos", value: k?.totalVehicles ?? 0, icon: "🚗", c: "var(--purple)" },
  ];

  const STATUS_ORDER: OSStatus[] = ["BUDGET", "APPROVED", "IN_PROGRESS", "WAITING_PART", "DONE", "DELIVERED"];
  const totalOS = Object.values(dash?.osByStatus ?? {}).reduce((s: number, v: any) => s + v, 0);

  // Transforma revenue em contagem de OS para não-admin
  const chartData = isAdmin 
    ? revenue 
    : revenue?.map((item: any) => ({
        month: item.month,
        count: item.osCount || 0, // Assumindo que o backend retorna osCount
      }));

  return (
    <div className="page-content">
      {/* Topbar */}
      <div className="page-topbar">
        <div className="topbar-title">Dashboard</div>
        <span style={{ fontSize: 12, color: "var(--text-dim)" }} className="hide-mobile">
          {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
        </span>
        {(k?.overdueCount ?? 0) > 0 && (
          <div style={{ 
            display: "flex", 
            alignItems: "center", 
            gap: 6, 
            background: "rgba(239,68,68,0.1)", 
            border: "1px solid rgba(239,68,68,0.25)", 
            color: "#F87171", 
            padding: "5px 12px", 
            borderRadius: "var(--radius-sm)", 
            fontSize: 12 
          }}>
            <AlertTriangle size={13} /> {k?.overdueCount} OS atrasada{k!.overdueCount > 1 ? "s" : ""}
          </div>
        )}
      </div>

      {/* KPI Stats */}
      <div className="stat-grid">
        {stats.map((s) => (
          <div className="stat-card" key={s.label} style={{ "--c": s.c } as any}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            {s.delta && (
              <div className="stat-delta" style={{ 
                color: s.up != null ? (s.up ? "var(--green)" : "var(--red)") : "var(--text-dim)", 
                display: "flex", 
                alignItems: "center", 
                gap: 4 
              }}>
                {s.up != null && (s.up ? <TrendingUp size={12} /> : <TrendingDown size={12} />)}
                {s.delta}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Overdue alerts */}
      {(dash?.overdueOS?.length ?? 0) > 0 && (
        <div className="alert alert-warn" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20 }}>
          <AlertTriangle size={14} />
          <strong>OS atrasadas:</strong> {dash!.overdueOS.map((o: any) => `${o.number} (${o.vehicle?.client?.name ?? ""})`).join(" · ")}
        </div>
      )}

      <div className="dashboard-grid-main">
        {/* Chart - Adaptado por role */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">
              {isAdmin ? "Receita — Últimos 6 Meses" : "Ordens de Serviço — Últimos 6 Meses"}
            </span>
          </div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData ?? []} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="chart-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF4D00" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#FF4D00" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fill: "#4A4B58", fontSize: 11 }} 
                  axisLine={false} 
                  tickLine={false} 
                />
                <YAxis 
                  tick={{ fill: "#4A4B58", fontSize: 11 }} 
                  axisLine={false} 
                  tickLine={false} 
                  tickFormatter={(v) => isAdmin ? `R$${(v/1000).toFixed(0)}k` : v}
                />
                <Tooltip
                  contentStyle={{ 
                    background: "var(--bg-elevated)", 
                    border: "1px solid var(--border-strong)", 
                    borderRadius: 8, 
                    fontSize: 12 
                  }}
                  formatter={(v: any) => isAdmin 
                    ? [fmtCurrency(v), "Recebido"] 
                    : [v, "OS Finalizadas"]
                  }
                />
                <Area 
                  type="monotone" 
                  dataKey={isAdmin ? "revenue" : "count"} 
                  stroke="#FF4D00" 
                  strokeWidth={2} 
                  fill="url(#chart-grad)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* OS por Status */}
        <div className="card">
          <div className="card-header"><span className="card-title">Status das OS</span></div>
          <div className="card-body">
            {STATUS_ORDER.map((s) => {
              const count = dash?.osByStatus?.[s] ?? 0;
              const pct = totalOS ? Math.round((count / totalOS) * 100) : 0;
              const sc = STATUS_COLORS[s];
              return (
                <div key={s} style={{ marginBottom: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                    <span style={{ color: sc.color, fontWeight: 600 }}>{STATUS_LABELS[s]}</span>
                    <span style={{ color: "var(--text-dim)" }}>{count}</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${pct}%`, background: sc.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="dashboard-grid-bottom">
        {/* Recent OS - Adaptado */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">OS Recentes</span>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate("/os")}>Ver todas →</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nº</th>
                  <th>Cliente</th>
                  <th>Status</th>
                  {isAdmin && <th>Total</th>}
                </tr>
              </thead>
              <tbody>
                {(dash?.recentOS ?? []).slice(0, 7).map((o: any) => {
                  const sc = STATUS_COLORS[o.status as OSStatus];
                  return (
                    <tr key={o.id} className="clickable" onClick={() => navigate(`/os/${o.id}`)}>
                      <td style={{ 
                        fontFamily: "var(--font-mono)", 
                        color: "var(--accent)", 
                        fontWeight: 600, 
                        fontSize: 12 
                      }}>
                        {o.number}
                      </td>
                      <td style={{ color: "var(--text-primary)", fontSize: 13 }}>
                        {o.vehicle?.client?.name ?? "-"}
                      </td>
                      <td>
                        <span 
                          className="badge" 
                          style={{ 
                            background: sc.bg + "22", 
                            color: sc.color, 
                            border: `1px solid ${sc.color}30` 
                          }}
                        >
                          {STATUS_LABELS[o.status as OSStatus]}
                        </span>
                      </td>
                      {isAdmin && (
                        <td style={{ fontWeight: 600 }}>
                          {fmtCurrency(Number(o.totalAmount))}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Mechanics - Adaptado */}
        <div className="card">
          <div className="card-header"><span className="card-title">Mecânicos — Mês</span></div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>OS Mês</th>
                  {isAdmin && <th>Receita</th>}
                </tr>
              </thead>
              <tbody>
                {(dash?.topMechanics ?? []).map((m: any, i: number) => (
                  <tr key={m.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <div style={{ 
                          width: 26, 
                          height: 26, 
                          borderRadius: 6, 
                          background: "var(--accent-dim)", 
                          border: "1px solid var(--accent)", 
                          display: "flex", 
                          alignItems: "center", 
                          justifyContent: "center", 
                          fontSize: 11, 
                          fontWeight: 700, 
                          color: "var(--accent)", 
                          fontFamily: "var(--font-display)", 
                          flexShrink: 0 
                        }}>
                          {m.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()}
                        </div>
                        <span style={{ color: "var(--text-primary)", fontSize: 13 }}>{m.name}</span>
                      </div>
                    </td>
                    <td style={{ 
                      fontWeight: 700, 
                      color: m.monthOS > 0 ? "var(--accent)" : "var(--text-dim)" 
                    }}>
                      {m.monthOS}
                    </td>
                    {isAdmin && (
                      <td style={{ color: "var(--green)", fontWeight: 600, fontSize: 13 }}>
                        {fmtCurrency(m.monthRevenue)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}