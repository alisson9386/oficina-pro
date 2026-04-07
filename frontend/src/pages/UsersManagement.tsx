import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, ToggleLeft, ToggleRight, Save, Mail } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../lib/api";

const roleLabels: Record<string, string> = {
  OWNER: "Administrador",
  MECHANIC: "Mecânico",
  RECEPTIONIST: "Recepcionista",
};

const roleColors: Record<string, { color: string; bg: string; border: string }> = {
  OWNER:        { color: "#FF4D00", bg: "rgba(255,77,0,0.1)",    border: "rgba(255,77,0,0.3)"    },
  MECHANIC:     { color: "#A78BFA", bg: "rgba(139,92,246,0.1)", border: "rgba(139,92,246,0.25)" },
  RECEPTIONIST: { color: "#3B82F6", bg: "rgba(59,130,246,0.1)", border: "rgba(59,130,246,0.25)" },
};

export default function UsersManagementPage() {
  const qc = useQueryClient();
  const [passwordModal, setPasswordModal] = useState<{ userId: number; userName: string } | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const { data: users, isLoading } = useQuery({
    queryKey: ["users-list"],
    queryFn: async () => {
      const res = await api.get("/users");
      return res.data;
    },
  });

  const passwordMut = useMutation({
    mutationFn: async ({ userId, newPassword }: any) => {
      const res = await api.put(`/users/${userId}/password`, { newPassword });
      return res.data;
    },
    onSuccess: () => {
      toast.success("Senha alterada!");
      setPasswordModal(null);
      setNewPassword("");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao alterar senha");
    },
  });

  const toggleMut = useMutation({
    mutationFn: async (userId: number) => {
      const res = await api.patch(`/users/${userId}/toggle`);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Status atualizado!");
      qc.invalidateQueries({ queryKey: ["users-list"] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao atualizar");
    },
  });

  const roleMut = useMutation({
    mutationFn: async ({ userId, role }: any) => {
      const res = await api.put(`/users/${userId}/role`, { role });
      return res.data;
    },
    onSuccess: () => {
      toast.success("Permissão atualizada!");
      qc.invalidateQueries({ queryKey: ["users-list"] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || "Erro ao atualizar");
    },
  });

  return (
    <div className="page-content">
      <div className="page-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0 }}>
          <div className="topbar-title" style={{ width: "auto" }}>Gerenciar Usuários</div>
          {users && (
            <span style={{ background: "var(--accent-dim)", color: "var(--accent)", border: "1px solid rgba(255,77,0,0.3)", padding: "3px 10px", borderRadius: 20, fontSize: 12, fontWeight: 600, whiteSpace: "nowrap" }}>
              {users.length} usuário{users.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="loading-page"><div className="loading-spinner" /></div>
      ) : !users?.length ? (
        <div className="empty-state"><div className="es-icon">👥</div><p>Nenhum usuário encontrado</p></div>
      ) : (
        users.map((user: any) => {
          const rc = roleColors[user.role] ?? roleColors.MECHANIC;
          const initials = user.name.split(" ").slice(0, 2).map((w: string) => w[0]).join("").toUpperCase();

          return (
            <div key={user.id} style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              overflow: "hidden",
              marginBottom: 10,
              opacity: user.active ? 1 : 0.6,
              transition: "opacity 0.2s",
            }}>
              {/* Header: avatar + nome + badges + ações */}
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "10px 14px",
                background: "var(--bg-elevated)",
                borderBottom: "1px solid var(--border)",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 8, flexShrink: 0,
                    background: rc.bg, border: `1px solid ${rc.border}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 14, fontWeight: 700, color: rc.color,
                    fontFamily: "var(--font-display)",
                  }}>
                    {initials}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {user.name}
                    </div>
                    <div style={{ display: "flex", gap: 5, marginTop: 3, flexWrap: "wrap" }}>
                      <span className="badge" style={{ background: rc.bg, color: rc.color, border: `1px solid ${rc.border}`, fontSize: 10 }}>
                        {roleLabels[user.role] ?? user.role}
                      </span>
                      <span className="badge" style={{
                        background: user.active ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
                        color: user.active ? "#10B981" : "#EF4444",
                        border: `1px solid ${user.active ? "#10B98140" : "#EF444440"}`,
                        fontSize: 10,
                      }}>
                        {user.active ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Botões de ação */}
                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <button
                    className="btn btn-ghost btn-sm btn-icon"
                    onClick={() => { setPasswordModal({ userId: user.id, userName: user.name }); setNewPassword(""); }}
                    title="Alterar senha"
                  >
                    <Lock size={14} />
                  </button>
                  <button
                    className={`btn ${user.active ? "btn-warning" : "btn-success"} btn-sm btn-icon`}
                    onClick={() => toggleMut.mutate(user.id)}
                    title={user.active ? "Desativar usuário" : "Ativar usuário"}
                    disabled={user.role === "OWNER" ||toggleMut.isPending}
                  >
                    {user.active ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                  </button>
                </div>
              </div>

              {/* Body: email + seletor de cargo */}
              <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Mail size={13} color="var(--text-dim)" />
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 12.5, color: "var(--text-secondary)" }}>
                    {user.email}
                  </span>
                </div>

                <div>
                  <label style={{ fontSize: 11, fontWeight: 700, color: "var(--text-dim)", textTransform: "uppercase" as const, letterSpacing: 1, display: "block", marginBottom: 5 }}>
                    Nível de acesso
                  </label>
                  <select
                    className="form-control"
                    value={user.role}
                    onChange={(e) => roleMut.mutate({ userId: user.id, role: e.target.value })}
                    style={{ maxWidth: 220 }}
                    disabled={roleMut.isPending}
                  >
                    <option value="OWNER">Administrador</option>
                    <option value="MECHANIC">Mecânico</option>
                    <option value="RECEPTIONIST">Recepcionista</option>
                  </select>
                </div>
              </div>
            </div>
          );
        })
      )}

      {/* Modal de Senha */}
      {passwordModal && (
        <div className="modal-overlay" onClick={() => setPasswordModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="modal-title">Alterar Senha</div>
                <div className="modal-subtitle">{passwordModal.userName}</div>
              </div>
              <button className="close-btn" onClick={() => setPasswordModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Nova Senha (mín. 6 caracteres)</label>
                <input
                  type="password"
                  className="form-control"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Digite a nova senha"
                  autoFocus
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setPasswordModal(null)}>Cancelar</button>
              <button
                className="btn btn-primary"
                onClick={() => passwordMut.mutate({ userId: passwordModal.userId, newPassword })}
                disabled={!newPassword || newPassword.length < 6 || passwordMut.isPending}
              >
                <Save size={14} /> Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}