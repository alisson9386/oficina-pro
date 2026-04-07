import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export default function ScheduleConfigPage() {
  const qc = useQueryClient();

  const { data: schedule, isLoading } = useQuery({
    queryKey: ["schedule"],
    queryFn: async () => {
      const res = await api.get("/schedule");
      return res.data;
    },
  });

  const updateMut = useMutation({
    mutationFn: async ({ day, data }: any) => {
      const res = await api.put(`/schedule/${day}`, data);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Configuração salva!");
      qc.invalidateQueries({ queryKey: ["schedule"] });
    },
    onError: () => toast.error("Erro ao salvar"),
  });

  if (isLoading || !schedule) return <div className="page-content">Carregando...</div>;

  return (
    <div className="page-content">
      <div className="page-topbar">
        <div className="topbar-title">Configuração de Horários</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {schedule.map((day: any) => (
          <DayConfig
            key={day.dayOfWeek}
            day={day}
            dayName={DAYS[day.dayOfWeek]}
            onSave={(data: any) => updateMut.mutate({ day: day.dayOfWeek, data })}
          />
        ))}
      </div>
    </div>
  );
}

function DayConfig({ day, dayName, onSave }: any) {
  const [isOpen, setIsOpen] = useState(day.isOpen);
  const [openTime, setOpenTime] = useState(day.openTime);
  const [closeTime, setCloseTime] = useState(day.closeTime);
  const [slotDuration, setSlotDuration] = useState(day.slotDuration);
  const [maxSlots, setMaxSlots] = useState(day.maxSlots);

  const hasChanges =
    isOpen !== day.isOpen ||
    openTime !== day.openTime ||
    closeTime !== day.closeTime ||
    slotDuration !== day.slotDuration ||
    maxSlots !== day.maxSlots;

  return (
    <div className="card">
      <div className="card-body">
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ width: 120 }}>
            <strong>{dayName}</strong>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={isOpen}
              onChange={(e) => setIsOpen(e.target.checked)}
            />
            Aberto
          </label>

          {isOpen && (
            <>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  type="time"
                  className="form-control"
                  style={{ width: 100 }}
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                />
                <span>até</span>
                <input
                  type="time"
                  className="form-control"
                  style={{ width: 100 }}
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Duração</label>
                <select
                  className="form-control"
                  style={{ width: 100 }}
                  value={slotDuration}
                  onChange={(e) => setSlotDuration(parseInt(e.target.value))}
                >
                  <option value={30}>30 min</option>
                  <option value={60}>1 hora</option>
                  <option value={90}>1.5h</option>
                  <option value={120}>2 horas</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: 12, color: "var(--text-dim)" }}>Simultâneos</label>
                <input
                  type="number"
                  className="form-control"
                  style={{ width: 80 }}
                  min={1}
                  max={10}
                  value={maxSlots}
                  onChange={(e) => setMaxSlots(parseInt(e.target.value))}
                />
              </div>
            </>
          )}

          {hasChanges && (
            <button
              className="btn btn-primary btn-sm"
              onClick={() =>
                onSave({ isOpen, openTime, closeTime, slotDuration, maxSlots })
              }
              style={{ marginLeft: "auto" }}
            >
              <Save size={14} /> Salvar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}