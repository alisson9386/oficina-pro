import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { User, Lock, Save } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";

export default function ProfilePage() {
  const qc = useQueryClient();
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const res = await api.get("/profile");
      return res.data;
    },
  });

  const passwordMut = useMutation({
    mutationFn: async (data: any) => {
      const res = await api.put("/profile/password", data);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Senha alterada com sucesso!");
      setShowPasswordForm(false);
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao alterar senha");
    },
  });

  const handlePasswordChange = () => {
    if (!passwords.currentPassword || !passwords.newPassword || !passwords.confirmPassword) {
      toast.error("Preencha todos os campos");
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error("Nova senha e confirmação não conferem");
      return;
    }

    if (passwords.newPassword.length < 6) {
      toast.error("Nova senha deve ter no mínimo 6 caracteres");
      return;
    }

    passwordMut.mutate({
      currentPassword: passwords.currentPassword,
      newPassword: passwords.newPassword,
    });
  };

  const roleLabels = {
    OWNER: "Administrador",
    MECHANIC: "Mecânico",
    RECEPTIONIST: "Recepcionista",
  };

  if (!profile) return <div className="page-content">Carregando...</div>;

  return (
    <div className="page-content">
      <div className="page-topbar">
        <div className="topbar-title">Meu Perfil</div>
      </div>

      <div style={{ maxWidth: 600, margin: "0 auto" }}>
        {/* Dados do Usuário */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <User size={18} />
            <span className="card-title">Informações Pessoais</span>
          </div>
          <div className="card-body">
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <div className="form-label">Nome</div>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{profile.name}</div>
              </div>
              <div>
                <div className="form-label">Email</div>
                <div style={{ fontSize: 14, fontFamily: "var(--font-mono)" }}>{profile.email}</div>
              </div>
              <div>
                <div className="form-label">Cargo</div>
                <span
                  className="badge"
                  style={{
                    background: "var(--accent-dim)",
                    color: "var(--accent)",
                    border: "1px solid var(--accent)",
                  }}
                >
                  {roleLabels[profile.role as keyof typeof roleLabels]}
                </span>
              </div>
              {profile.mechanic && (
                <div>
                  <div className="form-label">Telefone</div>
                  <div style={{ fontSize: 14 }}>{profile.mechanic.phone || "—"}</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Alterar Senha */}
        <div className="card">
          <div className="card-header">
            <Lock size={18} />
            <span className="card-title">Segurança</span>
          </div>
          <div className="card-body">
            {!showPasswordForm ? (
              <button
                className="btn btn-primary"
                onClick={() => setShowPasswordForm(true)}
              >
                <Lock size={14} /> Alterar Senha
              </button>
            ) : (
              <div>
                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label">Senha Atual *</label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwords.currentPassword}
                    onChange={(e) =>
                      setPasswords({ ...passwords, currentPassword: e.target.value })
                    }
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 14 }}>
                  <label className="form-label">Nova Senha * (mín. 6 caracteres)</label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwords.newPassword}
                    onChange={(e) =>
                      setPasswords({ ...passwords, newPassword: e.target.value })
                    }
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 20 }}>
                  <label className="form-label">Confirmar Nova Senha *</label>
                  <input
                    type="password"
                    className="form-control"
                    value={passwords.confirmPassword}
                    onChange={(e) =>
                      setPasswords({ ...passwords, confirmPassword: e.target.value })
                    }
                  />
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      setShowPasswordForm(false);
                      setPasswords({
                        currentPassword: "",
                        newPassword: "",
                        confirmPassword: "",
                      });
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={handlePasswordChange}
                    disabled={passwordMut.isPending}
                  >
                    <Save size={14} /> Salvar Nova Senha
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}