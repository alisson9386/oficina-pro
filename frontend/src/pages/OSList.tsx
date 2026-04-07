import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search, AlertTriangle, ChevronLeft, ChevronRight, Wrench } from "lucide-react";
import {
  ordersApi,
  STATUS_LABELS,
  STATUS_COLORS,
  fmtCurrency,
  fmtDate,
  OSStatus,
  ServiceOrder,
} from "../lib/api";
import OSFormModal from "../components/OSFormModal";

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: "all", label: "Todas" },
  { key: "BUDGET", label: "Orçamento" },
  { key: "APPROVED", label: "Aprovadas" },
  { key: "IN_PROGRESS", label: "Em Manutenção" },
  { key: "WAITING_PART", label: "Aguard. Peça" },
  { key: "DONE", label: "Finalizadas" },
  { key: "DELIVERED", label: "Entregues" },
];

export default function OSListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);

  // Abre o modal de nova OS quando vier do atalho N → /os?new=1
  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setShowForm(true);
      navigate("/os", { replace: true });
    }
  }, [searchParams, navigate]);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["os-list", status, search, page],
    queryFn: () =>
      ordersApi.list({
        status: status === "all" ? undefined : status,
        search: search || undefined,
        page,
        limit: 15,
      }),
    select: (r) => r.data,
  });

  const now = new Date();
  const isOverdue = (o: ServiceOrder) =>
    ["BUDGET", "APPROVED", "IN_PROGRESS", "WAITING_PART"].includes(o.status) &&
    o.expectedDate &&
    new Date(o.expectedDate) < now;

  const totalPages = data ? Math.ceil(data.total / 15) : 1;

  return (
    <>
      <style>{`
        /* ═══════════════════════════════════════
           OS LIST — mobile-first, zero overflow
           ═══════════════════════════════════════ */

        .osl-wrap {
          display: flex;
          flex-direction: column;
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
          box-sizing: border-box;
        }

        /* ── Busca mobile ── */
        .osl-search-row {
          padding: 10px 14px;
          background: var(--bg-surface);
          border-bottom: 1px solid var(--border);
          width: 100%;
          box-sizing: border-box;
        }
        .osl-search-inner {
          position: relative;
          display: flex;
          align-items: center;
        }
        .osl-search-ico {
          position: absolute;
          left: 10px;
          color: var(--text-dim);
          pointer-events: none;
        }
        .osl-search-input {
          width: 100%;
          height: 38px;
          padding: 0 12px 0 32px;
          border-radius: 9px;
          border: 1px solid var(--border);
          background: var(--bg-elevated);
          color: var(--text-primary);
          font-size: 14px;
          font-family: var(--font-body);
          outline: none;
          box-sizing: border-box;
        }
        .osl-search-input::placeholder { color: var(--text-dim); }
        .osl-search-input:focus { border-color: var(--accent); }

        /* ── Tabs ── */
        .osl-tabs {
        /* BASE = mobile */
        display: flex;
        gap: 4px;                    /* gap menor no mobile */
        padding: 8px 10px;           /* padding mais compacto */
        overflow-x: auto;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch; /* scroll suave no iOS */
        background: var(--bg-surface);
        border-bottom: 1px solid var(--border);
        box-sizing: border-box;
        flex-shrink: 0;
        }

        .osl-tabs::-webkit-scrollbar {
          display: none;               /* esconde scrollbar no Chrome/Safari */
        }

        /* desktop */
        @media (min-width: 768px) {
          .osl-tabs {
            gap: 6px;
            padding: 10px 14px;
          }
        }
        .osl-tabs::-webkit-scrollbar { display: none; }
        .osl-tab {
          flex-shrink: 0;
          height: 30px;
          padding: 0 12px;
          border-radius: 8px;
          border: 1px solid var(--border);
          background: transparent;
          color: var(--text-secondary);
          font-size: 12.5px;
          font-weight: 500;
          font-family: var(--font-body);
          cursor: pointer;
          white-space: nowrap;
          -webkit-tap-highlight-color: transparent;
          transition: background 0.12s, color 0.12s, border-color 0.12s;
        }
        .osl-tab.active {
          background: var(--accent);
          border-color: var(--accent);
          color: #fff;
          font-weight: 700;
        }

        /* ── Lista ── */
        .osl-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 12px 14px 90px;
          width: 100%;
          box-sizing: border-box;
          overflow-x: hidden;
        }

        /* ── Card ── */
        .osl-card {
          width: 100%;
          box-sizing: border-box;
          background: var(--bg-surface);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 13px 14px;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          overflow: hidden;
          transition: border-color 0.12s;
        }
        .osl-card:active {
          border-color: var(--accent);
          background: var(--bg-elevated);
        }

        /* L1: número + badge */
        .osl-l1 {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 6px;
          min-width: 0;
        }
        .osl-num {
          font-family: var(--font-mono);
          font-size: 12.5px;
          font-weight: 700;
          color: var(--accent);
          display: flex;
          align-items: center;
          gap: 5px;
          flex-shrink: 0;
        }
        .osl-badge {
          display: inline-flex;
          align-items: center;
          height: 20px;
          padding: 0 8px;
          border-radius: 5px;
          font-size: 10.5px;
          font-weight: 700;
          white-space: nowrap;
          flex-shrink: 0;
        }

        /* L2: cliente + placa */
        .osl-l2 {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 10px;
          min-width: 0;
        }
        .osl-client {
          font-size: 14.5px;
          font-weight: 600;
          color: var(--text-primary);
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          flex: 1;
        }
        .osl-vehicle-col {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
          flex-shrink: 0;
        }
        .osl-plate {
          font-family: var(--font-mono);
          font-size: 11.5px;
          font-weight: 700;
          color: var(--text-primary);
          background: var(--bg-elevated);
          border: 1px solid var(--border-strong);
          border-radius: 4px;
          padding: 2px 6px;
          letter-spacing: 0.8px;
          white-space: nowrap;
        }
        .osl-vmodel {
          font-size: 10.5px;
          color: var(--text-dim);
          white-space: nowrap;
          max-width: 120px;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .osl-hr {
          height: 1px;
          background: var(--border);
          margin: 0 0 10px;
        }

        /* L3: datas + valores */
        .osl-l3 {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 8px;
          min-width: 0;
        }
        .osl-dates {
          display: flex;
          gap: 14px;
          flex-shrink: 0;
        }
        .osl-date-col { display: flex; flex-direction: column; gap: 1px; }
        .osl-dlabel {
          font-size: 9.5px;
          color: var(--text-dim);
          text-transform: uppercase;
          letter-spacing: 0.5px;
          font-weight: 600;
        }
        .osl-dval { font-size: 12px; color: var(--text-secondary); white-space: nowrap; }
        .osl-dval.late { color: var(--red); font-weight: 700; }

        .osl-money {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 3px;
          flex-shrink: 0;
        }
        .osl-total {
          font-size: 14.5px;
          font-weight: 700;
          color: var(--text-primary);
          white-space: nowrap;
        }
        .osl-paid-row { display: flex; align-items: center; gap: 5px; }
        .osl-paid { font-size: 11px; font-weight: 600; white-space: nowrap; }
        .osl-bar {
          width: 40px; height: 3px; border-radius: 2px;
          background: var(--bg-base); overflow: hidden; flex-shrink: 0;
        }
        .osl-bar-fill { height: 100%; border-radius: 2px; transition: width 0.3s; }

        /* Footer mecânico */
        .osl-footer {
          margin-top: 9px;
          padding-top: 8px;
          border-top: 1px solid var(--border);
          display: flex;
          align-items: center;
          gap: 5px;
          font-size: 11.5px;
          color: var(--text-dim);
        }

        /* Empty/loading */
        .osl-empty {
          display: flex; flex-direction: column; align-items: center;
          justify-content: center; gap: 10px; padding: 60px 20px; color: var(--text-dim);
        }
        .osl-empty-ico {
          font-size: 26px; width: 52px; height: 52px; border-radius: 14px;
          background: var(--bg-elevated); border: 1px solid var(--border);
          display: flex; align-items: center; justify-content: center;
        }
        .osl-empty p { font-size: 13.5px; margin: 0; }

        /* Skeleton */
        .osl-skel { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; }
        .osl-skel-item {
          height: 110px; border-radius: 12px;
          background: var(--bg-surface); border: 1px solid var(--border);
          position: relative; overflow: hidden;
        }
        .osl-skel-item::after {
          content: ''; position: absolute; inset: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.04), transparent);
          background-size: 200% 100%; animation: osl-shimmer 1.4s infinite;
        }
        @keyframes osl-shimmer {
          from { background-position: -200% 0; }
          to   { background-position:  200% 0; }
        }

        /* Paginação mobile */
        .osl-pag {
          display: flex; align-items: center; justify-content: center;
          gap: 14px; padding: 12px 14px 20px;
          border-top: 1px solid var(--border);
        }
        .osl-pag-btn {
          width: 36px; height: 36px; border-radius: 9px;
          border: 1px solid var(--border); background: transparent;
          color: var(--text-secondary); display: flex; align-items: center;
          justify-content: center; cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .osl-pag-btn:disabled { opacity: 0.3; cursor: default; }
        .osl-pag-info { font-size: 13px; color: var(--text-secondary); }

        /* FAB */
        .osl-fab {
          position: fixed; bottom: 22px; right: 18px; z-index: 50;
          width: 50px; height: 50px; border-radius: 15px;
          background: var(--accent); color: #fff; border: none;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer; box-shadow: 0 4px 18px rgba(255,77,0,0.45);
          -webkit-tap-highlight-color: transparent; transition: transform 0.14s;
        }
        .osl-fab:active { transform: scale(0.92); }

        /* ═══════════════════════════════
           DESKTOP (≥768px)
           ═══════════════════════════════ */
        .osl-desktop-top { display: none; }
        .osl-desktop-table-wrap { display: none; }

        @media (min-width: 768px) {
          .osl-fab         { display: none; }
          .osl-list        { display: none; }
          .osl-skel        { display: none; }
          .osl-pag         { display: none; }
          .osl-search-row  { display: none; }

          .osl-desktop-top {
            display: flex; align-items: center; gap: 12px;
            padding: 0 20px; height: 56px;
            background: var(--bg-surface); border-bottom: 1px solid var(--border);
            position: sticky; top: 0; z-index: 20;
          }
          .osl-desktop-title {
            flex: 1; font-family: var(--font-display);
            font-size: 19px; font-weight: 700; letter-spacing: 0.5px;
          }
          .osl-desktop-search {
            position: relative; display: flex; align-items: center;
          }
          .osl-desktop-search-ico { position: absolute; left: 10px; color: var(--text-dim); pointer-events: none; }
          .osl-desktop-search-input {
            height: 34px; width: 240px; padding: 0 12px 0 30px;
            border-radius: 8px; border: 1px solid var(--border);
            background: var(--bg-elevated); color: var(--text-primary);
            font-size: 13px; font-family: var(--font-body); outline: none;
          }
          .osl-desktop-search-input:focus { border-color: var(--accent); }
          .osl-desktop-new {
            height: 34px; padding: 0 14px; border-radius: 8px; border: none;
            background: var(--accent); color: #fff; font-size: 13px; font-weight: 600;
            font-family: var(--font-body); display: flex; align-items: center;
            gap: 6px; cursor: pointer; white-space: nowrap;
          }
          .osl-desktop-new:hover { opacity: 0.88; }

          .osl-desktop-table-wrap {
            display: block; overflow-x: auto; padding: 0 20px 20px;
          }
          .osl-desktop-table-wrap table { width: 100%; border-collapse: collapse; font-size: 13px; }
          .osl-desktop-table-wrap th {
            padding: 10px 12px; text-align: left; font-size: 10.5px; font-weight: 700;
            text-transform: uppercase; letter-spacing: 0.6px; color: var(--text-dim);
            border-bottom: 1px solid var(--border); white-space: nowrap;
          }
          .osl-desktop-table-wrap td {
            padding: 11px 12px; border-bottom: 1px solid rgba(255,255,255,0.04);
            vertical-align: middle;
          }
          .osl-desktop-table-wrap tr.row-click { cursor: pointer; }
          .osl-desktop-table-wrap tr.row-click:hover td { background: rgba(255,255,255,0.03); }
          .osl-desktop-pag {
            display: flex; align-items: center; justify-content: center;
            gap: 12px; padding: 14px 20px; border-top: 1px solid var(--border);
          }
        }
      `}</style>

      <div className="osl-wrap">

        {/* Desktop topbar */}
        <div className="osl-desktop-top">
          <span className="osl-desktop-title">Ordens de Serviço</span>
          <div className="osl-desktop-search">
            <Search size={13} className="osl-desktop-search-ico" />
            <input
              className="osl-desktop-search-input"
              placeholder="Buscar OS, placa, cliente..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <button className="osl-desktop-new" onClick={() => setShowForm(true)}>
            <Plus size={14} /> Nova OS
          </button>
        </div>

        {/* Mobile: busca */}
        <div className="osl-search-row">
          <div className="osl-search-inner">
            <Search size={13} className="osl-search-ico" />
            <input
              className="osl-search-input"
              placeholder="Buscar OS, placa, cliente..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="osl-tabs">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              className={`osl-tab ${status === t.key ? "active" : ""}`}
              onClick={() => { setStatus(t.key); setPage(1); }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* MOBILE: cards */}
        {isLoading ? (
          <div className="osl-skel">
            {[1, 2, 3, 4].map(i => <div key={i} className="osl-skel-item" />)}
          </div>
        ) : !data?.data.length ? (
          <div className="osl-list">
            <div className="osl-empty">
              <div className="osl-empty-ico">🔧</div>
              <p>Nenhuma OS encontrada</p>
            </div>
          </div>
        ) : (
          <>
            <div className="osl-list">
              {data.data.map((o) => {
                const sc = STATUS_COLORS[o.status];
                const overdue = isOverdue(o);
                const paid = Number(o.paidAmount);
                const total = Number(o.totalAmount);
                const pct = total > 0 ? Math.min((paid / total) * 100, 100) : 0;
                const fullPaid = paid >= total && total > 0;

                return (
                  <div key={o.id} className="osl-card" onClick={() => navigate(`/os/${o.id}`)}>

                    {/* número + badge */}
                    <div className="osl-l1">
                      <span className="osl-num">
                        {o.number}
                        {overdue && <AlertTriangle size={11} color="var(--red)" />}
                      </span>
                      <span className="osl-badge" style={{ background: sc.color + "22", color: sc.color, border: `1px solid ${sc.color}33` }}>
                        {STATUS_LABELS[o.status]}
                      </span>
                    </div>

                    {/* cliente + placa */}
                    <div className="osl-l2">
                      <span className="osl-client">{o.vehicle?.client?.name ?? "—"}</span>
                      <div className="osl-vehicle-col">
                        <span className="osl-plate">{o.vehicle?.plate}</span>
                        <span className="osl-vmodel">{o.vehicle?.brand} {o.vehicle?.model}</span>
                      </div>
                    </div>

                    <div className="osl-hr" />

                    {/* datas + valores */}
                    <div className="osl-l3">
                      <div className="osl-dates">
                        <div className="osl-date-col">
                          <span className="osl-dlabel">Entrada</span>
                          <span className="osl-dval">{fmtDate(o.entryDate)}</span>
                        </div>
                        {o.expectedDate && (
                          <div className="osl-date-col">
                            <span className="osl-dlabel">Previsão</span>
                            <span className={`osl-dval${overdue ? " late" : ""}`}>{fmtDate(o.expectedDate)}</span>
                          </div>
                        )}
                      </div>
                      <div className="osl-money">
                        <span className="osl-total">{fmtCurrency(total)}</span>
                        <div className="osl-paid-row">
                          <span className="osl-paid" style={{ color: fullPaid ? "var(--green)" : "var(--yellow)" }}>
                            {fmtCurrency(paid)}
                          </span>
                          <div className="osl-bar">
                            <div className="osl-bar-fill" style={{ width: `${pct}%`, background: fullPaid ? "var(--green)" : "var(--accent)" }} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* mecânico */}
                    {o.mechanic?.user?.name && (
                      <div className="osl-footer">
                        <Wrench size={11} />
                        {o.mechanic.user.name}
                      </div>
                    )}

                  </div>
                );
              })}
            </div>

            {data.total > 15 && (
              <div className="osl-pag">
                <button className="osl-pag-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={16} /></button>
                <span className="osl-pag-info">{page} / {totalPages}</span>
                <button className="osl-pag-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}><ChevronRight size={16} /></button>
              </div>
            )}
          </>
        )}

        {/* DESKTOP: tabela */}
        <div className="osl-desktop-table-wrap">
          {isLoading ? (
            <div className="osl-empty" style={{ padding: "40px 0" }}><p>Carregando...</p></div>
          ) : !data?.data.length ? (
            <div className="osl-empty" style={{ padding: "40px 0" }}><div className="osl-empty-ico">🔧</div><p>Nenhuma OS encontrada</p></div>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>Nº OS</th><th>Cliente</th><th>Veículo</th><th>Mecânico</th>
                    <th>Entrada</th><th>Previsão</th><th>Status</th><th>Total</th><th>Recebido</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((o) => {
                    const sc = STATUS_COLORS[o.status];
                    const overdue = isOverdue(o);
                    const paid = Number(o.paidAmount);
                    const total = Number(o.totalAmount);
                    const pct = total > 0 ? Math.min((paid / total) * 100, 100) : 0;
                    return (
                      <tr key={o.id} className="row-click" onClick={() => navigate(`/os/${o.id}`)}>
                        <td>
                          <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent)", fontWeight: 700, fontSize: 12 }}>{o.number}</span>
                          {overdue && <span style={{ marginLeft: 5, verticalAlign: "middle" }}><AlertTriangle size={11} color="var(--red)" /></span>}
                        </td>
                        <td style={{ color: "var(--text-primary)", fontWeight: 500 }}>{o.vehicle?.client?.name ?? "-"}</td>
                        <td>
                          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                            <span className="plate-tag">{o.vehicle?.plate}</span>
                            <span style={{ fontSize: 11, color: "var(--text-dim)" }}>{o.vehicle?.brand} {o.vehicle?.model}</span>
                          </div>
                        </td>
                        <td style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>{o.mechanic?.user?.name ?? "—"}</td>
                        <td style={{ color: "var(--text-dim)", fontSize: 12 }}>{fmtDate(o.entryDate)}</td>
                        <td style={{ color: overdue ? "var(--red)" : "var(--text-dim)", fontSize: 12 }}>{fmtDate(o.expectedDate)}</td>
                        <td><span className="badge" style={{ background: sc.bg + "22", color: sc.color, border: `1px solid ${sc.color}30`, fontSize: 11 }}>{STATUS_LABELS[o.status]}</span></td>
                        <td style={{ fontWeight: 700, color: "var(--text-primary)" }}>{fmtCurrency(total)}</td>
                        <td>
                          <div style={{ fontSize: 12, color: paid >= total && total > 0 ? "var(--green)" : "var(--yellow)", fontWeight: 600 }}>{fmtCurrency(paid)}</div>
                          <div className="progress-bar" style={{ width: 70, marginTop: 3 }}>
                            <div className="progress-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {data.total > 15 && (
                <div className="osl-desktop-pag">
                  <button className="osl-pag-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={16} /></button>
                  <span className="osl-pag-info">Página {page} de {totalPages}</span>
                  <button className="osl-pag-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}><ChevronRight size={16} /></button>
                </div>
              )}
            </>
          )}
        </div>

      </div>

      {/* FAB mobile */}
      <button className="osl-fab" onClick={() => setShowForm(true)} aria-label="Nova OS">
        <Plus size={22} />
      </button>

      {showForm && (
        <OSFormModal
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); refetch(); }}
        />
      )}
    </>
  );
}