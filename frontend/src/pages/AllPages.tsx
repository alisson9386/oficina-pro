// ─── CLIENTS PAGE ─────────────────────────────────────────────
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, Plus, Edit2, Trash2, Car, Clock, Phone, Mail, FileText, Wrench, User, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { clientsApi, vehiclesApi, mechanicsApi, catalogApi, partsApi, ordersApi, fmtCurrency, fmtDate, STATUS_LABELS, STATUS_COLORS, OSStatus } from "../lib/api";

// ─── SHARED MODAL WRAPPER ─────────────────────────────────────
function ModalWrap({ title, subtitle, onClose, children, footer, lg }: any) {
  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${lg ? "modal-lg" : ""}`}>
        <div className="modal-header">
          <div><div className="modal-title">{title}</div>{subtitle && <div className="modal-subtitle">{subtitle}</div>}</div>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

// ─── PAGE TOPBAR ──────────────────────────────────────────────
function PageTopbar({ title, search, onSearch, onAdd, addLabel = "Novo", badge }: any) {
  return (
    <div className="page-topbar">
      <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0, flexWrap: "wrap" }}>
        <div className="topbar-title" style={{ width: "auto" }}>{title}</div>
        {badge && (
          <span style={{ background: "var(--accent-dim)", color: "var(--accent)", border: "1px solid rgba(255,77,0,0.3)", padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
            {badge}
          </span>
        )}
      </div>
      {onSearch !== undefined && (
        <div className="search-wrap">
          <Search size={14} className="search-icon" />
          <input className="search-input" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Buscar..." />
        </div>
      )}
      {onAdd && <button className="btn btn-primary" onClick={onAdd}><Plus size={14} /> {addLabel}</button>}
    </div>
  );
}

// ─── CARD SHELL ───────────────────────────────────────────────
const cardStyle: React.CSSProperties = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-lg)",
  overflow: "hidden",
  marginBottom: 10,
};
const cardHeaderStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "space-between",
  padding: "10px 14px",
  background: "var(--bg-elevated)",
  borderBottom: "1px solid var(--border)",
};
const cardBodyStyle: React.CSSProperties = {
  padding: "12px 14px",
  display: "flex", flexDirection: "column", gap: 8,
};
const cardActionsStyle: React.CSSProperties = {
  display: "flex", gap: 8,
  padding: "10px 14px",
  borderTop: "1px solid var(--border)",
  background: "var(--bg-elevated)",
};
const rowStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text-secondary)",
};
const dimStyle: React.CSSProperties = { color: "var(--text-dim)", fontSize: 12 };

// ─────────────────────────────────────────────────────────────
// CLIENTS PAGE
// ─────────────────────────────────────────────────────────────
export function ClientsPage() {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<null | "new" | { edit: any }>(null);
  const [page, setPage] = useState(1);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["clients", search, page],
    queryFn: () => clientsApi.list({ search: search || undefined, page }),
    select: (r) => r.data,
  });

  const del = useMutation({ mutationFn: clientsApi.remove, onSuccess: () => { toast.success("Cliente removido"); refetch(); } });

  return (
    <div className="page-content">
      <PageTopbar
        title="Clientes"
        search={search}
        onSearch={(v: string) => { setSearch(v); setPage(1); }}
        onAdd={() => setModal("new")}
        addLabel="Novo Cliente"
        badge={data ? `${data.total}` : undefined}
      />

      {isLoading ? (
        <div className="loading-page"><div className="loading-spinner" /></div>
      ) : !data?.data.length ? (
        <div className="empty-state"><div className="es-icon">👤</div><p>Nenhum cliente encontrado</p></div>
      ) : (
        data.data.map((c) => (
          <div key={c.id} style={cardStyle}>
            {/* Header */}
            <div style={cardHeaderStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: "var(--accent-dim)", border: "1px solid var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "var(--accent)", fontFamily: "var(--font-display)", flexShrink: 0 }}>
                  {c.name.split(" ").slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)" }}>{c.name}</div>
                  {c.cpfCnpj && <div style={dimStyle}>{c.cpfCnpj}</div>}
                </div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setModal({ edit: c })}><Edit2 size={13} /></button>
                <button className="btn btn-danger btn-sm btn-icon" onClick={() => { if (confirm("Remover cliente?")) del.mutate(c.id); }}><Trash2 size={13} /></button>
              </div>
            </div>

            {/* Body */}
            <div style={cardBodyStyle}>
              {c.phone && (
                <div style={rowStyle}><Phone size={13} color="var(--text-dim)" />{c.phone}</div>
              )}
              {c.email && (
                <div style={rowStyle}><Mail size={13} color="var(--text-dim)" />{c.email}</div>
              )}
              {/* Veículos */}
              {c.vehicles && c.vehicles.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Car size={13} color="var(--text-dim)" />
                  {c.vehicles.map((v: any) => (
                    <span key={v.id} className="plate-tag" style={{ fontSize: 10 }}>{v.plate}</span>
                  ))}
                </div>
              )}
              {c.address && (
                <div style={dimStyle}>{c.address}</div>
              )}
            </div>
          </div>
        ))
      )}

      {modal && (
        <ClientFormModal
          initial={typeof modal === "object" && "edit" in modal ? modal.edit : null}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); refetch(); }}
        />
      )}
    </div>
  );
}

function ClientFormModal({ initial, onClose, onSaved }: any) {
  const [form, setForm] = useState({ name: initial?.name ?? "", cpfCnpj: initial?.cpfCnpj ?? "", phone: initial?.phone ?? "", email: initial?.email ?? "", address: initial?.address ?? "", notes: initial?.notes ?? "" });
  const [loading, setLoading] = useState(false);
  const f = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    if (!form.name) { toast.error("Nome é obrigatório"); return; }
    setLoading(true);
    try {
      if (initial?.id) await clientsApi.update(initial.id, form);
      else await clientsApi.create(form);
      toast.success(initial?.id ? "Cliente atualizado!" : "Cliente cadastrado!");
      onSaved();
    } catch (e: any) { toast.error(e.response?.data?.error || "Erro"); }
    finally { setLoading(false); }
  };

  return (
    <ModalWrap title={initial?.id ? "Editar Cliente" : "Novo Cliente"} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save} disabled={loading}>✓ Salvar</button></>}>
      <div className="form-group" style={{ marginBottom: 14 }}><label className="form-label">Nome Completo *</label><input className="form-control" value={form.name} onChange={f("name")} /></div>
      <div className="form-row form-row-2">
        <div className="form-group"><label className="form-label">CPF / CNPJ</label><input className="form-control" value={form.cpfCnpj} onChange={f("cpfCnpj")} placeholder="000.000.000-00" /></div>
        <div className="form-group"><label className="form-label">Telefone</label><input className="form-control" value={form.phone} onChange={f("phone")} placeholder="(00) 00000-0000" /></div>
      </div>
      <div className="form-group" style={{ marginBottom: 14 }}><label className="form-label">Email</label><input className="form-control" type="email" value={form.email} onChange={f("email")} /></div>
      <div className="form-group" style={{ marginBottom: 14 }}><label className="form-label">Endereço</label><input className="form-control" value={form.address} onChange={f("address")} /></div>
      <div className="form-group"><label className="form-label">Observações</label><textarea className="form-control" value={form.notes} onChange={f("notes")} style={{ minHeight: 60 }} /></div>
    </ModalWrap>
  );
}

// ─────────────────────────────────────────────────────────────
// VEHICLES PAGE
// ─────────────────────────────────────────────────────────────
export function VehiclesPage() {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<null | "new" | { edit: any }>(null);
  const [page, setPage] = useState(1);
  const navigate = useNavigate();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["vehicles", search, page],
    queryFn: () => vehiclesApi.list({ search: search || undefined, page }),
    select: (r) => r.data,
  });
  const { data: clients } = useQuery({ queryKey: ["clients-all"], queryFn: () => clientsApi.list({ limit: 200 }), select: (r) => r.data.data });
  const del = useMutation({ mutationFn: vehiclesApi.remove, onSuccess: () => { toast.success("Veículo removido"); refetch(); } });

  const FUEL_COLORS: Record<string, string> = { Gasolina: "#F59E0B", Etanol: "#10B981", Diesel: "#6B7280", Flex: "#3B82F6", Elétrico: "#8B5CF6" };

  return (
    <div className="page-content">
      <PageTopbar
        title="Veículos"
        search={search}
        onSearch={(v: string) => { setSearch(v); setPage(1); }}
        onAdd={() => setModal("new")}
        addLabel="Novo Veículo"
        badge={data ? `${data.total}` : undefined}
      />

      {isLoading ? (
        <div className="loading-page"><div className="loading-spinner" /></div>
      ) : !data?.data.length ? (
        <div className="empty-state"><div className="es-icon">🚗</div><p>Nenhum veículo encontrado</p></div>
      ) : (
        data.data.map((v) => {
          const fuelColor = FUEL_COLORS[v.fuel ?? ""] ?? "#6B7280";
          return (
            <div key={v.id} style={cardStyle}>
              {/* Header: placa + ações */}
              <div style={cardHeaderStyle}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span className="plate-tag" style={{ fontSize: 13 }}>{v.plate}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)" }}>
                      {v.brand} {v.model}
                    </div>
                    <div style={dimStyle}>{v.year} · {v.color}</div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn btn-ghost btn-sm btn-icon" title="Histórico" onClick={() => navigate(`/veiculos/${v.id}/historico`)}><Clock size={13} /></button>
                  <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setModal({ edit: v })}><Edit2 size={13} /></button>
                  <button className="btn btn-danger btn-sm btn-icon" onClick={() => { if (confirm("Remover veículo?")) del.mutate(v.id); }}><Trash2 size={13} /></button>
                </div>
              </div>

              {/* Body */}
              <div style={cardBodyStyle}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {v.fuel && (
                    <span className="badge" style={{ background: fuelColor + "22", color: fuelColor, border: `1px solid ${fuelColor}44` }}>{v.fuel}</span>
                  )}
                  {v.km != null && (
                    <span style={{ ...rowStyle, fontFamily: "var(--font-mono)", fontSize: 12 }}>
                      {v.km.toLocaleString("pt-BR")} km
                    </span>
                  )}
                </div>
                {(v as any).client?.name && (
                  <div style={rowStyle}><User size={13} color="var(--text-dim)" />{(v as any).client.name}</div>
                )}
              </div>
            </div>
          );
        })
      )}

      {modal && <VehicleFormModal initial={typeof modal === "object" && "edit" in modal ? modal.edit : null} clients={clients ?? []} onClose={() => setModal(null)} onSaved={() => { setModal(null); refetch(); }} />}
    </div>
  );
}

function VehicleFormModal({ initial, clients, onClose, onSaved }: any) {
  const [form, setForm] = useState({ clientId: initial?.clientId ?? "", plate: initial?.plate ?? "", brand: initial?.brand ?? "", model: initial?.model ?? "", year: initial?.year ?? new Date().getFullYear(), color: initial?.color ?? "", km: initial?.km ?? "", fuel: initial?.fuel ?? "", chassis: initial?.chassis ?? "", notes: initial?.notes ?? "" });
  const [loading, setLoading] = useState(false);
  const f = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    if (!form.clientId || !form.plate || !form.model) { toast.error("Cliente, placa e modelo são obrigatórios"); return; }
    setLoading(true);
    try {
      if (initial?.id) await vehiclesApi.update(initial.id, form);
      else await vehiclesApi.create(form);
      toast.success(initial?.id ? "Veículo atualizado!" : "Veículo cadastrado!");
      onSaved();
    } catch (e: any) { toast.error(e.response?.data?.error || "Erro"); }
    finally { setLoading(false); }
  };

  return (
    <ModalWrap title={initial?.id ? "Editar Veículo" : "Novo Veículo"} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save} disabled={loading}>✓ Salvar</button></>}>
      <div className="form-group" style={{ marginBottom: 14 }}>
        <label className="form-label">Proprietário *</label>
        <select className="form-control" value={form.clientId} onChange={f("clientId")}>
          <option value="">Selecione o cliente...</option>
          {clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="form-row form-row-2">
        <div className="form-group"><label className="form-label">Placa *</label><input className="form-control" value={form.plate} onChange={f("plate")} placeholder="ABC-1234" style={{ textTransform: "uppercase" }} /></div>
        <div className="form-group"><label className="form-label">Cor</label><input className="form-control" value={form.color} onChange={f("color")} /></div>
      </div>
      <div className="form-row form-row-3">
        <div className="form-group"><label className="form-label">Marca</label><input className="form-control" value={form.brand} onChange={f("brand")} placeholder="Ex: Fiat" /></div>
        <div className="form-group"><label className="form-label">Modelo *</label><input className="form-control" value={form.model} onChange={f("model")} placeholder="Ex: Uno" /></div>
        <div className="form-group"><label className="form-label">Ano</label><input className="form-control" type="number" value={form.year} onChange={f("year")} /></div>
      </div>
      <div className="form-row form-row-2">
        <div className="form-group"><label className="form-label">KM Atual</label><input className="form-control" type="number" value={form.km} onChange={f("km")} /></div>
        <div className="form-group"><label className="form-label">Combustível</label>
          <select className="form-control" value={form.fuel} onChange={f("fuel")}>
            <option value="">Selecione...</option>
            {["Gasolina", "Etanol", "Diesel", "Flex", "Elétrico", "Híbrido"].map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
      </div>
    </ModalWrap>
  );
}

// ─────────────────────────────────────────────────────────────
// MECHANICS PAGE
// ─────────────────────────────────────────────────────────────
export function MechanicsPage() {
  const [modal, setModal] = useState(false);
  const { data: mechanics, isLoading, refetch } = useQuery({ queryKey: ["mechanics"], queryFn: () => mechanicsApi.list(), select: (r) => r.data });

  return (
    <div className="page-content">
      <PageTopbar title="Mecânicos" onAdd={() => setModal(true)} addLabel="Novo Mecânico" />

      {isLoading ? (
        <div className="loading-page"><div className="loading-spinner" /></div>
      ) : !mechanics?.length ? (
        <div className="empty-state"><div className="es-icon">👨‍🔧</div><p>Nenhum mecânico cadastrado</p></div>
      ) : (
        mechanics.map((m) => (
          <div key={m.id} style={cardStyle}>
            {/* Header */}
            <div style={cardHeaderStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 38, height: 38, borderRadius: 8, background: "var(--accent-dim)", border: "1px solid var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "var(--accent)", fontFamily: "var(--font-display)", flexShrink: 0 }}>
                  {m.user.name.split(" ").slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()}
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)" }}>{m.user.name}</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 3, flexWrap: "wrap" }}>
                    <span className="badge" style={{ background: "rgba(139,92,246,0.1)", color: "#A78BFA", border: "1px solid rgba(139,92,246,0.2)", fontSize: 10 }}>{m.role}</span>
                    <span className="badge" style={{ background: m.active ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", color: m.active ? "var(--green)" : "var(--red)", border: `1px solid ${m.active ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.25)"}`, fontSize: 10 }}>
                      {m.active ? "Ativo" : "Inativo"}
                    </span>
                  </div>
                </div>
              </div>
              {/* OS count badge */}
              <div style={{ textAlign: "center" }}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800, color: "var(--accent)", lineHeight: 1 }}>{m._count?.serviceOrders ?? 0}</div>
                <div style={dimStyle}>OS</div>
              </div>
            </div>

            {/* Body */}
            <div style={cardBodyStyle}>
              <div style={rowStyle}><Mail size={13} color="var(--text-dim)" />{m.user.email}</div>
              {m.phone && <div style={rowStyle}><Phone size={13} color="var(--text-dim)" />{m.phone}</div>}
            </div>
          </div>
        ))
      )}

      {modal && <MechanicFormModal onClose={() => setModal(false)} onSaved={() => { setModal(false); refetch(); }} />}
    </div>
  );
}

function MechanicFormModal({ onClose, onSaved }: any) {
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", role: "Mecânico" });
  const [loading, setLoading] = useState(false);
  const f = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });
  const save = async () => {
    if (!form.name || !form.email || !form.password) { toast.error("Nome, email e senha obrigatórios"); return; }
    setLoading(true);
    try { await mechanicsApi.create(form); toast.success("Mecânico cadastrado!"); onSaved(); }
    catch (e: any) { toast.error(e.response?.data?.error || "Erro"); }
    finally { setLoading(false); }
  };
  return (
    <ModalWrap title="Novo Mecânico" subtitle="Cria usuário de acesso ao sistema" onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save} disabled={loading}>✓ Cadastrar</button></>}>
      <div className="form-row form-row-2">
        <div className="form-group"><label className="form-label">Nome *</label><input className="form-control" value={form.name} onChange={f("name")} /></div>
        <div className="form-group"><label className="form-label">Função</label>
          <select className="form-control" value={form.role} onChange={f("role")}>
            {["Mecânico Chefe", "Mecânico", "Auxiliar", "Eletricista", "Funileiro"].map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
      </div>
      <div className="form-group" style={{ marginBottom: 14 }}><label className="form-label">Usuario * (login)</label><input className="form-control" type="email" value={form.email} onChange={f("email")} /></div>
      <div className="form-row form-row-2">
        <div className="form-group"><label className="form-label">Senha *</label><input className="form-control" type="password" value={form.password} onChange={f("password")} placeholder="Mínimo 6 caracteres" /></div>
        <div className="form-group"><label className="form-label">Telefone</label><input className="form-control" value={form.phone} onChange={f("phone")} /></div>
      </div>
    </ModalWrap>
  );
}

// ─────────────────────────────────────────────────────────────
// FINANCIAL PAGE
// ─────────────────────────────────────────────────────────────
export function FinancialPage() {
  const [tab, setTab] = useState("pending");

  const { data: allOS, isLoading } = useQuery({
    queryKey: ["os-financial"],
    queryFn: () => ordersApi.list({ limit: 200 }),
    select: (r) => r.data.data,
  });

  const { data: revenueData } = useQuery({ queryKey: ["dashboard-revenue"], queryFn: () => import("../lib/api").then(m => m.dashboardApi.revenue()), select: (r) => r.data });

  if (isLoading) return <div className="loading-page"><div className="loading-spinner" /></div>;
  if (!allOS) return null;

  const totalRevenue = allOS.reduce((s, o) => s + Number(o.paidAmount), 0);
  const totalPending = allOS.reduce((s, o) => s + Math.max(0, Number(o.totalAmount) - Number(o.paidAmount)), 0);
  const totalBilled = allOS.reduce((s, o) => s + Number(o.totalAmount), 0);
  const paidOS = allOS.filter((o) => Number(o.paidAmount) >= Number(o.totalAmount) && Number(o.totalAmount) > 0);
  const pendingOS = allOS.filter((o) => Number(o.paidAmount) < Number(o.totalAmount) && !["DELIVERED", "CANCELLED"].includes(o.status));
  const rate = totalBilled > 0 ? (totalRevenue / totalBilled) * 100 : 0;

  return (
    <div className="page-content">
      <PageTopbar title="Financeiro" />

      <div className="stat-grid" style={{ marginBottom: 16 }}>
        {[
          { label: "Total Faturado", value: fmtCurrency(totalBilled), c: "var(--blue)", icon: "📊" },
          { label: "Recebido", value: fmtCurrency(totalRevenue), c: "var(--green)", icon: "✅" },
          { label: "A Receber", value: fmtCurrency(totalPending), c: "var(--yellow)", icon: "⏳" },
          { label: "Taxa Recebimento", value: `${rate.toFixed(0)}%`, c: "var(--accent)", icon: "📈" },
        ].map((s) => (
          <div className="stat-card" key={s.label} style={{ "--c": s.c } as any}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="tabs" style={{ marginBottom: 14 }}>
        {[["pending", `A Receber (${pendingOS.length})`], ["paid", `Quitadas (${paidOS.length})`]].map(([k, l]) => (
          <button key={k} className={`tab-item ${tab === k ? "active" : ""}`} onClick={() => setTab(k as string)}>{l as string}</button>
        ))}
      </div>

      {/* A Receber */}
      {tab === "pending" && (
        pendingOS.length === 0 ? (
          <div className="empty-state"><div className="es-icon">🎉</div><p>Sem pendências!</p></div>
        ) : (
          pendingOS.map((o) => {
            const sc = STATUS_COLORS[o.status];
            const t = Number(o.totalAmount), p = Number(o.paidAmount);
            const pendente = t - p;
            return (
              <div key={o.id} style={cardStyle}>
                <div style={cardHeaderStyle}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--accent)", fontSize: 13 }}>{o.number}</span>
                    <span className="badge" style={{ background: sc.bg + "22", color: sc.color, border: `1px solid ${sc.color}30` }}>{STATUS_LABELS[o.status]}</span>
                  </div>
                  <div style={{ fontWeight: 700, color: "var(--yellow)", fontSize: 14 }}>{fmtCurrency(pendente)}</div>
                </div>
                <div style={cardBodyStyle}>
                  <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 14 }}>{o.vehicle?.client?.name ?? "—"}</div>
                  <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                    <div>
                      <div style={dimStyle}>Total</div>
                      <div style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: 13 }}>{fmtCurrency(t)}</div>
                    </div>
                    <div>
                      <div style={dimStyle}>Pago</div>
                      <div style={{ fontWeight: 600, color: "var(--green)", fontSize: 13 }}>{fmtCurrency(p)}</div>
                    </div>
                    <div>
                      <div style={dimStyle}>Pendente</div>
                      <div style={{ fontWeight: 700, color: "var(--yellow)", fontSize: 13 }}>{fmtCurrency(pendente)}</div>
                    </div>
                  </div>
                  {/* Barra de progresso */}
                  {t > 0 && (
                    <div>
                      <div className="progress-bar" style={{ marginTop: 4 }}>
                        <div className="progress-fill" style={{ width: `${Math.min(100, (p / t) * 100)}%` }} />
                      </div>
                      <div className="progress-text">{((p / t) * 100).toFixed(0)}% recebido</div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )
      )}

      {/* Quitadas */}
      {tab === "paid" && (
        paidOS.length === 0 ? (
          <div className="empty-state"><div className="es-icon">💳</div><p>Nenhuma OS quitada ainda</p></div>
        ) : (
          paidOS.map((o) => (
            <div key={o.id} style={cardStyle}>
              <div style={cardHeaderStyle}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--accent)", fontSize: 13 }}>{o.number}</span>
                  <CheckCircle size={14} color="var(--green)" />
                  <span style={{ fontSize: 12, color: "var(--text-dim)" }}>{fmtDate(o.completedDate ?? o.entryDate)}</span>
                </div>
                <div style={{ fontWeight: 700, color: "var(--green)", fontSize: 14 }}>{fmtCurrency(Number(o.totalAmount))}</div>
              </div>
              <div style={cardBodyStyle}>
                <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 14 }}>{o.vehicle?.client?.name ?? "—"}</div>
                {o.payments && o.payments.length > 0 && (
                  <div style={dimStyle}>
                    {o.payments.map((p: any) => p.method).join(", ")}
                  </div>
                )}
              </div>
            </div>
          ))
        )
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// CATALOG PAGE
// ─────────────────────────────────────────────────────────────
export function CatalogPage() {
  const [modal, setModal] = useState<null | "new" | { edit: any }>(null);
  const { data: catalog, refetch } = useQuery({ queryKey: ["catalog"], queryFn: () => catalogApi.list(), select: (r) => r.data });
  const del = useMutation({ mutationFn: (id: number) => catalogApi.remove(id), onSuccess: () => { toast.success("Serviço removido"); refetch(); } });

  return (
    <div className="page-content">
      <PageTopbar title="Catálogo de Serviços" onAdd={() => setModal("new")} addLabel="Novo Serviço" />

      {!catalog ? (
        <div className="loading-page"><div className="loading-spinner" /></div>
      ) : !catalog.length ? (
        <div className="empty-state"><div className="es-icon">📋</div><p>Nenhum serviço no catálogo</p></div>
      ) : (
        catalog.map((c) => (
          <div key={c.id} style={cardStyle}>
            <div style={cardHeaderStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Wrench size={15} color="var(--accent)" />
                <span style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)" }}>{c.name}</span>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setModal({ edit: c })}><Edit2 size={13} /></button>
                <button className="btn btn-danger btn-sm btn-icon" onClick={() => { if (confirm("Remover?")) del.mutate(c.id); }}><Trash2 size={13} /></button>
              </div>
            </div>
            <div style={cardBodyStyle}>
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
                <div>
                  <div style={dimStyle}>Preço base</div>
                  <div style={{ fontWeight: 700, color: "var(--accent)", fontSize: 16, fontFamily: "var(--font-display)" }}>{fmtCurrency(Number(c.basePrice))}</div>
                </div>
                {c.estimatedTime && (
                  <div>
                    <div style={dimStyle}>Tempo est.</div>
                    <div style={{ fontWeight: 600, color: "var(--text-primary)", fontSize: 13 }}>{c.estimatedTime} min</div>
                  </div>
                )}
                {(c as any).bookable && (
                  <span className="badge" style={{ background: "rgba(59,130,246,0.1)", color: "var(--blue)", border: "1px solid rgba(59,130,246,0.25)" }}>Agendável</span>
                )}
              </div>
              {c.description && c.description !== "" && (
                <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.4 }}>{c.description}</div>
              )}
            </div>
          </div>
        ))
      )}

      {modal && (
        <CatalogFormModal initial={typeof modal === "object" && "edit" in modal ? modal.edit : null} onClose={() => setModal(null)} onSaved={() => { setModal(null); refetch(); }} />
      )}
    </div>
  );
}

function CatalogFormModal({ initial, onClose, onSaved }: any) {
  const [form, setForm] = useState({ name: initial?.name ?? "", description: initial?.description ?? "", basePrice: initial?.basePrice ?? "", estimatedTime: initial?.estimatedTime ?? "", bookable: initial?.bookable ?? false });
  const [loading, setLoading] = useState(false);
  const f = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value });
  const save = async () => {
    if (!form.name || !form.basePrice) { toast.error("Nome e preço são obrigatórios"); return; }
    setLoading(true);
    try {
      if (initial?.id) await catalogApi.update(initial.id, form);
      else await catalogApi.create(form);
      toast.success("Salvo!"); onSaved();
    } catch { toast.error("Erro"); } finally { setLoading(false); }
  };
  return (
    <ModalWrap title={initial?.id ? "Editar Serviço" : "Novo Serviço"} onClose={onClose} footer={<><button className="btn btn-ghost" onClick={onClose}>Cancelar</button><button className="btn btn-primary" onClick={save} disabled={loading}>✓ Salvar</button></>}>
      <div className="form-group" style={{ marginBottom: 14 }}><label className="form-label">Nome do Serviço *</label><input className="form-control" value={form.name} onChange={f("name")} placeholder="Ex: Troca de Óleo" /></div>
      <div className="form-group" style={{ marginBottom: 14 }}><label className="form-label">Descrição</label><textarea className="form-control" value={form.description} onChange={f("description")} style={{ minHeight: 60 }} /></div>
      <div className="form-row form-row-2">
        <div className="form-group"><label className="form-label">Preço Base (R$) *</label><input className="form-control" type="number" step="0.01" value={form.basePrice} onChange={f("basePrice")} /></div>
        <div className="form-group"><label className="form-label">Tempo Estimado (min)</label><input className="form-control" type="number" value={form.estimatedTime} onChange={f("estimatedTime")} placeholder="Ex: 60" /></div>
      </div>
      <div className="form-group" style={{ marginTop: 14 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
          <input type="checkbox" checked={form.bookable} onChange={(e) => setForm({ ...form, bookable: e.target.checked })} />
          <span style={{ fontSize: 14 }}>Permitir agendamento online</span>
        </label>
        <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 4, marginLeft: 24 }}>
          Este serviço ficará disponível para clientes agendarem pela internet
        </div>
      </div>
    </ModalWrap>
  );
}