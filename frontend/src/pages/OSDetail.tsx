import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, Plus, Trash2, Printer, Clock, CheckCircle, XCircle, PackageX, Wrench } from "lucide-react";
import toast from "react-hot-toast";
import {
  api, ordersApi, paymentsApi, catalogApi, mechanicsApi,
  fmtCurrency, fmtDate, fmtDatetime,
  STATUS_LABELS, STATUS_COLORS, STATUS_NEXT, PAYMENT_LABELS,
  OSStatus, PaymentMethod,
} from "../lib/api";

const STATUS_FLOW: OSStatus[] = ["BUDGET", "APPROVED", "IN_PROGRESS", "WAITING_PART", "DONE", "DELIVERED"];

export default function OSDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const osId = parseInt(id!);

  const [addServiceOpen, setAddServiceOpen] = useState(false);
  const [addPartOpen, setAddPartOpen] = useState(false);
  const [addPayOpen, setAddPayOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const { data: os, isLoading } = useQuery({
    queryKey: ["os", osId],
    queryFn: () => ordersApi.get(osId),
    select: (r) => r.data,
  });
  const { data: catalog } = useQuery({ queryKey: ["catalog"], queryFn: () => catalogApi.list(), select: (r) => r.data });
  const { data: mechanics } = useQuery({ queryKey: ["mechanics"], queryFn: () => mechanicsApi.list(), select: (r) => r.data });

  const refetch = () => {
    qc.invalidateQueries({ queryKey: ["os", osId] });
    qc.invalidateQueries({ queryKey: ["os-list"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const statusMut = useMutation({
    mutationFn: (st: OSStatus) => ordersApi.updateStatus(osId, st),
    onSuccess: () => { toast.success("Status atualizado!"); refetch(); },
    onError: (e: any) => toast.error(e.response?.data?.error || "Erro ao atualizar status"),
  });

  const removeService = useMutation({
    mutationFn: (sid: number) => ordersApi.removeService(osId, sid),
    onSuccess: () => { toast.success("Serviço removido"); refetch(); },
  });

  const removePart = useMutation({
    mutationFn: (pid: number) => ordersApi.removePart(osId, pid),
    onSuccess: () => { toast.success("Peça removida"); refetch(); },
  });

  const removePayment = useMutation({
    mutationFn: (pid: number) => paymentsApi.remove(pid),
    onSuccess: () => { toast.success("Pagamento removido"); refetch(); },
  });

  const handlePrint = async () => {
    if (!os) { toast.error("Ordem de serviço não carregada."); return; }
    const { data } = await api.get(`/print/${os.id}`);
    const printWindow = window.open("", "_blank");
    printWindow!.document.write(`
    <html>
      <head>
        <title>OS ${data.os.numero}</title>
        <style>
          body { font-family: Arial; padding: 40px; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background: #f0f0f0; }
          .header { text-align: center; margin-bottom: 30px; }
          .section { margin: 20px 0; }
          .total { font-size: 20px; font-weight: bold; text-align: right; }
        </style>
      </head>
      <body>
        <div class="header"><h1>Ordem de Serviço</h1><h2>${data.os.numero}</h2></div>
        <div class="section"><h3>Cliente</h3><p><strong>${data.cliente.nome}</strong></p><p>${data.cliente.telefone} | ${data.cliente.email}</p></div>
        <div class="section"><h3>Veículo</h3><p><strong>${data.veiculo.marca} ${data.veiculo.modelo}</strong> | ${data.veiculo.placa}</p><p>Ano: ${data.veiculo.ano} | Cor: ${data.veiculo.cor}</p></div>
        <div class="section"><h3>Serviços</h3><table><thead><tr><th>Serviço</th><th>Qtd</th><th>Valor Unit.</th><th>Total</th></tr></thead><tbody>${data.servicos.map((s: any) => `<tr><td>${s.nome}</td><td>${s.quantidade}</td><td>R$ ${s.valorUnitario.toFixed(2)}</td><td>R$ ${s.total.toFixed(2)}</td></tr>`).join("")}</tbody></table></div>
        <div class="section"><h3>Peças</h3><table><thead><tr><th>Peça</th><th>Qtd</th><th>Valor Unit.</th><th>Total</th></tr></thead><tbody>${data.pecas.map((p: any) => `<tr><td>${p.nome}</td><td>${p.quantidade}</td><td>R$ ${p.valorUnitario.toFixed(2)}</td><td>R$ ${p.total.toFixed(2)}</td></tr>`).join("")}</tbody></table></div>
        <div class="total">Total: R$ ${data.valores.total.toFixed(2)}</div>
        <script>window.print();</script>
      </body>
    </html>`);
  };

  if (isLoading || !os) return <div className="page-content loading-page"><div>Carregando...</div></div>;

  const sc = STATUS_COLORS[os.status];
  const total = Number(os.totalAmount);
  const paid = Number(os.paidAmount);
  const remaining = total - paid;
  const pct = total > 0 ? Math.min(100, (paid / total) * 100) : 0;
  const nextStatus = STATUS_NEXT[os.status];
  const currentStepIdx = STATUS_FLOW.indexOf(os.status);
  const canEdit = !["DELIVERED", "CANCELLED"].includes(os.status);

  // Botões de ação de status contextuais
  const getStatusButtons = () => {
    switch (os.status) {
      case "BUDGET":
        return [
          { status: "APPROVED", label: "Aprovar", icon: <CheckCircle size={13} />, cls: "btn-primary" },
          { status: "CANCELLED", label: "Cancelar", icon: <XCircle size={13} />, cls: "btn-danger" },
        ];
      case "APPROVED":
        return [{ status: "IN_PROGRESS", label: "Iniciar", icon: <Wrench size={13} />, cls: "btn-primary" }];
      case "IN_PROGRESS":
        return [
          { status: "WAITING_PART", label: "Aguard. Peça", icon: <PackageX size={13} />, cls: "btn-warning" },
          { status: "DONE", label: "Finalizar", icon: <CheckCircle size={13} />, cls: "btn-success" },
        ];
      case "WAITING_PART":
        return [{ status: "IN_PROGRESS", label: "Retomar", icon: <Wrench size={13} />, cls: "btn-primary" }];
      case "DONE":
        return [{ status: "DELIVERED", label: "Entregar", icon: <CheckCircle size={13} />, cls: "btn-primary" }];
      default:
        return [];
    }
  };

  const statusButtons = getStatusButtons();

  return (
    <div className="page-content">
      {/* Topbar responsiva */}
      <div className="page-topbar os-topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate("/os")}>
          <ArrowLeft size={13} />
          <span className="hide-mobile">Voltar</span>
        </button>

        <div className="topbar-title" style={{ fontFamily: "var(--font-mono)", fontSize: 15, letterSpacing: 1 }}>
          {os.number}
        </div>

        <span
          className="badge"
          style={{ background: sc.bg + "22", color: sc.color, border: `1px solid ${sc.color}30`, fontSize: 12 }}
        >
          {STATUS_LABELS[os.status]}
        </span>

        {/* Ações — no mobile ficam em linha abaixo (os-actions) */}
        <div className="os-actions">
          {statusButtons.map((btn) => (
            <button
              key={btn.status}
              className={`btn ${btn.cls} btn-sm`}
              onClick={() => statusMut.mutate(btn.status as OSStatus)}
              disabled={statusMut.isPending}
            >
              {btn.icon}
              <span>{btn.label}</span>
            </button>
          ))}
          <button className="btn btn-ghost btn-sm btn-icon" onClick={handlePrint} title="Imprimir">
            <Printer size={13} />
          </button>
        </div>
      </div>

      {/* Timeline — oculta em telas muito pequenas via CSS se necessário */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ paddingTop: 14, paddingBottom: 14 }}>
          <div className="timeline">
            {STATUS_FLOW.slice(0, -1).map((s, i) => {
              const done = i < currentStepIdx;
              const active = i === currentStepIdx;
              return (
                <div key={s} className={`timeline-step ${done ? "done" : active ? "active" : ""}`}>
                  <div className="timeline-dot">{done ? <CheckCircle size={13} /> : STATUS_LABELS[s][0]}</div>
                  <span className="timeline-label hide-mobile">{STATUS_LABELS[s]}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Layout principal: coluna esquerda + sidebar */}
      <div className="os-layout">

        {/* ── COLUNA PRINCIPAL ── */}
        <div className="os-main">

          {/* Dados do atendimento */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Dados do Atendimento</span>
            </div>
            <div className="card-body">
              {/* info-grid-3 → no mobile cai pra 1 coluna via CSS */}
              <div className="info-grid-3" style={{ marginBottom: 14 }}>
                <div>
                  <div className="form-label">Cliente</div>
                  <div style={{ color: "var(--text-primary)", fontWeight: 600 }}>{os.vehicle?.client?.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-dim)" }}>{os.vehicle?.client?.phone}</div>
                </div>
                <div>
                  <div className="form-label">Veículo</div>
                  <span className="plate-tag">{os.vehicle?.plate}</span>
                  <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 3 }}>
                    {os.vehicle?.brand} {os.vehicle?.model} {os.vehicle?.year}
                  </div>
                </div>
                <div>
                  <div className="form-label">Mecânico</div>
                  <div style={{ color: "var(--text-primary)" }}>{os.mechanic?.user?.name ?? "—"}</div>
                  <div style={{ fontSize: 12, color: "var(--text-dim)" }}>{os.mechanic?.role}</div>
                </div>
              </div>

              <div className="info-grid-3" style={{ marginBottom: 14 }}>
                <div>
                  <div className="form-label">Entrada</div>
                  <div style={{ fontSize: 13 }}>{fmtDate(os.entryDate)}</div>
                </div>
                <div>
                  <div className="form-label">Previsão</div>
                  <div
                    style={{
                      fontSize: 13,
                      color: os.expectedDate && new Date(os.expectedDate) < new Date() && canEdit
                        ? "var(--red)" : undefined,
                    }}
                  >
                    {fmtDate(os.expectedDate)}
                  </div>
                </div>
                <div>
                  <div className="form-label">KM Entrada</div>
                  <div style={{ fontSize: 13, fontFamily: "var(--font-mono)" }}>
                    {os.kmEntry?.toLocaleString("pt-BR") ?? "—"}
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div className="form-label">Reclamação do Cliente</div>
                <div
                  style={{
                    background: "var(--bg-base)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-sm)",
                    padding: "10px 12px",
                    color: "var(--text-secondary)",
                    fontSize: 13.5,
                  }}
                >
                  {os.complaint}
                </div>
              </div>

              {os.diagnosis && (
                <div style={{ marginBottom: 12 }}>
                  <div className="form-label">Diagnóstico Técnico</div>
                  <div
                    style={{
                      background: "rgba(59,130,246,0.05)",
                      border: "1px solid rgba(59,130,246,0.2)",
                      borderRadius: "var(--radius-sm)",
                      padding: "10px 12px",
                      color: "#93C5FD",
                      fontSize: 13.5,
                    }}
                  >
                    {os.diagnosis}
                  </div>
                </div>
              )}

              {os.internalNotes && (
                <div className="alert alert-warn" style={{ fontSize: 13 }}>
                  🔒 <strong>Nota interna:</strong> {os.internalNotes}
                </div>
              )}
            </div>
          </div>

          {/* Serviços */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Serviços</span>
              {canEdit && (
                <button className="btn btn-ghost btn-sm" onClick={() => setAddServiceOpen(true)}>
                  <Plus size={12} /> Adicionar
                </button>
              )}
            </div>
            {os.services.length === 0 ? (
              <div className="empty-state" style={{ padding: 24 }}>
                <p style={{ fontSize: 13 }}>Nenhum serviço adicionado</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Serviço</th>
                      <th>Qtd</th>
                      <th>Unit.</th>
                      <th>Total</th>
                      {canEdit && <th></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {os.services.map((s) => (
                      <tr key={s.id}>
                        <td style={{ color: "var(--text-primary)" }}>🔧 {s.name}</td>
                        <td style={{ color: "var(--text-dim)" }}>{s.quantity}</td>
                        <td>{fmtCurrency(Number(s.unitPrice))}</td>
                        <td style={{ fontWeight: 700, color: "var(--text-primary)" }}>{fmtCurrency(Number(s.total))}</td>
                        {canEdit && (
                          <td>
                            <button
                              className="btn btn-danger btn-sm btn-icon"
                              onClick={() => removeService.mutate(s.id)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Peças */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Peças</span>
              {canEdit && (
                <button className="btn btn-ghost btn-sm" onClick={() => setAddPartOpen(true)}>
                  <Plus size={12} /> Adicionar
                </button>
              )}
            </div>
            {os.parts.length === 0 ? (
              <div className="empty-state" style={{ padding: 24 }}>
                <p style={{ fontSize: 13 }}>Nenhuma peça adicionada</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Peça</th>
                      <th>Qtd</th>
                      <th>Venda</th>
                      <th>Total</th>
                      {canEdit && <th></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {os.parts.map((p) => (
                      <tr key={p.id}>
                        <td style={{ color: "var(--text-primary)" }}>⚙️ {p.name}</td>
                        <td style={{ color: "var(--text-dim)" }}>{p.quantity}</td>
                        <td>{fmtCurrency(Number(p.salePrice))}</td>
                        <td style={{ fontWeight: 700, color: "var(--text-primary)" }}>{fmtCurrency(Number(p.total))}</td>
                        {canEdit && (
                          <td>
                            <button
                              className="btn btn-danger btn-sm btn-icon"
                              onClick={() => removePart.mutate(p.id)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Histórico */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Histórico</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowHistory(!showHistory)}>
                {showHistory ? "Ocultar" : "Mostrar"}
              </button>
            </div>
            {showHistory && (
              <div className="card-body history-list">
                {(os.history ?? []).map((h) => (
                  <div key={h.id} className="history-item">
                    <Clock size={12} className="history-icon" style={{ marginTop: 2 }} />
                    <div className="history-content">
                      <span className="history-time">{fmtDatetime(h.createdAt)} </span>
                      {h.fromStatus && (
                        <span style={{ color: "var(--text-dim)", margin: "0 4px" }}>
                          {STATUS_LABELS[h.fromStatus]} →
                        </span>
                      )}
                      <span className="history-status" style={{ color: STATUS_COLORS[h.toStatus].color }}>
                        {STATUS_LABELS[h.toStatus]}
                      </span>
                      {h.changedBy && <span style={{ color: "var(--text-dim)" }}> por {h.changedBy}</span>}
                      {h.notes && <div className="history-notes">{h.notes}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── SIDEBAR DIREITA ── */}
        <div className="os-sidebar">

          {/* Resumo Financeiro */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Resumo Financeiro</span>
            </div>
            <div className="card-body">
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
                <FinRow label="Serviços" value={Number(os.totalServices)} />
                <FinRow label="Peças" value={Number(os.totalParts)} />
                {Number(os.discount) > 0 && <FinRow label="Desconto" value={-Number(os.discount)} color="var(--red)" />}
                <hr className="divider" style={{ margin: "4px 0" }} />
                <FinRow label="Total" value={total} bold large />
                <FinRow label="Recebido" value={paid} color="var(--green)" bold />
                {remaining > 0 && <FinRow label="Restante" value={remaining} color="var(--yellow)" bold />}
              </div>
              <div className="progress-bar" style={{ height: 7, marginBottom: 6 }}>
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <div style={{ fontSize: 11, color: "var(--text-dim)", textAlign: "right" }}>
                {pct.toFixed(0)}% recebido
              </div>
            </div>
          </div>

          {/* Pagamentos */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Pagamentos</span>
              {remaining > 0 && (
                <button className="btn btn-success btn-sm" onClick={() => setAddPayOpen(true)}>
                  <Plus size={12} /> Registrar
                </button>
              )}
            </div>
            <div className="card-body payments-list">
              {os.payments.length === 0 ? (
                <div style={{ color: "var(--text-dim)", fontSize: 13, textAlign: "center", padding: "10px 0" }}>
                  Sem pagamentos
                </div>
              ) : (
                os.payments.map((p) => (
                  <div key={p.id} className="payment-item">
                    <span className="payment-icon">💳</span>
                    <div className="payment-content">
                      <div className="payment-method">{PAYMENT_LABELS[p.method]}</div>
                      <div className="payment-date">{fmtDate(p.paidAt)}{p.notes && ` · ${p.notes}`}</div>
                    </div>
                    <span className="payment-amount">{fmtCurrency(Number(p.amount))}</span>
                    <button
                      className="btn btn-danger btn-sm btn-icon"
                      onClick={() => removePayment.mutate(p.id)}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>

      {/* MODALS */}
      {addServiceOpen && (
        <AddServiceModal
          osId={osId}
          catalog={catalog ?? []}
          onClose={() => setAddServiceOpen(false)}
          onSaved={() => { setAddServiceOpen(false); refetch(); }}
        />
      )}
      {addPartOpen && (
        <AddPartModal
          osId={osId}
          onClose={() => setAddPartOpen(false)}
          onSaved={() => { setAddPartOpen(false); refetch(); }}
        />
      )}
      {addPayOpen && (
        <AddPaymentModal
          osId={osId}
          remaining={remaining}
          onClose={() => setAddPayOpen(false)}
          onSaved={() => { setAddPayOpen(false); refetch(); }}
        />
      )}
    </div>
  );
}

/* ─── Sub-componentes ─────────────────────────────────────── */

function FinRow({ label, value, color, bold, large }: {
  label: string; value: number; color?: string; bold?: boolean; large?: boolean;
}) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span style={{ fontSize: large ? 14 : 13, color: "var(--text-dim)", fontWeight: bold ? 600 : 400 }}>
        {label}
      </span>
      <span
        style={{
          fontSize: large ? 20 : 13,
          color: color ?? "var(--text-primary)",
          fontWeight: bold ? 700 : 400,
          fontFamily: large ? "var(--font-display)" : undefined,
        }}
      >
        {fmtCurrency(value)}
      </span>
    </div>
  );
}

function AddServiceModal({ osId, catalog, onClose, onSaved }: any) {
  const [catalogId, setCatalogId] = useState(catalog[0]?.id ?? "");
  const [custom, setCustom] = useState(false);
  const [name, setName] = useState("");
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState("");
  const [loading, setLoading] = useState(false);

  const selected = catalog.find((c: any) => c.id === parseInt(catalogId));

  const save = async () => {
    setLoading(true);
    try {
      const svcName = custom ? name : selected?.name;
      const svcPrice = custom ? parseFloat(price) : (price ? parseFloat(price) : Number(selected?.basePrice));
      await ordersApi.addService(osId, { catalogId: custom ? null : parseInt(catalogId), name: svcName, quantity: qty, unitPrice: svcPrice });
      toast.success("Serviço adicionado!"); onSaved();
    } catch { toast.error("Erro ao adicionar serviço"); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <span className="modal-title">Adicionar Serviço</span>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div style={{ marginBottom: 12 }}>
            <label className="checkbox-label">
              <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />
              Serviço personalizado (não está no catálogo)
            </label>
          </div>
          {!custom && (
            <div className="form-group" style={{ marginBottom: 14 }}>
              <label className="form-label">Catálogo de Serviços</label>
              <select
                className="form-control"
                value={catalogId}
                onChange={(e) => { setCatalogId(e.target.value); setPrice(""); }}
              >
                {catalog.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name} — {fmtCurrency(Number(c.basePrice))}</option>
                ))}
              </select>
            </div>
          )}
          {custom && (
            <div className="form-group" style={{ marginBottom: 14 }}>
              <label className="form-label">Nome do Serviço</label>
              <input className="form-control" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Troca de embreagem" />
            </div>
          )}
          <div className="form-row form-row-2">
            <div className="form-group">
              <label className="form-label">Quantidade</label>
              <input className="form-control" type="number" min={1} value={qty} onChange={(e) => setQty(parseInt(e.target.value))} />
            </div>
            <div className="form-group">
              <label className="form-label">Preço Unit. (R$)</label>
              <input
                className="form-control"
                type="number"
                step="0.01"
                value={price || (!custom ? Number(selected?.basePrice) : "")}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={!custom ? fmtCurrency(Number(selected?.basePrice)) : "0,00"}
              />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={save} disabled={loading}>✓ Adicionar</button>
        </div>
      </div>
    </div>
  );
}

function AddPartModal({ osId, onClose, onSaved }: any) {
  const [form, setForm] = useState({ name: "", qty: 1, costPrice: "", salePrice: "" });
  const [loading, setLoading] = useState(false);

  const save = async () => {
    if (!form.name || !form.salePrice) { toast.error("Preencha nome e preço de venda"); return; }
    setLoading(true);
    try {
      await ordersApi.addPart(osId, { name: form.name, quantity: form.qty, costPrice: parseFloat(form.costPrice || "0"), salePrice: parseFloat(form.salePrice) });
      toast.success("Peça adicionada!"); onSaved();
    } catch { toast.error("Erro"); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <span className="modal-title">Adicionar Peça</span>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="form-label">Nome da Peça *</label>
            <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex: Pastilha de Freio Bosch" />
          </div>
          <div className="form-row form-row-3">
            <div className="form-group">
              <label className="form-label">Qtd</label>
              <input className="form-control" type="number" min={1} value={form.qty} onChange={(e) => setForm({ ...form, qty: parseInt(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="form-label">Custo R$</label>
              <input className="form-control" type="number" step="0.01" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} placeholder="0,00" />
            </div>
            <div className="form-group">
              <label className="form-label">Venda R$ *</label>
              <input className="form-control" type="number" step="0.01" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} placeholder="0,00" />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={save} disabled={loading}>✓ Adicionar</button>
        </div>
      </div>
    </div>
  );
}

function AddPaymentModal({ osId, remaining, onClose, onSaved }: any) {
  const [method, setMethod] = useState<PaymentMethod>("PIX");
  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const save = async () => {
    if (!amount) return;
    setLoading(true);
    try {
      await paymentsApi.add({ osId, method, amount: parseFloat(amount), notes: notes || undefined });
      toast.success("Pagamento registrado!"); onSaved();
    } catch { toast.error("Erro ao registrar"); }
    finally { setLoading(false); }
  };

  const methods: Array<[PaymentMethod, string]> = [
    ["CASH", "Dinheiro"], ["PIX", "PIX"], ["DEBIT_CARD", "Débito"],
    ["CREDIT_CARD", "Crédito"], ["INSTALLMENT", "Parcelado"], ["BANK_TRANSFER", "Transferência"],
  ];

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <span className="modal-title">Registrar Pagamento</span>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div
            style={{
              textAlign: "center", marginBottom: 18, padding: 12,
              background: "rgba(245,158,11,0.08)", borderRadius: "var(--radius-sm)",
              border: "1px solid rgba(245,158,11,0.2)",
            }}
          >
            <div style={{ fontSize: 11, color: "var(--text-dim)", marginBottom: 4 }}>Saldo restante</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800, color: "var(--yellow)" }}>
              {fmtCurrency(remaining)}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 14 }}>
            <label className="form-label">Forma de Pagamento</label>
            <div className="info-grid-3" style={{ gap: 6 }}>
              {methods.map(([k, l]) => (
                <button
                  key={k}
                  onClick={() => setMethod(k)}
                  style={{
                    padding: 8, borderRadius: "var(--radius-sm)",
                    border: `1px solid ${method === k ? "var(--accent)" : "var(--border-strong)"}`,
                    background: method === k ? "var(--accent-dim)" : "var(--bg-base)",
                    color: method === k ? "var(--accent)" : "var(--text-secondary)",
                    fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "var(--font-body)",
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label className="form-label">Valor (R$) *</label>
              <input className="form-control" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Observação</label>
              <input className="form-control" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-success" onClick={save} disabled={loading}>✓ Confirmar Pagamento</button>
        </div>
      </div>
    </div>
  );
}