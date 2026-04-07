import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Atalhos de teclado globais:
 *  N          → Nova OS  (abre /os com ?new=1)
 *  /          → Foca o campo de busca mais próximo na página
 *  ESC        → Fecha modais / overlays abertos
 *  Alt+D      → Dashboard
 *  Alt+O      → Ordens de Serviço
 *  Alt+C      → Clientes
 *  Alt+V      → Veículos
 */
export function useKeyboardShortcuts() {
  const navigate = useNavigate();

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      const inInput = ["INPUT", "TEXTAREA", "SELECT"].includes(tag) ||
                      (e.target as HTMLElement).isContentEditable;

      // Atalhos que não devem disparar dentro de campos de texto
      if (!inInput) {
        // N → nova OS
        if (e.key === "n" && !e.ctrlKey && !e.metaKey && !e.altKey) {
          navigate("/os?new=1");
          return;
        }

        // / → foca o primeiro input de busca visível
        if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          const searchInput =
            document.querySelector<HTMLInputElement>('input[placeholder*="buscar" i]') ||
            document.querySelector<HTMLInputElement>('input[placeholder*="pesquisar" i]') ||
            document.querySelector<HTMLInputElement>('input[type="search"]') ||
            document.querySelector<HTMLInputElement>('input[placeholder*="search" i]');
          searchInput?.focus();
          return;
        }

        // ESC → fecha modais (dispara Escape em qualquer overlay aberto)
        if (e.key === "Escape") {
          const closeBtn = document.querySelector<HTMLButtonElement>(
            ".modal-overlay button[aria-label='Fechar'], .modal-overlay .btn-ghost"
          );
          closeBtn?.click();
          return;
        }
      }

      // Atalhos com Alt — funcionam mesmo em inputs
      if (e.altKey) {
        switch (e.key) {
          case "d": e.preventDefault(); navigate("/dashboard"); break;
          case "o": e.preventDefault(); navigate("/os");        break;
          case "c": e.preventDefault(); navigate("/clients");   break;
          case "v": e.preventDefault(); navigate("/vehicles");  break;
        }
      }
    }

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate]);
}
