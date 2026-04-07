import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Calendar, Clock, CheckCircle, ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";

export default function PublicBookingPage() {
  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [form, setForm] = useState({
    clientName: "",
    clientPhone: "",
    clientEmail: "",
    vehiclePlate: "",
    vehicleBrand: "",
    vehicleModel: "",
    vehicleYear: "",
    notes: "",
    address: "",
    addressNumber: "",
    neighborhood: "",
    city: "",
    state: "",
    zipCode: "",
  });
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Buscar serviços agendáveis
  const { data: services } = useQuery({
    queryKey: ["public-services"],
    queryFn: async () => {
      const res = await api.get("/appointments/public/services");
      return res.data;
    },
  });

  // Buscar horários disponíveis
  const { data: availability } = useQuery({
    queryKey: ["availability", selectedDate, selectedService?.id],
    queryFn: async () => {
      const res = await api.get("/appointments/public/availability", {
        params: { date: selectedDate, serviceId: selectedService.id },
      });
      return res.data;
    },
    enabled: !!selectedDate && !!selectedService,
  });

  // Criar agendamento
  const bookMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.post("/appointments/public/book", data);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Agendamento realizado com sucesso!");
      setStep(4); // Tela de confirmação
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao agendar");
    },
  });

  const handleSubmit = () => {
    if (!selectedService || !selectedDate || !selectedTime) {
      toast.error("Selecione serviço, data e horário");
      return;
    }

    if (!form.clientName || !form.clientPhone || !form.vehiclePlate ||
      !form.zipCode || !form.address || !form.addressNumber ||
      !form.neighborhood || !form.city || !form.state) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }

    bookMutation.mutate({
      serviceId: selectedService.id,
      scheduledDate: selectedDate,
      scheduledTime: selectedTime,
      ...form,
    });
  };

  // Gera próximos 30 dias disponíveis
  const getAvailableDates = () => {
    const dates = [];
    const today = new Date();
    for (let i = 1; i <= 30; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      dates.push(date.toISOString().split("T")[0]);
    }
    return dates;
  };

  const generateCalendarDays = (month: Date) => {
    const year = month.getFullYear();
    const monthNum = month.getMonth();

    // Primeiro dia do mês
    const firstDay = new Date(year, monthNum, 1);
    const startingDayOfWeek = firstDay.getDay();

    // Último dia do mês
    const lastDay = new Date(year, monthNum + 1, 0);
    const daysInMonth = lastDay.getDate();

    // Dias do mês anterior
    const prevMonth = new Date(year, monthNum, 0);
    const daysInPrevMonth = prevMonth.getDate();

    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Dias do mês anterior
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const day = daysInPrevMonth - i;
      const date = new Date(year, monthNum - 1, day);
      days.push({
        day,
        dateStr: date.toISOString().split("T")[0],
        isCurrentMonth: false,
        isPast: date < today,
      });
    }

    // Dias do mês atual
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, monthNum, day);
      days.push({
        day,
        dateStr: date.toISOString().split("T")[0],
        isCurrentMonth: true,
        isPast: date < today,
      });
    }

    // Dias do próximo mês para completar a grade
    const remainingDays = 42 - days.length; // 6 semanas * 7 dias
    for (let day = 1; day <= remainingDays; day++) {
      const date = new Date(year, monthNum + 1, day);
      days.push({
        day,
        dateStr: date.toISOString().split("T")[0],
        isCurrentMonth: false,
        isPast: date < today,
      });
    }

    return days;
  };

  const fetchAddress = async (cep: string) => {
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await response.json();

      if (!data.erro) {
        setForm({
          ...form,
          zipCode: cep,
          address: data.logradouro || "",
          neighborhood: data.bairro || "",
          city: data.localidade || "",
          state: data.uf || "",
        });
      } else {
        toast.error("CEP não encontrado");
      }
    } catch (error) {
      console.error("Erro ao buscar CEP:", error);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", padding: "40px 20px" }}>
      <div style={{ maxWidth: 800, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 36, marginBottom: 8, color: "var(--accent)" }}>
            Agende seu Serviço
          </h1>
          <p style={{ color: "var(--text-dim)" }}>Escolha o serviço, data e horário de sua preferência</p>
        </div>

        {/* Progress Steps */}
        <div style={{ display: "flex", justifyContent: "center", gap: 16, marginBottom: 40, flexWrap: "wrap" }}>
          {[
            { num: 1, label: "Serviço" },
            { num: 2, label: "Data & Hora" },
            { num: 3, label: "Seus Dados" },
            { num: 4, label: "Confirmação" },
          ].map((s) => (
            <div
              key={s.num}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 16px",
                borderRadius: 20,
                background: step >= s.num ? "var(--accent-dim)" : "var(--bg-surface)",
                border: `2px solid ${step >= s.num ? "var(--accent)" : "var(--border)"}`,
                color: step >= s.num ? "var(--accent)" : "var(--text-dim)",
                fontWeight: 600,
              }}
            >
              <span style={{
                width: 24,
                height: 24,
                borderRadius: "50%",
                background: step >= s.num ? "var(--accent)" : "var(--border)",
                color: step >= s.num ? "#000" : "var(--text-dim)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 13,
                fontWeight: 700,
              }}>
                {step > s.num ? "✓" : s.num}
              </span>
              <span className="hide-mobile">{s.label}</span>
            </div>
          ))}
        </div>

        {/* Step 1: Selecionar Serviço */}
        {step === 1 && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">Escolha o Serviço</span>
            </div>
            <div className="card-body">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 12 }}>
                {services?.map((service: any) => (
                  <div
                    key={service.id}
                    onClick={() => {
                      setSelectedService(service);
                      setStep(2);
                    }}
                    style={{
                      padding: 16,
                      border: `2px solid ${selectedService?.id === service.id ? "var(--accent)" : "var(--border)"}`,
                      borderRadius: 8,
                      cursor: "pointer",
                      background: selectedService?.id === service.id ? "var(--accent-dim)" : "var(--bg-surface)",
                      transition: "all 0.2s",
                    }}
                    className="hover-lift"
                  >
                    <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 4, color: "var(--text-primary)" }}>
                      {service.name}
                    </div>
                    {service.description && (
                      <div style={{ fontSize: 13, color: "var(--text-dim)", marginBottom: 8 }}>
                        {service.description}
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                      <span style={{ fontSize: 18, fontWeight: 700, color: "var(--accent)" }}>
                        R$ {Number(service.basePrice).toFixed(2)}
                      </span>
                      {service.estimatedTime && (
                        <span style={{ fontSize: 12, color: "var(--text-dim)" }}>
                          ~{service.estimatedTime} min
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Selecionar Data e Hora */}
        {step === 2 && (
          <div className="card">
            <div className="card-header">
              <button className="btn btn-ghost btn-sm" onClick={() => setStep(1)}>
                <ArrowLeft size={14} /> Voltar
              </button>
              <span className="card-title">Escolha Data e Horário</span>
            </div>
            <div className="card-body">
              {selectedService && (
                <div style={{ padding: 12, background: "var(--accent-dim)", borderRadius: 8, marginBottom: 16 }}>
                  <strong style={{ color: "var(--accent)" }}>Serviço selecionado:</strong> {selectedService.name}
                </div>
              )}

              <div style={{ marginBottom: 20 }}>
                <label className="form-label" style={{ marginBottom: 12, display: "block" }}>Escolha uma Data</label>

                {/* Header do mês */}
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  padding: "12px 16px",
                  background: "var(--bg-surface)",
                  borderRadius: 8,
                }}>
                  <button
                    type="button"
                    onClick={() => {
                      const newMonth = new Date(currentMonth);
                      newMonth.setMonth(newMonth.getMonth() - 1);
                      setCurrentMonth(newMonth);
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      fontSize: 18,
                      padding: "4px 8px",
                    }}
                  >
                    ‹
                  </button>
                  <span style={{ fontWeight: 600, fontSize: 15 }}>
                    {currentMonth.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const newMonth = new Date(currentMonth);
                      newMonth.setMonth(newMonth.getMonth() + 1);
                      setCurrentMonth(newMonth);
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      fontSize: 18,
                      padding: "4px 8px",
                    }}
                  >
                    ›
                  </button>
                </div>

                {/* Dias da semana */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: 4,
                  marginBottom: 8,
                }}>
                  {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => (
                    <div
                      key={day}
                      style={{
                        textAlign: "center",
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--text-dim)",
                        padding: 8,
                      }}
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Grid de dias */}
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: 4,
                }}>
                  {generateCalendarDays(currentMonth).map((day, idx) => {
                    const isSelected = selectedDate === day.dateStr;
                    const isToday = day.dateStr === new Date().toISOString().split("T")[0];
                    const isPast = day.isPast;
                    const isCurrentMonth = day.isCurrentMonth;

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!isCurrentMonth || isPast}
                        onClick={() => {
                          if (isCurrentMonth && !isPast) {
                            setSelectedDate(day.dateStr);
                            setSelectedTime("");
                          }
                        }}
                        style={{
                          aspectRatio: "1",
                          padding: 8,
                          borderRadius: 8,
                          border: `2px solid ${isSelected ? "var(--accent)" : "transparent"}`,
                          background: isSelected ? "var(--accent-dim)" : isToday ? "rgba(59,130,246,0.1)" : isCurrentMonth ? "var(--bg-surface)" : "transparent",
                          color: !isCurrentMonth ? "var(--text-dim)" : isPast ? "var(--text-dim)" : isSelected ? "var(--accent)" : "var(--text-primary)",
                          cursor: isCurrentMonth && !isPast ? "pointer" : "not-allowed",
                          fontWeight: isSelected || isToday ? 700 : 400,
                          fontSize: 14,
                          transition: "all 0.15s",
                          opacity: isCurrentMonth ? 1 : 0.3,
                        }}
                        onMouseOver={(e) => {
                          if (isCurrentMonth && !isPast && !isSelected) {
                            e.currentTarget.style.background = "var(--bg-elevated)";
                          }
                        }}
                        onMouseOut={(e) => {
                          if (!isSelected && !isToday) {
                            e.currentTarget.style.background = isCurrentMonth ? "var(--bg-surface)" : "transparent";
                          }
                        }}
                      >
                        {day.day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/*<div style={{ marginBottom: 20 }}>
                <label className="form-label">Data</label>
                <select
                  className="form-control"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSelectedTime("");
                  }}
                >
                  <option value="">Selecione uma data</option>
                  {getAvailableDates().map((date) => {
                    const d = new Date(date + "T00:00:00");
                    const dayName = d.toLocaleDateString("pt-BR", { weekday: "long" });
                    const dateStr = d.toLocaleDateString("pt-BR");
                    return (
                      <option key={date} value={date}>
                        {dayName} - {dateStr}
                      </option>
                    );
                  })}
                </select>
              </div>*/}

              {selectedDate && availability && (
                <div>
                  <label className="form-label">Horário</label>
                  {availability.available ? (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 8 }}>
                      {availability.slots.map((slot: any) => (
                        <button
                          key={slot.time}
                          disabled={!slot.available}
                          onClick={() => setSelectedTime(slot.time)}
                          style={{
                            padding: "12px",
                            borderRadius: 6,
                            border: `2px solid ${selectedTime === slot.time ? "var(--accent)" : slot.available ? "var(--border)" : "transparent"}`,
                            background: selectedTime === slot.time ? "var(--accent-dim)" : slot.available ? "var(--bg-surface)" : "var(--bg-base)",
                            color: slot.available ? (selectedTime === slot.time ? "var(--accent)" : "var(--text-primary)") : "var(--text-dim)",
                            cursor: slot.available ? "pointer" : "not-allowed",
                            fontWeight: selectedTime === slot.time ? 700 : 400,
                            opacity: slot.available ? 1 : 0.4,
                          }}
                        >
                          <Clock size={14} style={{ marginRight: 4 }} />
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="alert alert-warn">Não há horários disponíveis para esta data</div>
                  )}
                </div>
              )}

              {selectedDate && selectedTime && (
                <button
                  className="btn btn-primary"
                  onClick={() => setStep(3)}
                  style={{ marginTop: 20, width: "100%" }}
                >
                  Continuar <ArrowLeft size={14} style={{ transform: "rotate(180deg)" }} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Dados do Cliente */}
        {step === 3 && (
          <div className="card">
            <div className="card-header">
              <button className="btn btn-ghost btn-sm" onClick={() => setStep(2)}>
                <ArrowLeft size={14} /> Voltar
              </button>
              <span className="card-title">Seus Dados</span>
            </div>
            <div className="card-body">
              {/* Resumo */}
              <div style={{ padding: 12, background: "var(--bg-surface)", borderRadius: 8, marginBottom: 20 }}>
                <div style={{ fontSize: 13, color: "var(--text-dim)", marginBottom: 4 }}>Resumo do Agendamento</div>
                <div style={{ fontWeight: 600 }}>{selectedService?.name}</div>
                <div style={{ fontSize: 14, color: "var(--text-secondary)", marginTop: 4 }}>
                  {new Date(selectedDate + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })} às {selectedTime}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Nome Completo *</label>
                <input
                  className="form-control"
                  value={form.clientName}
                  onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                  placeholder="João Silva"
                />
              </div>

              <div className="form-row form-row-2">
                <div className="form-group">
                  <label className="form-label">Telefone *</label>
                  <input
                    className="form-control"
                    value={form.clientPhone}
                    onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                    placeholder="(11) 99999-9999"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-control"
                    value={form.clientEmail}
                    onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
                    placeholder="joao@email.com"
                  />
                </div>
              </div>

              <div style={{ marginTop: 16, marginBottom: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8, color: "var(--text-primary)" }}>
                  Dados do Veículo
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Placa *</label>
                <input
                  className="form-control"
                  value={form.vehiclePlate}
                  onChange={(e) => setForm({ ...form, vehiclePlate: e.target.value.toUpperCase() })}
                  placeholder="ABC-1234"
                  maxLength={8}
                  style={{ fontFamily: "var(--font-mono)", fontWeight: 600 }}
                />
              </div>

              <div className="form-row form-row-3">
                <div className="form-group">
                  <label className="form-label">Marca *</label>
                  <input
                    className="form-control"
                    value={form.vehicleBrand}
                    onChange={(e) => setForm({ ...form, vehicleBrand: e.target.value })}
                    placeholder="Ex: Toyota"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Modelo *</label>
                  <input
                    className="form-control"
                    value={form.vehicleModel}
                    onChange={(e) => setForm({ ...form, vehicleModel: e.target.value })}
                    placeholder="Ex: Corolla"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Ano *</label>
                  <input
                    className="form-control"
                    value={form.vehicleYear}
                    onChange={(e) => setForm({ ...form, vehicleYear: e.target.value })}
                    placeholder="Ex: 2020"
                  />
                </div>
              </div>

              <div style={{ marginTop: 20, marginBottom: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: "var(--text-primary)" }}>
                  Endereço
                </div>
              </div>

              <div className="form-row form-row-2">
                <div className="form-group">
                  <label className="form-label">CEP *</label>
                  <input
                    className="form-control"
                    value={form.zipCode}
                    onChange={(e) => {
                      const cep = e.target.value.replace(/\D/g, "");
                      setForm({ ...form, zipCode: cep });
                      if (cep.length === 8) {
                        fetchAddress(cep);
                      }
                    }}
                    placeholder="00000-000"
                    maxLength={9}
                    style={{ fontFamily: "var(--font-mono)" }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Número *</label>
                  <input
                    className="form-control"
                    value={form.addressNumber}
                    onChange={(e) => setForm({ ...form, addressNumber: e.target.value })}
                    placeholder="123"
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Rua *</label>
                <input
                  className="form-control"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Ex: Rua das Flores"
                />
              </div>

              <div className="form-row form-row-3">
                <div className="form-group">
                  <label className="form-label">Bairro *</label>
                  <input
                    className="form-control"
                    value={form.neighborhood}
                    onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                    placeholder="Ex: Centro"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Cidade *</label>
                  <input
                    className="form-control"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Ex: São Paulo"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">UF *</label>
                  <select
                    className="form-control"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  >
                    <option value="">Selecione</option>
                    <option value="AC">AC</option>
                    <option value="AL">AL</option>
                    <option value="AP">AP</option>
                    <option value="AM">AM</option>
                    <option value="BA">BA</option>
                    <option value="CE">CE</option>
                    <option value="DF">DF</option>
                    <option value="ES">ES</option>
                    <option value="GO">GO</option>
                    <option value="MA">MA</option>
                    <option value="MT">MT</option>
                    <option value="MS">MS</option>
                    <option value="MG">MG</option>
                    <option value="PA">PA</option>
                    <option value="PB">PB</option>
                    <option value="PR">PR</option>
                    <option value="PE">PE</option>
                    <option value="PI">PI</option>
                    <option value="RJ">RJ</option>
                    <option value="RN">RN</option>
                    <option value="RS">RS</option>
                    <option value="RO">RO</option>
                    <option value="RR">RR</option>
                    <option value="SC">SC</option>
                    <option value="SP">SP</option>
                    <option value="SE">SE</option>
                    <option value="TO">TO</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label">Observações</label>
                <textarea
                  className="form-control"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  rows={3}
                  placeholder="Alguma informação adicional..."
                  style={{ resize: "vertical" }}
                />
              </div>

              <button
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={bookMutation.isPending}
                style={{ width: "100%", padding: "14px", fontSize: 16 }}
              >
                {bookMutation.isPending ? "Confirmando..." : "Confirmar Agendamento"}
              </button>
            </div>
          </div>

        )}

        {/* Step 4: Confirmação */}
        {step === 4 && (
          <div className="card" style={{ textAlign: "center" }}>
            <div className="card-body" style={{ padding: 40 }}>
              <div style={{ marginBottom: 24 }}>
                <CheckCircle size={64} style={{ color: "var(--green)" }} />
              </div>
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: 28, marginBottom: 12, color: "var(--green)" }}>
                Agendamento Confirmado!
              </h2>
              <p style={{ fontSize: 16, color: "var(--text-secondary)", marginBottom: 24 }}>
                Seu agendamento foi realizado com sucesso. Em breve entraremos em contato para confirmar.
              </p>

              <div style={{ background: "var(--bg-surface)", padding: 20, borderRadius: 8, marginBottom: 24, textAlign: "left" }}>
                <div style={{ marginBottom: 12 }}>
                  <strong>Serviço:</strong> {selectedService?.name}
                </div>
                <div style={{ marginBottom: 12 }}>
                  <strong>Data:</strong> {new Date(selectedDate + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
                </div>
                <div style={{ marginBottom: 12 }}>
                  <strong>Horário:</strong> {selectedTime}
                </div>
                <div>
                  <strong>Veículo:</strong> {form.vehiclePlate} - {form.vehicleBrand} {form.vehicleModel} {form.vehicleYear}
                </div>
              </div>

              <button
                className="btn btn-primary"
                onClick={() => {
                  setStep(1);
                  setSelectedService(null);
                  setSelectedDate("");
                  setSelectedTime("");
                  setForm({
                    clientName: "",
                    clientPhone: "",
                    clientEmail: "",
                    vehiclePlate: "",
                    vehicleBrand: "",
                    vehicleModel: "",
                    vehicleYear: "",
                    notes: "",
                    address: "",
                    addressNumber: "",
                    neighborhood: "",
                    city: "",
                    state: "",
                    zipCode: "",
                  });
                }}
              >
                Fazer Novo Agendamento
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}