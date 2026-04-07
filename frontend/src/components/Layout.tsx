import React, { useState } from "react";
import { Outlet, NavLink, useLocation } from "react-router-dom";
import {
  LogOut, LayoutDashboard, Wrench, Users, Car, UserCog,
  DollarSign, BookOpen, TrendingUp, Clock, Calendar,
  Shield, Menu, X, Sun, Moon, Palette,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { ordersApi } from "../lib/api";
import { useTheme, ACCENT_COLORS } from "../hooks/useTheme";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";

const NAV = [
  { to: "/dashboard", icon: <LayoutDashboard size={16} />, label: "Dashboard", roles: ["OWNER", "RECEPTIONIST"] },
  { section: "OPERACIONAL" },
  { to: "/os", icon: <Wrench size={16} />, label: "Ordens de Serviço", badge: "os", roles: ["OWNER", "MECHANIC", "RECEPTIONIST"] },
  { to: "/agendamentos", label: "Agendamentos", icon: <Calendar size={16} />, roles: ["OWNER", "MECHANIC", "RECEPTIONIST"] },
  { to: "/financial", icon: <DollarSign size={16} />, label: "Financeiro", roles: ["OWNER"] },
  { section: "CADASTROS" },
  { to: "/clients", icon: <Users size={16} />, label: "Clientes", roles: ["OWNER", "MECHANIC", "RECEPTIONIST"] },
  { to: "/vehicles", icon: <Car size={16} />, label: "Veículos", roles: ["OWNER", "MECHANIC", "RECEPTIONIST"] },
  { to: "/mechanics", icon: <UserCog size={16} />, label: "Mecânicos", roles: ["OWNER"] },
  { section: "CONFIGURAÇÕES", roles: ["OWNER", "RECEPTIONIST"] },
  { to: "/catalog", icon: <BookOpen size={16} />, label: "Catálogo", roles: ["OWNER", "RECEPTIONIST"] },
  { to: "/relatorios", label: "Relatórios", icon: <TrendingUp size={16} />, roles: ["OWNER", "RECEPTIONIST"] },
  { to: "/configuracoes/horarios", label: "Horários", icon: <Clock size={16} />, roles: ["OWNER"] },
  { to: "/usuarios", label: "Usuários", icon: <Shield />, roles: ["OWNER"] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, accent, toggleTheme, setAccent } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAccentPicker, setShowAccentPicker] = useState(false);
  const location = useLocation();

  useKeyboardShortcuts();

  const visibleItems = NAV.filter((item) =>
    (item.roles?.includes(user?.role || "") ?? true)
  );

  const { data: openOS } = useQuery({
    queryKey: ["os-open-count"],
    queryFn: async () => {
      const statuses = ["BUDGET", "APPROVED", "IN_PROGRESS", "WAITING_PART"];
      const results = await Promise.all(
        statuses.map((status) => ordersApi.list({ status, limit: 1 }))
      );
      return results.reduce((sum, r) => sum + r.data.total, 0);
    },
    refetchInterval: 60_000,
  });

  const initials = user?.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  React.useEffect(() => {
    setMobileMenuOpen(false);
    setShowAccentPicker(false);
  }, [location.pathname]);

  return (
    <div className="layout">
      {/* Mobile Header */}
      <div className="mobile-header">
        <button
          className="mobile-menu-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Menu"
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <div className="mobile-logo">⚙ OficinaPro</div>
        <div className="mobile-header-actions">
          <button
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
            aria-label="Alternar tema"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <div className="mobile-user-avatar">{initials}</div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="mobile-overlay" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* SIDEBAR */}
      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-logo">
          <div className="sidebar-logo-inner">
            <img
              src="/icons/favicon-96x96.png"
              alt="Logo"
              className="sidebar-logo-img"
              style={{ objectFit: "contain" }}
            />
            <div>
              <div className="logo-mark">OficinaPro</div>
              <div className="logo-sub">Fernando meu mecânico</div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {visibleItems.map((item, i) => {
            if ("section" in item)
              return <div key={i} className="nav-section-label">{item.section}</div>;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge === "os" && openOS ? (
                  <span className="nav-badge">{openOS}</span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {/* Controles de Tema */}
        <div className="sidebar-theme-controls">
          <button
            className="theme-toggle-btn theme-toggle-full"
            onClick={toggleTheme}
            title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
            <span>{theme === "dark" ? "Tema Claro" : "Tema Escuro"}</span>
          </button>

          <div className="accent-picker-wrap">
            <button
              className="theme-toggle-btn theme-toggle-full"
              onClick={() => setShowAccentPicker(!showAccentPicker)}
              title="Cor de destaque"
            >
              <Palette size={14} />
              <span>Cor de Destaque</span>
              <span
                className="accent-dot"
                style={{ background: ACCENT_COLORS.find((c) => c.key === accent)?.hex }}
              />
            </button>

            {showAccentPicker && (
              <div className="accent-picker-dropdown">
                {ACCENT_COLORS.map((color) => (
                  <button
                    key={color.key}
                    className={`accent-option ${accent === color.key ? "active" : ""}`}
                    onClick={() => { setAccent(color.key); setShowAccentPicker(false); }}
                    title={color.label}
                  >
                    <span className="accent-swatch" style={{ background: color.hex }} />
                    <span>{color.label}</span>
                    {accent === color.key && <span className="accent-check">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="shortcut-hint">
            <span className="shortcut-hint-label">Atalhos:</span>
            <kbd>N</kbd> Nova OS&nbsp;·&nbsp;<kbd>/</kbd> Busca&nbsp;
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{initials}</div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">
                {user?.id === 2
                  ? "Desenvolvedor"
                  : user?.role === "OWNER"
                    ? "Proprietário"
                    : user?.role === "MECHANIC"
                      ? "Mecânico"
                      : "Recepcionista"}
              </div>
            </div>
            <button className="logout-btn" onClick={logout} title="Sair">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
