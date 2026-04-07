import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { clientsApi, vehiclesApi, mechanicsApi, catalogApi, ordersApi, fmtCurrency } from "../lib/api";
import toast from "react-hot-toast";

interface Props { onClose: () => void; onSaved: () => void; }

export default function OSFormModal({ onClose, onSaved }: Props) {
  const [step, setStep] = useState(1); // 1=cliente/veículo, 2=problema, 3=serviços
  const [clientSearch, setClientSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  const [form, setForm] = useState({ mechanicId: "", complaint: "", diagnosis: "", internalNotes: "", kmEntry: "", expectedDate: "" });
  const [services, setServices] = useState<any[]>([]);
  const [parts, setParts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const { data: clients } = useQuery({ queryKey: ["clients-search", clientSearch], queryFn: () => clientsApi.list({ search: clientSearch, limit: 10 }), select: (r) => r.data.data, enabled: clientSearch.length >= 2 });
  const { data: mechanics } = useQuery({ queryKey: ["mechanics"], queryFn: () => mechanicsApi.list(), select: (r) => r.data });
  const { data: catalog } = useQuery({ queryKey: ["catalog"], queryFn: () => catalogApi.list(), select: (r) => r.data });

  const total = services.reduce((s: number, x: any) => s + x.qty * x.price, 0) + parts.reduce((s: number, x: any) => s + x.qty * x.salePrice, 0);

  const addService = (svc: any) => {
    if (services.find((s) => s.catalogId === svc.id)) return;
    setServices([...services, { catalogId: svc.id, name: svc.name, qty: 1, price: Number(svc.basePrice) }]);
  };

  const addPart = () => setParts([...parts, { name: "", qty: 1, costPrice: 0, salePrice: 0 }]);

  const handleSave = async () => {
    if (!selectedVehicle || !form.complaint) { toast.error("Selecione veículo e descreva o problema"); return; }
    setLoading(true);
    try {
      await ordersApi.create({
        vehicleId: selectedVehicle.id,
        mechanicId: form.mechanicId || null,
        complaint: form.complaint,
        diagnosis: form.diagnosis || null,
        internalNotes: form.internalNotes || null,
        kmEntry: form.kmEntry ? parseInt(form.kmEntry) : null,
        expectedDate: form.expectedDate || null,
        services: services.map((s) => ({ catalogId: s.catalogId, name: s.name, quantity: s.qty, unitPrice: s.price })),
        parts: parts.filter((p) => p.name).map((p) => ({ name: p.name, quantity: p.qty, costPrice: p.costPrice, salePrice: p.salePrice })),
      });
      toast.success("OS criada com sucesso!");
      onSaved();
    } catch (e: any) {
      toast.error(e.response?.data?.error || "Erro ao criar OS");
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <div>
            <div className="modal-title">Nova Ordem de Serviço</div>
            <div className="modal-subtitle">Passo {step} de 3</div>
          </div>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        {/* Steps indicator */}
        <div style={{ padding: "12px 24px", borderBottom: "1px solid var(--border)", display: "flex", gap: 6 }}>
          {["Cliente & Veículo", "Problema", "Serviços"].map((l, i) => (
            <div key={i} style={{ flex: 1, display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 22, height: 22, borderRadius: "50%", background: step > i + 1 ? "var(--green)" : step === i + 1 ? "var(--accent)" : "var(--bg-overlay)", border: `1px solid ${step >= i + 1 ? "transparent" : "var(--border)"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#fff", flexShrink: 0 }}>{step > i + 1 ? "✓" : i + 1}</div>
              <span style={{ fontSize: 12.5, color: step === i + 1 ? "var(--accent)" : step > i + 1 ? "var(--text-secondary)" : "var(--text-dim)", fontWeight: step === i + 1 ? 600 : 400 }}>{l}</span>
            </div>
          ))}
        </div>

        <div className="modal-body">
          {/* STEP 1 */}
          {step === 1 && (
            <div>
              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Buscar Cliente</label>
                <input className="form-control" value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} placeholder="Digite nome, CPF ou telefone..." />
                {clients && clients.length > 0 && !selectedClient && (
                  <div style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-sm)", marginTop: 4, maxHeight: 200, overflowY: "auto" }}>
                    {clients.map((c: any) => (
                      <div key={c.id} onClick={() => { setSelectedClient(c); setSelectedVehicle(null); setClientSearch(c.name); }} style={{ padding: "10px 14px", cursor: "pointer", fontSize: 13.5, borderBottom: "1px solid var(--border)" }}>
                        <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{c.name}</div>
                        <div style={{ fontSize: 12, color: "var(--text-dim)" }}>{c.phone} · {c.cpfCnpj}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedClient && (
                <div>
                  <div style={{ background: "var(--accent-dim)", border: "1px solid rgba(255,77,0,0.3)", borderRadius: "var(--radius-sm)", padding: "10px 14px", marginBottom: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: 700, color: "var(--accent)" }}>{selectedClient.name}</div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{selectedClient.phone}</div>
                    </div>
                    <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedClient(null); setSelectedVehicle(null); setClientSearch(""); }}>Trocar</button>
                  </div>

                  <div className="form-group" style={{ marginBottom: 14 }}>
                    <label className="form-label">Veículo *</label>
                    <select className="form-control" value={selectedVehicle?.id ?? ""} onChange={(e) => setSelectedVehicle(selectedClient.vehicles?.find((v: any) => v.id === parseInt(e.target.value)))}>
                      <option value="">Selecione o veículo...</option>
                      {selectedClient.vehicles?.map((v: any) => (
                        <option key={v.id} value={v.id}>{v.plate} — {v.brand} {v.model} {v.year}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="form-row form-row-2">
                <div className="form-group">
                  <label className="form-label">Mecânico Responsável</label>
                  <select className="form-control" value={form.mechanicId} onChange={(e) => setForm({ ...form, mechanicId: e.target.value })}>
                    <option value="">Selecione...</option>
                    {mechanics?.map((m: any) => <option key={m.id} value={m.id}>{m.user.name} — {m.role}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">KM Atual</label>
                  <input className="form-control" type="number" value={form.kmEntry} onChange={(e) => setForm({ ...form, kmEntry: e.target.value })} placeholder="Ex: 85000" />
                </div>
              </div>
              <div className="form-row form-row-2">
                <div className="form-group">
                  <label className="form-label">Previsão de Entrega</label>
                  <input className="form-control" type="date" value={form.expectedDate} onChange={(e) => setForm({ ...form, expectedDate: e.target.value })} />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div>
              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Reclamação / Problema Relatado pelo Cliente *</label>
                <textarea className="form-control" value={form.complaint} onChange={(e) => setForm({ ...form, complaint: e.target.value })} placeholder="Descreva detalhadamente o problema reportado..." style={{ minHeight: 100 }} />
              </div>
              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Diagnóstico Técnico (opcional)</label>
                <textarea className="form-control" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} placeholder="Diagnóstico inicial do mecânico..." />
              </div>
              <div className="form-group">
                <label className="form-label">Notas Internas 🔒 (não aparece no recibo)</label>
                <textarea className="form-control" value={form.internalNotes} onChange={(e) => setForm({ ...form, internalNotes: e.target.value })} placeholder="Anotações para uso interno da equipe..." style={{ minHeight: 60 }} />
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div>
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, color: "var(--text-dim)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>Serviços do Catálogo</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                  {catalog?.map((c: any) => (
                    <button key={c.id} onClick={() => addService(c)} style={{ padding: "5px 12px", borderRadius: "var(--radius-sm)", border: `1px solid ${services.find((s) => s.catalogId === c.id) ? "var(--accent)" : "var(--border-strong)"}`, background: services.find((s) => s.catalogId === c.id) ? "var(--accent-dim)" : "var(--bg-base)", color: services.find((s) => s.catalogId === c.id) ? "var(--accent)" : "var(--text-secondary)", fontSize: 12, cursor: "pointer", fontFamily: "var(--font-body)" }}>
                      {c.name} — {fmtCurrency(Number(c.basePrice))}
                    </button>
                  ))}
                </div>
                {services.map((s, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "center" }}>
                    <input className="form-control" value={s.name} readOnly style={{ flex: 2, fontSize: 12.5 }} />
                    <input className="form-control" type="number" value={s.qty} onChange={(e) => setServices(services.map((x, j) => j === i ? { ...x, qty: parseInt(e.target.value) } : x))} style={{ width: 60 }} />
                    <input className="form-control" type="number" step="0.01" value={s.price} onChange={(e) => setServices(services.map((x, j) => j === i ? { ...x, price: parseFloat(e.target.value) } : x))} style={{ width: 100 }} />
                    <button className="btn btn-danger btn-sm btn-icon" onClick={() => setServices(services.filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))}
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ fontSize: 12, color: "var(--text-dim)", textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>Peças</div>
                  <button className="btn btn-ghost btn-sm" onClick={addPart}>+ Adicionar Peça</button>
                </div>
                {parts.map((p, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6, alignItems: "center" }}>
                    <input className="form-control" placeholder="Nome da peça" value={p.name} onChange={(e) => setParts(parts.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} style={{ flex: 2 }} />
                    <input className="form-control" type="number" value={p.qty} onChange={(e) => setParts(parts.map((x, j) => j === i ? { ...x, qty: parseInt(e.target.value) } : x))} style={{ width: 60 }} placeholder="Qtd" />
                    <input className="form-control" type="number" step="0.01" value={p.costPrice || ""} onChange={(e) => setParts(parts.map((x, j) => j === i ? { ...x, costPrice: parseFloat(e.target.value) } : x))} style={{ width: 90 }} placeholder="Custo" />
                    <input className="form-control" type="number" step="0.01" value={p.salePrice || ""} onChange={(e) => setParts(parts.map((x, j) => j === i ? { ...x, salePrice: parseFloat(e.target.value) } : x))} style={{ width: 90 }} placeholder="Venda" />
                    <button className="btn btn-danger btn-sm btn-icon" onClick={() => setParts(parts.filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))}
              </div>

              {total > 0 && (
                <div style={{ marginTop: 16, textAlign: "right", padding: "12px 16px", background: "var(--bg-base)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)" }}>
                  <span style={{ color: "var(--text-dim)", fontSize: 13 }}>Total do Orçamento: </span>
                  <span style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800, color: "var(--accent)" }}>{fmtCurrency(total)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          {step > 1 && <button className="btn btn-ghost" onClick={() => setStep(step - 1)}>← Voltar</button>}
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          {step < 3
            ? <button className="btn btn-primary" onClick={() => { if (step === 1 && !selectedVehicle) { toast.error("Selecione um cliente e veículo"); return; } setStep(step + 1); }}>Próximo →</button>
            : <button className="btn btn-primary" onClick={handleSave} disabled={loading}>{loading ? "Criando..." : "✓ Criar OS"}</button>
          }
        </div>
      </div>
    </div>
  );
}
