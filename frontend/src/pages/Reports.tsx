import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Users, AlertCircle, Package } from "lucide-react";
import { api, fmtCurrency, fmtDate } from "../lib/api";

export default function ReportsPage() {
  const [tab, setTab] = useState<"revenue" | "performance" | "inactive" | "inventory">("revenue");
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().setDate(1)).toISOString().split("T")[0],
    end: new Date().toISOString().split("T")[0],
  });

  const { data: revenue } = useQuery({
    queryKey: ["reports-revenue", dateRange],
    queryFn: async () => {
      const res = await api.get("/reports/revenue", {
        params: { startDate: dateRange.start, endDate: dateRange.end },
      });
      return res.data;
    },
    enabled: tab === "revenue",
  });

  const { data: performance } = useQuery({
    queryKey: ["reports-performance", dateRange],
    queryFn: async () => {
      const res = await api.get("/reports/performance", {
        params: { startDate: dateRange.start, endDate: dateRange.end },
      });
      return res.data;
    },
    enabled: tab === "performance",
  });

  const { data: inactive } = useQuery({
    queryKey: ["reports-inactive"],
    queryFn: async () => {
      const res = await api.get("/reports/clients-inactive", { params: { days: 90 } });
      return res.data;
    },
    enabled: tab === "inactive",
  });

  const { data: inventory } = useQuery({
    queryKey: ["reports-inventory"],
    queryFn: async () => {
      const res = await api.get("/reports/inventory-alerts");
      return res.data;
    },
    enabled: tab === "inventory",
  });

  return (
    <div className="page-content">
      <div className="page-topbar">
        <div className="topbar-title">Relatórios</div>
      </div>

      {/* Filtro de Data (só para revenue e performance) */}
      {(tab === "revenue" || tab === "performance") && (
        <div className="card" style={{ marginBottom: 16, padding: 16 }}>
          <div className="form-row form-row-2" style={{ maxWidth: 480, marginBottom: 0 }}>
            <div>
              <label className="form-label">Data Início</label>
              <input
                type="date"
                className="form-control"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
              />
            </div>
            <div>
              <label className="form-label">Data Fim</label>
              <input
                type="date"
                className="form-control"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 16 }}>
        {[
          ["revenue", "Faturamento", <TrendingUp size={14} />],
          ["performance", "Performance", <Users size={14} />],
          ["inactive", "Clientes Inativos", <AlertCircle size={14} />],
          ["inventory", "Estoque Baixo", <Package size={14} />],
        ].map(([k, l, icon]) => (
          <button
            key={k as string}
            className={`tab-item ${tab === k ? "active" : ""}`}
            onClick={() => setTab(k as any)}
          >
            {icon} {l}
          </button>
        ))}
      </div>

      {/* Content */}
      {tab === "revenue" && revenue && <RevenueReport data={revenue} />}
      {tab === "performance" && performance && <PerformanceReport data={performance} />}
      {tab === "inactive" && inactive && <InactiveClientsReport data={inactive} />}
      {tab === "inventory" && inventory && <InventoryReport data={inventory} />}
    </div>
  );
}

function RevenueReport({ data }: any) {
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 16 }}>
        {[
          ["Total Faturamento", fmtCurrency(data.resumo.totalFaturamento), "var(--green)"],
          ["Total Pago", fmtCurrency(data.resumo.totalPago), "var(--blue)"],
          ["Pendente", fmtCurrency(data.resumo.totalPendente), "var(--yellow)"],
          ["Ticket Médio", fmtCurrency(data.resumo.ticketMedio), "var(--accent)"],
        ].map(([label, value, color]) => (
          <div key={label as string} className="stat-card" style={{ "--c": color } as any}>
            <div className="stat-label">{label}</div>
            <div className="stat-value">{value}</div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid-bottom">
        <div className="card">
          <div className="card-header">
            <span className="card-title">Por Mecânico</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Mecânico</th>
                <th>OS</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {data.porMecanico.map((m: any) => (
                <tr key={m.nome}>
                  <td>{m.nome}</td>
                  <td>{m.osCount}</td>
                  <td style={{ fontWeight: 700, color: "var(--green)" }}>{fmtCurrency(m.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">Serviços Mais Lucrativos</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Serviço</th>
                <th>Qtd</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {data.topServicos.map((s: any) => (
                <tr key={s.nome}>
                  <td>{s.nome}</td>
                  <td>{s.count}</td>
                  <td style={{ fontWeight: 700, color: "var(--accent)" }}>{fmtCurrency(s.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function PerformanceReport({ data }: any) {
  return (
    <div className="card">
      <table>
        <thead>
          <tr>
            <th>Mecânico</th>
            <th>OS Finalizadas</th>
            <th>Faturado</th>
            <th>Ticket Médio</th>
            <th>Tempo Médio (dias)</th>
          </tr>
        </thead>
        <tbody>
          {data.performance.map((p: any) => (
            <tr key={p.mecanico}>
              <td style={{ fontWeight: 600 }}>{p.mecanico}</td>
              <td>{p.osFinalizadas}</td>
              <td style={{ color: "var(--green)", fontWeight: 700 }}>{fmtCurrency(p.totalFaturado)}</td>
              <td>{fmtCurrency(p.ticketMedio)}</td>
              <td style={{ color: "var(--text-dim)" }}>{p.tempoMedioDias}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InactiveClientsReport({ data }: any) {
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">{data.total} clientes sem visita há {data.diasFiltro}+ dias</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Telefone</th>
            <th>Veículos</th>
            <th>Última Visita</th>
            <th>Dias</th>
          </tr>
        </thead>
        <tbody>
          {data.clientes.map((c: any) => (
            <tr key={c.id}>
              <td style={{ fontWeight: 600 }}>{c.nome}</td>
              <td>{c.telefone}</td>
              <td>{c.veiculos}</td>
              <td style={{ fontSize: 12, color: "var(--text-dim)" }}>
                {c.ultimaVisita ? fmtDate(c.ultimaVisita) : "Nunca"}
              </td>
              <td style={{ color: "var(--yellow)", fontWeight: 700 }}>{c.diasInativo || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InventoryReport({ data }: any) {
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">{data.total} peças com estoque baixo</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Peça</th>
            <th>Código</th>
            <th>Estoque</th>
            <th>Mínimo</th>
            <th>Faltam</th>
          </tr>
        </thead>
        <tbody>
          {data.pecas.map((p: any) => (
            <tr key={p.id}>
              <td style={{ fontWeight: 600 }}>{p.nome}</td>
              <td style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>{p.codigo || "—"}</td>
              <td style={{ color: "var(--red)", fontWeight: 700 }}>{p.estoque}</td>
              <td>{p.estoqueMinimo}</td>
              <td style={{ color: "var(--yellow)", fontWeight: 700 }}>{p.faltam}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}