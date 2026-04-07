import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle, Plus, Trash2, Car } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface VehicleForm {
  id: number; // chave local p/ React key
  plate: string;
  brand: string;
  model: string;
  year: string;
  color: string;
  km: string;
  fuel: string;
}

const emptyVehicle = (id: number): VehicleForm => ({
  id,
  plate: "",
  brand: "",
  model: "",
  year: "",
  color: "",
  km: "",
  fuel: "",
});

const FUEL_OPTIONS = ["Gasolina", "Etanol", "Flex", "Diesel", "GNV", "Elétrico", "Híbrido"];

const UF_OPTIONS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatCpfCnpj(value: string) {
  const d = value.replace(/\D/g, "");
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
            .replace(/(\d{3})(\d{3})(\d{0,3})/, "$1.$2.$3")
            .replace(/(\d{3})(\d{0,3})/, "$1.$2");
  }
  return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
          .replace(/(\d{2})(\d{3})(\d{3})(\d{0,4})/, "$1.$2.$3/$4")
          .replace(/(\d{2})(\d{3})(\d{0,3})/, "$1.$2.$3")
          .slice(0, 18);
}

async function fetchAddressByCep(cep: string) {
  const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  const data = await res.json();
  if (data.erro) throw new Error("CEP não encontrado");
  return data;
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function PublicClientRegisterPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [nextVehicleId, setNextVehicleId] = useState(1);

  // Dados do cliente
  const [client, setClient] = useState({
    name: "",
    phone: "",
    cpfCnpj: "",
    email: "",
    address: "",
    zipCode: "",
    addressNumber: "",
    neighborhood: "",
    city: "",
    state: "",
  });

  // Veículos
  const [vehicles, setVehicles] = useState<VehicleForm[]>([emptyVehicle(0)]);

  // ── Mutation ──
  const registerMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: client.name,
        phone: client.phone,
        cpfCnpj: client.cpfCnpj || undefined,
        email: client.email || undefined,
        address: [
          client.address,
          client.addressNumber ? `nº ${client.addressNumber}` : null,
          client.neighborhood,
          client.city && client.state ? `${client.city} - ${client.state}` : client.city || client.state,
          client.zipCode ? `CEP ${client.zipCode}` : null,
        ].filter(Boolean).join(", ") || undefined,
        vehicles: vehicles.map((v) => ({
          plate: v.plate,
          brand: v.brand,
          model: v.model,
          year: v.year,
          color: v.color || undefined,
          km: v.km || undefined,
          fuel: v.fuel || undefined,
        })),
      };
      const res = await api.post("/clients/public/register", payload);
      return res.data;
    },
    onSuccess: () => setStep(2),
    onError: (err: any) => {
      toast.error(err.response?.data?.error || "Erro ao cadastrar");
    },
  });

  // ── Handlers de veículo ──
  const updateVehicle = (id: number, field: keyof VehicleForm, value: string) => {
    setVehicles((prev) =>
      prev.map((v) => (v.id === id ? { ...v, [field]: value } : v))
    );
  };

  const addVehicle = () => {
    setVehicles((prev) => [...prev, emptyVehicle(nextVehicleId)]);
    setNextVehicleId((n) => n + 1);
  };

  const removeVehicle = (id: number) => {
    if (vehicles.length === 1) return;
    setVehicles((prev) => prev.filter((v) => v.id !== id));
  };

  // ── Validação step 1 ──
  const handleContinue = () => {
    if (!client.name.trim()) { toast.error("Informe o nome"); return; }
    if (!client.phone.trim()) { toast.error("Informe o telefone"); return; }
    setStep(1); // já está no step 1, vai para step de veículos — reuse as step
    handleSubmit();
  };

  const handleSubmit = () => {
    // Valida cliente
    if (!client.name.trim() || !client.phone.trim()) {
      toast.error("Nome e telefone são obrigatórios");
      return;
    }
    // Valida veículos
    for (const v of vehicles) {
      if (!v.plate.trim() || !v.brand.trim() || !v.model.trim() || !v.year.trim()) {
        toast.error("Preencha placa, marca, modelo e ano de todos os veículos");
        return;
      }
    }
    registerMutation.mutate();
  };

  // ── CEP ──
  const handleCep = async (cep: string) => {
    const digits = cep.replace(/\D/g, "");
    setClient((c) => ({ ...c, zipCode: digits }));
    if (digits.length === 8) {
      try {
        const data = await fetchAddressByCep(digits);
        setClient((c) => ({
          ...c,
          address: data.logradouro || c.address,
          neighborhood: data.bairro || c.neighborhood,
          city: data.localidade || c.city,
          state: data.uf || c.state,
        }));
      } catch {
        toast.error("CEP não encontrado");
      }
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // Tela de sucesso
  // ─────────────────────────────────────────────────────────────────────────────
  if (step === 2) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg-base)", display: "flex", alignItems: "center", justifyContent: "center", padding: "40px 20px" }}>
        <div style={{ maxWidth: 480, width: "100%", textAlign: "center" }}>
          <div style={{ marginBottom: 24 }}>
            <CheckCircle size={72} color="var(--green, #10B981)" />
          </div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, color: "var(--text-primary)", marginBottom: 12 }}>
            Cadastro Realizado!
          </h1>
          <p style={{ fontSize: 15, color: "var(--text-secondary)", marginBottom: 32, lineHeight: 1.6 }}>
            Seus dados foram registrados com sucesso.<br />
            Em breve nossa equipe poderá atendê-lo.
          </p>

          <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border)", borderRadius: "var(--radius-lg)", padding: 20, textAlign: "left", marginBottom: 28 }}>
            <div style={{ fontSize: 13, color: "var(--text-dim)", marginBottom: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Resumo</div>
            <div style={{ marginBottom: 6, fontWeight: 700, fontSize: 16, color: "var(--text-primary)" }}>{client.name}</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>{client.phone}{client.email ? ` · ${client.email}` : ""}</div>
            <div style={{ fontSize: 13, color: "var(--text-dim)", fontWeight: 600, marginBottom: 8 }}>
              {vehicles.length} veículo{vehicles.length !== 1 ? "s" : ""} cadastrado{vehicles.length !== 1 ? "s" : ""}:
            </div>
            {vehicles.map((v) => (
              <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: 13, color: "var(--text-secondary)" }}>
                <Car size={13} color="var(--text-dim)" />
                <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, color: "var(--text-primary)" }}>{v.plate.toUpperCase()}</span>
                <span>{v.brand} {v.model} {v.year}</span>
              </div>
            ))}
          </div>

          <button
            className="btn btn-primary"
            onClick={() => {
              setStep(1);
              setClient({ name:"",phone:"",cpfCnpj:"",email:"",address:"",zipCode:"",addressNumber:"",neighborhood:"",city:"",state:"" });
              setVehicles([emptyVehicle(0)]);
              setNextVehicleId(1);
            }}
            style={{ width: "100%" }}
          >
            Novo Cadastro
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Formulário principal
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", padding: "40px 20px" }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 32, marginBottom: 8, color: "var(--accent)" }}>
            Cadastro de Cliente
          </h1>
          <p style={{ color: "var(--text-dim)", fontSize: 14 }}>
            Preencha seus dados e os veículos que deseja cadastrar
          </p>
        </div>

        {/* ── Seção: Dados Pessoais ── */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <span className="card-title">Dados Pessoais</span>
          </div>
          <div className="card-body">

            <div className="form-group" style={{ marginBottom: 14 }}>
              <label className="form-label">Nome Completo *</label>
              <input
                className="form-control"
                value={client.name}
                onChange={(e) => setClient({ ...client, name: e.target.value })}
                placeholder="João da Silva"
              />
            </div>

            <div className="form-row form-row-2">
              <div className="form-group">
                <label className="form-label">Telefone *</label>
                <input
                  className="form-control"
                  value={client.phone}
                  onChange={(e) => setClient({ ...client, phone: e.target.value })}
                  placeholder="(31) 99999-9999"
                />
              </div>
              <div className="form-group">
                <label className="form-label">CPF / CNPJ</label>
                <input
                  className="form-control"
                  value={client.cpfCnpj}
                  onChange={(e) => setClient({ ...client, cpfCnpj: formatCpfCnpj(e.target.value) })}
                  placeholder="000.000.000-00"
                  style={{ fontFamily: "var(--font-mono)" }}
                  maxLength={18}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 14 }}>
              <label className="form-label">E-mail</label>
              <input
                type="email"
                className="form-control"
                value={client.email}
                onChange={(e) => setClient({ ...client, email: e.target.value })}
                placeholder="joao@email.com"
              />
            </div>

            {/* Endereço */}
            <div style={{ marginTop: 20, marginBottom: 14, fontSize: 13, fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Endereço
            </div>

            <div className="form-row form-row-2" style={{ marginBottom: 14 }}>
              <div className="form-group">
                <label className="form-label">CEP</label>
                <input
                  className="form-control"
                  value={client.zipCode}
                  onChange={(e) => handleCep(e.target.value)}
                  placeholder="00000-000"
                  maxLength={9}
                  style={{ fontFamily: "var(--font-mono)" }}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Número</label>
                <input
                  className="form-control"
                  value={client.addressNumber}
                  onChange={(e) => setClient({ ...client, addressNumber: e.target.value })}
                  placeholder="123"
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 14 }}>
              <label className="form-label">Rua / Logradouro</label>
              <input
                className="form-control"
                value={client.address}
                onChange={(e) => setClient({ ...client, address: e.target.value })}
                placeholder="Ex: Rua das Flores"
              />
            </div>

            <div className="form-row form-row-3">
              <div className="form-group">
                <label className="form-label">Bairro</label>
                <input
                  className="form-control"
                  value={client.neighborhood}
                  onChange={(e) => setClient({ ...client, neighborhood: e.target.value })}
                  placeholder="Centro"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Cidade</label>
                <input
                  className="form-control"
                  value={client.city}
                  onChange={(e) => setClient({ ...client, city: e.target.value })}
                  placeholder="Belo Horizonte"
                />
              </div>
              <div className="form-group">
                <label className="form-label">UF</label>
                <select
                  className="form-control"
                  value={client.state}
                  onChange={(e) => setClient({ ...client, state: e.target.value })}
                >
                  <option value="">UF</option>
                  {UF_OPTIONS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </div>
            </div>

          </div>
        </div>

        {/* ── Seção: Veículos ── */}
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header" style={{ justifyContent: "space-between" }}>
            <span className="card-title">
              Veículos
              <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 400, color: "var(--text-dim)" }}>
                ({vehicles.length} cadastrado{vehicles.length !== 1 ? "s" : ""})
              </span>
            </span>
            <button className="btn btn-ghost btn-sm" onClick={addVehicle}>
              <Plus size={14} /> Adicionar veículo
            </button>
          </div>

          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {vehicles.map((v, index) => (
              <div
                key={v.id}
                style={{
                  background: "var(--bg-base)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md, 8px)",
                  padding: 16,
                  position: "relative",
                }}
              >
                {/* Header do veículo */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>
                    <Car size={14} color="var(--accent)" />
                    Veículo {index + 1}
                    {v.plate && (
                      <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)", fontWeight: 700, marginLeft: 4 }}>
                        · {v.plate.toUpperCase()}
                      </span>
                    )}
                  </div>
                  {vehicles.length > 1 && (
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeVehicle(v.id)}
                      style={{ color: "var(--red, #EF4444)", padding: "4px 8px" }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>

                {/* Placa */}
                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label">Placa *</label>
                  <input
                    className="form-control"
                    value={v.plate}
                    onChange={(e) => updateVehicle(v.id, "plate", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    placeholder="ABC1234"
                    maxLength={7}
                    style={{ fontFamily: "var(--font-mono)", fontWeight: 700, letterSpacing: "0.08em" }}
                  />
                </div>

                {/* Marca / Modelo / Ano */}
                <div className="form-row form-row-3" style={{ marginBottom: 14 }}>
                  <div className="form-group">
                    <label className="form-label">Marca *</label>
                    <input
                      className="form-control"
                      value={v.brand}
                      onChange={(e) => updateVehicle(v.id, "brand", e.target.value)}
                      placeholder="Toyota"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Modelo *</label>
                    <input
                      className="form-control"
                      value={v.model}
                      onChange={(e) => updateVehicle(v.id, "model", e.target.value)}
                      placeholder="Corolla"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ano *</label>
                    <input
                      className="form-control"
                      value={v.year}
                      onChange={(e) => updateVehicle(v.id, "year", e.target.value.replace(/\D/g, ""))}
                      placeholder="2020"
                      maxLength={4}
                      style={{ fontFamily: "var(--font-mono)" }}
                    />
                  </div>
                </div>

                {/* Cor / KM / Combustível */}
                <div className="form-row form-row-3">
                  <div className="form-group">
                    <label className="form-label">Cor</label>
                    <input
                      className="form-control"
                      value={v.color}
                      onChange={(e) => updateVehicle(v.id, "color", e.target.value)}
                      placeholder="Prata"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">KM Atual</label>
                    <input
                      className="form-control"
                      value={v.km}
                      onChange={(e) => updateVehicle(v.id, "km", e.target.value.replace(/\D/g, ""))}
                      placeholder="50000"
                      style={{ fontFamily: "var(--font-mono)" }}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Combustível</label>
                    <select
                      className="form-control"
                      value={v.fuel}
                      onChange={(e) => updateVehicle(v.id, "fuel", e.target.value)}
                    >
                      <option value="">Selecione</option>
                      {FUEL_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            ))}

            {/* Botão adicionar inline */}
            <button
              className="btn btn-ghost"
              onClick={addVehicle}
              style={{ border: "1px dashed var(--border)", width: "100%", justifyContent: "center", padding: 12 }}
            >
              <Plus size={14} /> Adicionar outro veículo
            </button>
          </div>
        </div>

        {/* Botão final */}
        <button
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={registerMutation.isPending}
          style={{ width: "100%", padding: "14px", fontSize: 16 }}
        >
          {registerMutation.isPending ? "Cadastrando..." : "Concluir Cadastro"}
        </button>

        <div style={{ textAlign: "center", marginTop: 16 }}>
          <a href="/agendar" style={{ fontSize: 13, color: "var(--text-dim)", textDecoration: "none" }}>
            Quer agendar um serviço? Clique aqui
          </a>
        </div>
      </div>
    </div>
  );
}