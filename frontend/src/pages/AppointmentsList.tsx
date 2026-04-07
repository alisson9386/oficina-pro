import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  Phone,
  Car,
  Calendar,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";

// ─── Constantes ──────────────────────────────────────────────────────────────

const STATUS_LABELS = {
  PENDING: "Pendente",
  CONFIRMED: "Confirmado",
  CANCELLED: "Cancelado",
  COMPLETED: "Concluído",
};

const STATUS_COLORS: Record<string, { color: string; bg: string; border: string }> = {
  PENDING:   { color: "#F59E0B", bg: "rgba(245,158,11,0.1)",  border: "rgba(245,158,11,0.3)"  },
  CONFIRMED: { color: "#3B82F6", bg: "rgba(59,130,246,0.1)",  border: "rgba(59,130,246,0.3)"  },
  CANCELLED: { color: "#EF4444", bg: "rgba(239,68,68,0.1)",   border: "rgba(239,68,68,0.3)"   },
  COMPLETED: { color: "#10B981", bg: "rgba(16,185,129,0.1)",  border: "rgba(16,185,129,0.3)"  },
};

const DOT_ORDER: (keyof typeof STATUS_COLORS)[] = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"];

const WEEK_DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const MONTH_NAMES = [
  "Janeiro","Fevereiro","Março","Abril","Maio","Junho",
  "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro",
];

// ─── Utilitários ─────────────────────────────────────────────────────────────

function formatPhone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;
  return phone;
}

function formatAddress(apt: any) {
  const parts = [
    apt.address,
    apt.addressNumber ? `nº ${apt.addressNumber}` : null,
    apt.neighborhood,
    apt.city && apt.state ? `${apt.city} - ${apt.state}` : apt.city ?? apt.state,
    apt.zipCode ? `CEP ${apt.zipCode.replace(/(\d{5})(\d{3})/, "$1-$2")}` : null,
  ].filter(Boolean);
  return parts.join(", ");
}

function toLocalDateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function buildCalendarDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: { date: Date; currentMonth: boolean }[] = [];

  for (let i = 0; i < firstDay; i++) {
    days.push({ date: new Date(year, month, -(firstDay - 1 - i)), currentMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    days.push({ date: new Date(year, month, d), currentMonth: true });
  }
  const remaining = 7 - (days.length % 7);
  if (remaining < 7) {
    for (let d = 1; d <= remaining; d++) {
      days.push({ date: new Date(year, month + 1, d), currentMonth: false });
    }
  }
  return days;
}

// ─── AppointmentCard ──────────────────────────────────────────────────────────

function AppointmentCard({
  apt,
  onUpdateStatus,
}: {
  apt: any;
  onUpdateStatus: (id: number, status: string) => void;
}) {
  const sc = STATUS_COLORS[apt.status] ?? STATUS_COLORS.PENDING;
  const address = formatAddress(apt);

  return (
    <div style={{
      background: "var(--bg-surface)",
      border: "1px solid var(--border)",
      borderRadius: "var(--radius-lg)",
      overflow: "hidden",
      marginBottom: 12,
    }}>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "12px 14px", borderBottom: "1px solid var(--border)",
        background: "var(--bg-elevated)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Clock size={14} color="var(--accent)" />
          <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 15, color: "var(--text-primary)" }}>
            {apt.scheduledTime}
          </span>
        </div>
        <span style={{
          background: sc.bg, color: sc.color, border: `1px solid ${sc.border}`,
          padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600,
        }}>
          {STATUS_LABELS[apt.status as keyof typeof STATUS_LABELS]}
        </span>
      </div>

      <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>{apt.clientName}</div>
          {apt.clientPhone && (
            <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 3 }}>
              <Phone size={12} color="var(--text-dim)" />
              <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{formatPhone(apt.clientPhone)}</span>
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Car size={13} color="var(--text-dim)" />
          <span className="plate-tag">{apt.vehiclePlate}</span>
          <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {apt.vehicleBrand} {apt.vehicleModel} {apt.vehicleYear}
          </span>
        </div>

        <div style={{
          background: "var(--bg-base)", border: "1px solid var(--border)",
          borderRadius: "var(--radius-sm)", padding: "8px 10px",
          fontSize: 13, color: "var(--text-primary)", fontWeight: 500,
        }}>
          🔧 {apt.service?.name}
          {apt.service?.estimatedTime && (
            <span style={{ color: "var(--text-dim)", fontWeight: 400, marginLeft: 6 }}>
              · {apt.service.estimatedTime} min
            </span>
          )}
        </div>

        {address && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
            <MapPin size={13} color="var(--text-dim)" style={{ marginTop: 2, flexShrink: 0 }} />
            <span style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.4 }}>{address}</span>
          </div>
        )}

        {apt.notes && (
          <div style={{ fontSize: 12, color: "var(--text-dim)", fontStyle: "italic", borderLeft: "2px solid var(--border-strong)", paddingLeft: 8 }}>
            {apt.notes}
          </div>
        )}
      </div>

      {(apt.status === "PENDING" || apt.status === "CONFIRMED") && (
        <div style={{
          display: "flex", gap: 8, padding: "10px 14px",
          borderTop: "1px solid var(--border)", background: "var(--bg-elevated)",
        }}>
          {apt.status === "PENDING" && (
            <>
              <button className="btn btn-success btn-sm" style={{ flex: 1, justifyContent: "center" }}
                onClick={() => onUpdateStatus(apt.id, "CONFIRMED")}>
                <CheckCircle size={14} /> Confirmar
              </button>
              <button className="btn btn-danger btn-sm" style={{ flex: 1, justifyContent: "center" }}
                onClick={() => onUpdateStatus(apt.id, "CANCELLED")}>
                <XCircle size={14} /> Cancelar
              </button>
            </>
          )}
          {apt.status === "CONFIRMED" && (
            <button className="btn btn-primary btn-sm" style={{ flex: 1, justifyContent: "center" }}
              onClick={() => onUpdateStatus(apt.id, "COMPLETED")}>
              <CheckCircle size={14} /> Marcar como Concluído
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── MonthCalendar ────────────────────────────────────────────────────────────

function MonthCalendar({
  year, month, selectedDate, summary, onSelectDate, onPrevMonth, onNextMonth,
}: {
  year: number;
  month: number;
  selectedDate: string;
  summary: Record<string, Record<string, number>> | undefined;
  onSelectDate: (date: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}) {
  const today = toLocalDateString(new Date());
  const calDays = useMemo(() => buildCalendarDays(year, month), [year, month]);

  return (
    <div style={{
      background: "var(--bg-surface)", border: "1px solid var(--border)",
      borderRadius: "var(--radius-lg)", overflow: "hidden", marginBottom: 16,
    }}>
      {/* Cabeçalho */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "12px 14px", borderBottom: "1px solid var(--border)",
        background: "var(--bg-elevated)",
      }}>
        <button onClick={onPrevMonth} style={{
          background: "none", border: "none", cursor: "pointer",
          color: "var(--text-secondary)", display: "flex", alignItems: "center",
          padding: 4, borderRadius: 6,
        }}>
          <ChevronLeft size={18} />
        </button>

        <span style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)" }}>
          {MONTH_NAMES[month]} {year}
        </span>

        <button onClick={onNextMonth} style={{
          background: "none", border: "none", cursor: "pointer",
          color: "var(--text-secondary)", display: "flex", alignItems: "center",
          padding: 4, borderRadius: 6,
        }}>
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Grade */}
      <div style={{ padding: "10px 10px 12px" }}>
        {/* Cabeçalho dos dias */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: 4 }}>
          {WEEK_DAYS.map((d) => (
            <div key={d} style={{
              textAlign: "center", fontSize: 11, fontWeight: 600,
              color: "var(--text-dim)", padding: "4px 0",
              textTransform: "uppercase", letterSpacing: "0.04em",
            }}>
              {d}
            </div>
          ))}
        </div>

        {/* Dias */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
          {calDays.map(({ date, currentMonth }, idx) => {
            const key = toLocalDateString(date);
            const isToday = key === today;
            const isSelected = key === selectedDate;
            const daySummary = summary?.[key];
            const hasDots = daySummary && Object.values(daySummary).some((v) => v > 0);

            return (
              <button
                key={idx}
                onClick={() => onSelectDate(key)}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center",
                  justifyContent: "center", gap: 3, padding: "6px 2px",
                  borderRadius: 8,
                  border: isSelected
                    ? "2px solid var(--accent)"
                    : isToday
                    ? "2px solid var(--border-strong)"
                    : "2px solid transparent",
                  background: isSelected ? "var(--accent-subtle, rgba(59,130,246,0.12))" : "none",
                  cursor: "pointer",
                  opacity: currentMonth ? 1 : 0.3,
                  transition: "all 0.15s",
                  minHeight: 52,
                }}
              >
                <span style={{
                  fontSize: 13,
                  fontWeight: isToday || isSelected ? 700 : 400,
                  color: isSelected ? "var(--accent)" : isToday ? "var(--text-primary)" : "var(--text-secondary)",
                  lineHeight: 1,
                }}>
                  {date.getDate()}
                </span>

                {hasDots && currentMonth ? (
                  <div style={{ display: "flex", gap: 2, flexWrap: "wrap", justifyContent: "center", maxWidth: 36 }}>
                    {DOT_ORDER.map((status) => {
                      const count = daySummary?.[status] ?? 0;
                      if (count === 0) return null;
                      return (
                        <div
                          key={status}
                          title={`${count} ${STATUS_LABELS[status as keyof typeof STATUS_LABELS]}`}
                          style={{
                            width: 6, height: 6, borderRadius: "50%",
                            background: STATUS_COLORS[status].color, flexShrink: 0,
                          }}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ height: 8 }} />
                )}
              </button>
            );
          })}
        </div>

        {/* Legenda */}
        <div style={{
          display: "flex", gap: 10, flexWrap: "wrap",
          marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)",
        }}>
          {DOT_ORDER.map((status) => (
            <div key={status} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "var(--text-dim)" }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: STATUS_COLORS[status].color }} />
              {STATUS_LABELS[status as keyof typeof STATUS_LABELS]}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────

export default function AppointmentsListPage() {
  const qc = useQueryClient();

  const [selectedDate, setSelectedDate] = useState(toLocalDateString(new Date()));
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(new Date().getMonth()); // 0-based
  const [statusFilter, setStatusFilter] = useState("all");

  // Resumo mensal para as bolinhas
  const { data: monthlySummary } = useQuery({
    queryKey: ["appointments-monthly-summary", calYear, calMonth + 1],
    queryFn: async () => {
      const res = await api.get("/appointments/monthly-summary", {
        params: { year: calYear, month: calMonth + 1 },
      });
      return res.data as Record<string, Record<string, number>>;
    },
    staleTime: 60_000,
  });

  // Agendamentos do dia selecionado
  const { data: appointments, isLoading } = useQuery({
    queryKey: ["appointments", selectedDate, statusFilter],
    queryFn: async () => {
      const params: any = { date: selectedDate };
      if (statusFilter !== "all") params.status = statusFilter;
      const res = await api.get("/appointments", { params });
      return res.data;
    },
  });

  const updateStatusMut = useMutation({
    mutationFn: async ({ id, status }: any) => {
      const res = await api.patch(`/appointments/${id}/status`, { status });
      return res.data;
    },
    onSuccess: () => {
      toast.success("Status atualizado!");
      qc.invalidateQueries({ queryKey: ["appointments"] });
      qc.invalidateQueries({ queryKey: ["appointments-monthly-summary"] });
    },
    onError: () => toast.error("Erro ao atualizar"),
  });

  const handleUpdateStatus = (id: number, status: string) => updateStatusMut.mutate({ id, status });

  const handlePrevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); }
    else setCalMonth((m) => m - 1);
  };

  const handleNextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); }
    else setCalMonth((m) => m + 1);
  };

  const handleSelectDate = (date: string) => {
    setSelectedDate(date);
    const [y, m] = date.split("-").map(Number);
    setCalYear(y);
    setCalMonth(m - 1);
  };

  const selectedDateLabel = useMemo(() => {
    if (!selectedDate) return "";
    const [y, m, d] = selectedDate.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("pt-BR", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
  }, [selectedDate]);

  return (
    <div className="page-content">
      <div className="page-topbar">
        <div className="topbar-title">Agenda</div>
      </div>

      <MonthCalendar
        year={calYear}
        month={calMonth}
        selectedDate={selectedDate}
        summary={monthlySummary}
        onSelectDate={handleSelectDate}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
      />

      {/* Filtro + label do dia */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        gap: 8, marginBottom: 12, flexWrap: "wrap",
      }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", textTransform: "capitalize" }}>
          {selectedDateLabel}
        </div>
        <select
          className="form-control"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ minWidth: 160, flex: "0 0 auto" }}
        >
          <option value="all">Todos os status</option>
          <option value="PENDING">Pendentes</option>
          <option value="CONFIRMED">Confirmados</option>
          <option value="CANCELLED">Cancelados</option>
          <option value="COMPLETED">Concluídos</option>
        </select>
      </div>

      {appointments && appointments.length > 0 && (
        <div style={{ fontSize: 12, color: "var(--text-dim)", marginBottom: 12 }}>
          {appointments.length} agendamento{appointments.length !== 1 ? "s" : ""} encontrado{appointments.length !== 1 ? "s" : ""}
        </div>
      )}

      {isLoading ? (
        <div className="loading-page"><div className="loading-spinner" /></div>
      ) : !appointments?.length ? (
        <div className="empty-state">
          <div className="es-icon"><Calendar size={42} /></div>
          <p>Nenhum agendamento para este dia</p>
        </div>
      ) : (
        appointments.map((apt: any) => (
          <AppointmentCard key={apt.id} apt={apt} onUpdateStatus={handleUpdateStatus} />
        ))
      )}
    </div>
  );
}