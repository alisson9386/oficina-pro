import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, TrendingUp, AlertTriangle, Clock, DollarSign, Wrench } from "lucide-react";
import { api, fmtCurrency, fmtDate, OSStatus, STATUS_COLORS, STATUS_LABELS } from "../lib/api";
import { ReactElement, JSXElementConstructor, ReactNode, ReactPortal, Key } from "react";

export default function VehicleHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["vehicle-history", id],
    queryFn: async () => {
      const res = await api.get(`/vehicles/${id}/history`);
      return res.data;
    },
  });

  if (isLoading || !data) {
    return <div className="page-content" style={{ padding: 40, color: "var(--text-dim)" }}>Carregando histórico...</div>;
  }

  const { vehicle, stats, alerts, topServicos } = data;

  return (
    <div className="page-content">
      {/* Header */}
      <div className="page-topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate("/veiculos")}>
          <ArrowLeft size={13} /> Voltar
        </button>
        <div className="topbar-title">Histórico Completo</div>
        <span className="plate-tag" style={{ fontSize: 14 }}>{vehicle.plate}</span>
      </div>

      {/* Vehicle Info */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
            <div>
              <div className="form-label">Veículo</div>
              <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>
                {vehicle.brand} {vehicle.model} {vehicle.year}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 2 }}>{vehicle.color}</div>
            </div>
            <div>
              <div className="form-label">Proprietário</div>
              <div style={{ fontSize: 14, color: "var(--text-primary)" }}>{vehicle.client.name}</div>
              <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 2 }}>{vehicle.client.phone}</div>
            </div>
            <div>
              <div className="form-label">KM Atual</div>
              <div style={{ fontSize: 15, fontWeight: 600, fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>
                {vehicle.km?.toLocaleString("pt-BR") || "—"} km
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 16 }}>
        {[
          { label: "OS Finalizadas", value: stats.totalOS, icon: <Wrench size={18} />, color: "var(--blue)" },
          { label: "Total Gasto", value: fmtCurrency(stats.totalGasto), icon: <DollarSign size={18} />, color: "var(--green)" },
          { label: "Ticket Médio", value: fmtCurrency(stats.mediaGasto), icon: <TrendingUp size={18} />, color: "var(--accent)" },
          {
            label: "Última Visita",
            value: stats.diasDesdeUltima ? `${stats.diasDesdeUltima} dias atrás` : "Nunca",
            icon: <Clock size={18} />,
            color: "var(--text-dim)",
          },
        ].map((s, i) => (
          <div key={i} className="stat-card" style={{ "--c": s.color } as any}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          {alerts.map((alert: { severity: string; message: string | number | boolean | ReactElement<any, string | JSXElementConstructor<any>> | Iterable<ReactNode> | ReactPortal | null | undefined; }, i: Key | null | undefined) => (
            <div
              key={i}
              className="alert"
              style={{
                background: alert.severity === "danger" ? "rgba(239,68,68,0.1)" : "rgba(245,158,11,0.1)",
                border: `1px solid ${alert.severity === "danger" ? "#EF4444" : "#F59E0B"}`,
                color: alert.severity === "danger" ? "#FCA5A5" : "#FCD34D",
                marginBottom: 8,
              }}
            >
              <AlertTriangle size={16} />
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      <div className="dashboard-grid-main">
        {/* Timeline */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Histórico de Serviços</span>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {vehicle.serviceOrders.length === 0 ? (
              <div style={{ textAlign: "center", padding: 20, color: "var(--text-dim)" }}>
                Nenhum serviço realizado
              </div>
              ) : (
              vehicle.serviceOrders.map((os: any) => {
                const cfg = STATUS_COLORS[os.status as OSStatus];
                return (
                  <div
                    key={os.id}
                    style={{
                      borderLeft: `3px solid ${cfg.color}`,
                      paddingLeft: 12,
                      paddingBottom: 12,
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                      <div>
                        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 13 }}>{os.number}</span>
                        <span className="badge" style={{ background: cfg.bg + "22", color: cfg.color, marginLeft: 8 }}>
                          {STATUS_LABELS[os.status as OSStatus]}
                        </span>
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 700, color: "var(--green)" }}>
                        {fmtCurrency(Number(os.totalAmount))}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-dim)", marginBottom: 6 }}>
                      {fmtDate(os.entryDate)} • {os.mechanic?.user?.name || "Sem mecânico"}
                    </div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      {os.services.length} serviço(s) • {os.parts.length} peça(s)
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Top Services */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Serviços Mais Comuns</span>
          </div>
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {topServicos.length === 0 ? (
              <div style={{ textAlign: "center", padding: 20, color: "var(--text-dim)", fontSize: 13 }}>
                Sem histórico
              </div>
            ) : (
              topServicos.map((s: any, i: number) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    background: "var(--bg-base)",
                    borderRadius: 6,
                  }}
                >
                  <span style={{ fontSize: 13, color: "var(--text-primary)" }}>{s.nome}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "var(--accent)",
                      background: "var(--accent-dim)",
                      padding: "2px 8px",
                      borderRadius: 12,
                    }}
                  >
                    {s.count}x
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
