import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
  ReactNode,
} from "react";
import { AlertTriangle, CheckCircle, Info, XCircle, X } from "lucide-react";

// ─── Tipos ────────────────────────────────────────────────────────────────────

type DialogVariant = "success" | "danger" | "warning" | "info" | "confirm";

interface DialogOptions {
  title: string;
  message?: string;
  variant?: DialogVariant;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Só relevante quando variant = "confirm" */
  onConfirm?: () => void | Promise<void>;
}

interface DialogState extends DialogOptions {
  open: boolean;
  loading: boolean;
}

interface DialogContextValue {
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
  confirm: (options: Omit<DialogOptions, "variant">) => void;
}

// ─── Contexto ─────────────────────────────────────────────────────────────────

const DialogContext = createContext<DialogContextValue | null>(null);

// ─── Config por variante ──────────────────────────────────────────────────────

const VARIANT_CONFIG: Record<
  DialogVariant,
  { icon: ReactNode; color: string; bg: string; border: string; btnClass: string }
> = {
  success: {
    icon: <CheckCircle size={36} strokeWidth={1.8} />,
    color: "#22C55E",
    bg: "rgba(34,197,94,0.08)",
    border: "rgba(34,197,94,0.2)",
    btnClass: "btn-success",
  },
  danger: {
    icon: <XCircle size={36} strokeWidth={1.8} />,
    color: "#EF4444",
    bg: "rgba(239,68,68,0.08)",
    border: "rgba(239,68,68,0.2)",
    btnClass: "btn-danger",
  },
  warning: {
    icon: <AlertTriangle size={36} strokeWidth={1.8} />,
    color: "#F59E0B",
    bg: "rgba(245,158,11,0.08)",
    border: "rgba(245,158,11,0.2)",
    btnClass: "btn-warning",
  },
  info: {
    icon: <Info size={36} strokeWidth={1.8} />,
    color: "#3B82F6",
    bg: "rgba(59,130,246,0.08)",
    border: "rgba(59,130,246,0.2)",
    btnClass: "btn-ghost",
  },
  confirm: {
    icon: <AlertTriangle size={36} strokeWidth={1.8} />,
    color: "#FF4D00",
    bg: "rgba(255,77,0,0.08)",
    border: "rgba(255,77,0,0.2)",
    btnClass: "btn-danger",
  },
};

// ─── Componente do Dialog ─────────────────────────────────────────────────────

function DialogComponent({
  state,
  onClose,
  onConfirm,
}: {
  state: DialogState;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const isConfirm = state.variant === "confirm";
  const cfg = VARIANT_CONFIG[state.variant ?? "info"];

  // Fechar com Escape
  useEffect(() => {
    if (!state.open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [state.open, onClose]);

  // Travar scroll do body
  useEffect(() => {
    if (state.open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [state.open]);

  if (!state.open) return null;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current) onClose();
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.75)",
        backdropFilter: "blur(5px)",
        WebkitBackdropFilter: "blur(5px)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        animation: "swal-overlay-in 0.18s ease",
      }}
    >
      <div
        style={{
          background: "var(--bg-surface)",
          border: `1px solid var(--border-strong)`,
          borderRadius: "var(--radius-lg)",
          width: "100%",
          maxWidth: 420,
          boxShadow: "0 32px 80px rgba(0,0,0,0.7)",
          animation: "swal-in 0.22s cubic-bezier(0.34,1.56,0.64,1)",
          overflow: "hidden",
          position: "relative",
        }}
      >
        {/* Faixa colorida no topo */}
        <div
          style={{
            height: 3,
            background: cfg.color,
            opacity: 0.9,
          }}
        />

        {/* Botão fechar */}
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: 14,
            right: 14,
            background: "none",
            border: "none",
            color: "var(--text-dim)",
            cursor: "pointer",
            padding: 4,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
            transition: "color 0.12s, background 0.12s",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "var(--text-primary)";
            e.currentTarget.style.background = "var(--bg-elevated)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "var(--text-dim)";
            e.currentTarget.style.background = "none";
          }}
        >
          <X size={16} />
        </button>

        {/* Corpo */}
        <div
          style={{
            padding: "32px 28px 28px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 16,
          }}
        >
          {/* Ícone */}
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              background: cfg.bg,
              border: `1.5px solid ${cfg.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: cfg.color,
              flexShrink: 0,
            }}
          >
            {cfg.icon}
          </div>

          {/* Texto */}
          <div>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 20,
                fontWeight: 700,
                color: "var(--text-primary)",
                letterSpacing: 0.3,
                marginBottom: state.message ? 8 : 0,
              }}
            >
              {state.title}
            </div>
            {state.message && (
              <div
                style={{
                  fontSize: 13.5,
                  color: "var(--text-secondary)",
                  lineHeight: 1.55,
                  maxWidth: 320,
                }}
              >
                {state.message}
              </div>
            )}
          </div>

          {/* Ações */}
          <div
            style={{
              display: "flex",
              gap: 10,
              width: "100%",
              marginTop: 4,
              flexDirection: isConfirm ? "row" : "column",
            }}
          >
            {isConfirm && (
              <button
                className="btn btn-ghost"
                onClick={onClose}
                style={{ flex: 1, justifyContent: "center" }}
                disabled={state.loading}
              >
                {state.cancelLabel ?? "Cancelar"}
              </button>
            )}
            <button
              className={`btn ${cfg.btnClass}`}
              onClick={isConfirm ? onConfirm : onClose}
              style={{ flex: 1, justifyContent: "center", position: "relative" }}
              disabled={state.loading}
            >
              {state.loading ? (
                <span
                  style={{
                    width: 14,
                    height: 14,
                    border: "2px solid currentColor",
                    borderTopColor: "transparent",
                    borderRadius: "50%",
                    display: "inline-block",
                    animation: "swal-spin 0.7s linear infinite",
                  }}
                />
              ) : (
                state.confirmLabel ?? (isConfirm ? "Confirmar" : "OK")
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Keyframes injetados via style tag */}
      <style>{`
        @keyframes swal-overlay-in {
          from { opacity: 0 }
          to   { opacity: 1 }
        }
        @keyframes swal-in {
          from { opacity: 0; transform: scale(0.88) translateY(12px) }
          to   { opacity: 1; transform: scale(1) translateY(0) }
        }
        @keyframes swal-spin {
          to { transform: rotate(360deg) }
        }
      `}</style>
    </div>
  );
}

// ─── Provider ─────────────────────────────────────────────────────────────────

const INITIAL: DialogState = {
  open: false,
  loading: false,
  title: "",
  message: "",
  variant: "info",
  confirmLabel: undefined,
  cancelLabel: undefined,
  onConfirm: undefined,
};

export function DialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DialogState>(INITIAL);

  const close = useCallback(() => {
    setState((s) => ({ ...s, open: false }));
  }, []);

  const open = useCallback((opts: DialogOptions) => {
    setState({ ...INITIAL, ...opts, open: true, loading: false });
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!state.onConfirm) { close(); return; }
    setState((s) => ({ ...s, loading: true }));
    try {
      await state.onConfirm();
      close();
    } catch {
      setState((s) => ({ ...s, loading: false }));
    }
  }, [state.onConfirm, close]);

  const ctx: DialogContextValue = {
    success: (title, message) => open({ title, message, variant: "success" }),
    error:   (title, message) => open({ title, message, variant: "danger"  }),
    warning: (title, message) => open({ title, message, variant: "warning" }),
    info:    (title, message) => open({ title, message, variant: "info"    }),
    confirm: (opts)           => open({ ...opts, variant: "confirm" }),
  };

  return (
    <DialogContext.Provider value={ctx}>
      {children}
      <DialogComponent state={state} onClose={close} onConfirm={handleConfirm} />
    </DialogContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error("useDialog deve ser usado dentro de <DialogProvider>");
  return ctx;
}