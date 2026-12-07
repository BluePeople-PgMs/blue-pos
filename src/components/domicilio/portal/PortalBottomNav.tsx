"use client";

import type { ReactNode } from "react";

export type PortalTab = "menu" | "pedido" | "pago";

const tabs: {
  id: PortalTab;
  label: string;
  icon: (active: boolean) => ReactNode;
}[] = [
  {
    id: "menu",
    label: "Menú",
    icon: (active) => (
      <svg
        viewBox="0 0 24 24"
        className={`h-6 w-6 ${active ? "text-olive" : "text-muted"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden
      >
        <path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "pedido",
    label: "Pedido",
    icon: (active) => (
      <svg
        viewBox="0 0 24 24"
        className={`h-6 w-6 ${active ? "text-olive" : "text-muted"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden
      >
        <path
          d="M6 6h15l-1.5 9h-12L6 6z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="9" cy="20" r="1.2" fill="currentColor" />
        <circle cx="18" cy="20" r="1.2" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: "pago",
    label: "Pagar",
    icon: (active) => (
      <svg
        viewBox="0 0 24 24"
        className={`h-6 w-6 ${active ? "text-olive" : "text-muted"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden
      >
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <path d="M3 10h18" />
      </svg>
    ),
  },
];

type Props = {
  activa: PortalTab;
  onCambiar: (tab: PortalTab) => void;
  conteoCarrito: number;
};

export function PortalBottomNav({ activa, onCambiar, conteoCarrito }: Props) {
  return (
    <nav
      className="portal-safe-bottom shrink-0 border-t border-line/90 bg-card/95 px-2 pt-2 backdrop-blur-md"
      aria-label="Navegación del pedido"
    >
      <ul className="flex items-stretch justify-around gap-1">
        {tabs.map((tab) => {
          const active = activa === tab.id;
          return (
            <li key={tab.id} className="flex-1">
              <button
                type="button"
                onClick={() => onCambiar(tab.id)}
                className={`relative flex w-full flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-[10px] font-semibold transition-colors ${
                  active
                    ? "bg-olive-soft/90 text-olive"
                    : "text-muted hover:bg-line/40"
                }`}
              >
                <span className="relative">
                  {tab.icon(active)}
                  {tab.id === "pedido" && conteoCarrito > 0 ? (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">
                      {conteoCarrito > 9 ? "9+" : conteoCarrito}
                    </span>
                  ) : null}
                </span>
                {tab.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}