import React, { createContext, useContext, useEffect, useState } from "react";

export type AccentColor = "orange" | "blue" | "green" | "purple" | "red";

export interface AccentConfig {
  key: AccentColor;
  label: string;
  hex: string;
  dim: string;
  glow: string;
}

export const ACCENT_COLORS: AccentConfig[] = [
  { key: "orange", label: "Laranja",  hex: "#FF4D00", dim: "rgba(255,77,0,0.15)",    glow: "0 0 24px rgba(255,77,0,0.25)" },
  { key: "blue",   label: "Azul",     hex: "#3B82F6", dim: "rgba(59,130,246,0.15)",  glow: "0 0 24px rgba(59,130,246,0.25)" },
  { key: "green",  label: "Verde",    hex: "#22C55E", dim: "rgba(34,197,94,0.15)",   glow: "0 0 24px rgba(34,197,94,0.25)" },
  { key: "purple", label: "Roxo",     hex: "#8B5CF6", dim: "rgba(139,92,246,0.15)",  glow: "0 0 24px rgba(139,92,246,0.25)" },
  { key: "red",    label: "Vermelho", hex: "#EF4444", dim: "rgba(239,68,68,0.15)",   glow: "0 0 24px rgba(239,68,68,0.25)" },
];

interface ThemeContextType {
  theme: "dark" | "light";
  accent: AccentColor;
  toggleTheme: () => void;
  setAccent: (a: AccentColor) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "dark",
  accent: "orange",
  toggleTheme: () => {},
  setAccent: () => {},
});

const STORAGE_THEME  = "oficina-theme";
const STORAGE_ACCENT = "oficina-accent";

function applyTheme(theme: "dark" | "light", accent: AccentColor) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);

  const cfg = ACCENT_COLORS.find((c) => c.key === accent) ?? ACCENT_COLORS[0];
  root.style.setProperty("--accent",      cfg.hex);
  root.style.setProperty("--accent-dim",  cfg.dim);
  root.style.setProperty("--accent-glow", cfg.glow);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme,  setTheme]  = useState<"dark" | "light">(() =>
    (localStorage.getItem(STORAGE_THEME) as "dark" | "light") ?? "dark"
  );
  const [accent, setAccentState] = useState<AccentColor>(() =>
    (localStorage.getItem(STORAGE_ACCENT) as AccentColor) ?? "orange"
  );

  useEffect(() => {
    applyTheme(theme, accent);
  }, [theme, accent]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem(STORAGE_THEME, next);
  };

  const setAccent = (a: AccentColor) => {
    setAccentState(a);
    localStorage.setItem(STORAGE_ACCENT, a);
  };

  return (
    <ThemeContext.Provider value={{ theme, accent, toggleTheme, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
