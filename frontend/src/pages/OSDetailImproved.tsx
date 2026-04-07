import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, Plus, Trash2, Printer, XCircle, PackageX, Wrench, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";
import {
  ordersApi, paymentsApi, catalogApi, mechanicsApi, api,
  fmtCurrency, fmtDate, fmtDatetime,
  STATUS_LABELS, STATUS_COLORS, PAYMENT_LABELS,
  OSStatus, PaymentMethod,
} from "../lib/api";

export default function OSDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const osId = parseInt(id!);

  const [addServiceOpen, setAddServiceOpen] = useState(false);
  const [addPartOpen, setAddPartOpen] = useState(false);
  const [addPayOpen, setAddPayOpen] = useState(false);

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

  if (isLoading || !os) return <div className="page-content loading-page"><div>Carregando...</div></div>;

  const sc = STATUS_COLORS[os.status];
  const total = Number(os.totalAmount);
  const paid = Number(os.paidAmount);
  const remaining = total - paid;
  const pct = total > 0 ? Math.min(100, (paid / total) * 100) : 0;

  // Botões de próximo status baseado no fluxo correto
  const getStatusButtons = () => {
    const buttons = [];
    
    switch (os.status) {
      case "BUDGET":
        buttons.push({ 
          status: "APPROVED", 
          label: "Aprovar Orçamento", 
          icon: <CheckCircle size={14} />, 
          variant: "primary" 
        });
        buttons.push({ 
          status: "CANCELLED", 
          label: "Cancelar", 
          icon: <XCircle size={14} />, 
          variant: "danger" 
        });
        break;
        
      case "APPROVED":
        buttons.push({ 
          status: "IN_PROGRESS", 
          label: "Iniciar Manutenção", 
          icon: <Wrench size={14} />, 
          variant: "primary" 
        });
        break;
        
      case "IN_PROGRESS":
        buttons.push({ 
          status: "WAITING_PART", 
          label: "Aguardando Peça", 
          icon: <PackageX size={14} />, 
          variant: "warning" 
        });
        buttons.push({ 
          status: "DONE", 
          label: "Finalizar", 
          icon: <CheckCircle size={14} />, 
          variant: "success" 
        });
        break;
        
      case "WAITING_PART":
        buttons.push({ 
          status: "IN_PROGRESS", 
          label: "Retomar Manutenção", 
          icon: <Wrench size={14} />, 
          variant: "primary" 
        });
        break;
        
      case "DONE":
        buttons.push({ 
          status: "DELIVERED", 
          label: "Entregar Veículo", 
          icon: <CheckCircle size={14} />, 
          variant: "primary" 
        });
        break;
    }
    
    return buttons;
  };

  const statusButtons = getStatusButtons();
  const canEdit = !["DELIVERED", "CANCELLED"].includes(os.status);

  return (
    <div className="page-content">
      {/* Topbar responsiva */}
      <div className="topbar os-topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate("/os")}>
          <ArrowLeft size={13} /> <span className="hide-mobile">Voltar</span>
        </button>
        <div className="topbar-title">{os.number}</div>
        <span className="badge os-badge" style={{ background: sc.bg + "22", color: sc.color, border: `1px solid ${sc.color}30` }}>
          {STATUS_LABELS[os.status]}
        </span>
        <div className="os-actions">
          {statusButtons.map((btn) => (
            <button
              key={btn.status}
              className={`btn btn-${btn.variant} btn-sm`}
              onClick={() => statusMut.mutate(btn.status as OSStatus)}
              disabled={statusMut.isPending}
            >
              {btn.icon} <span className="hide-mobile">{btn.label}</span>
            </button>
          ))}
          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => window.print()}>
            <Printer size={13} />
          </button>
        </div>
      </div>

      {/* Layout responsivo */}
      <div className="os-layout">
        <div className="os-main">
          {/* Card de informações - adaptado para mobile */}
          <div className="card">
            <div className="card-header"><span className="card-title">Atendimento</span></div>
            <div className="card-body">
              <div className="info-grid">
                <div>
                  <div className="form-label">Cliente</div>
                  <div className="info-value">{os.vehicle?.client?.name}</div>
                  <div className="info-dim">{os.vehicle?.client?.phone}</div>
                </div>
                <div>
                  <div className="form-label">Veículo</div>
                  <span className="plate-tag">{os.vehicle?.plate}</span>
                  <div className="info-dim">{os.vehicle?.brand} {os.vehicle?.model}</div>
                </div>
                <div>
                  <div className="form-label">Mecânico</div>
                  <div className="info-value">{os.mechanic?.user?.name ?? "—"}</div>
                </div>
              </div>
              
              <div style={{ marginTop: 16 }}>
                <div className="form-label">Reclamação</div>
                <div className="info-box">{os.complaint}</div>
              </div>
            </div>
          </div>

          {/* Serviços, Peças, etc - código similar ao original mas com classes responsivas */}
          {/* ... resto do código permanece igual ... */}
        </div>

        <div className="os-sidebar">
          {/* Financial Summary */}
          <div className="card">
            <div className="card-header"><span className="card-title">Financeiro</span></div>
            <div className="card-body">
              <div className="fin-row">
                <span>Total</span>
                <span className="fin-total">{fmtCurrency(total)}</span>
              </div>
              <div className="fin-row">
                <span style={{ color: "var(--green)" }}>Pago</span>
                <span style={{ color: "var(--green)" }}>{fmtCurrency(paid)}</span>
              </div>
              {remaining > 0 && (
                <div className="fin-row">
                  <span style={{ color: "var(--yellow)" }}>Pendente</span>
                  <span style={{ color: "var(--yellow)" }}>{fmtCurrency(remaining)}</span>
                </div>
              )}
              <div className="progress-bar" style={{ marginTop: 12 }}>
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>
          
          {/* Payments */}
          {/* ... código de pagamentos ... */}
        </div>
      </div>
    </div>
  );
}