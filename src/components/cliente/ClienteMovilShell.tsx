"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const ALTO_TAB = "3.75rem";

export const ALTURA_TAB_CLIENTE = ALTO_TAB;

export function ClienteMovilShell({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const enPedir = ruta.startsWith("/pedir");
  const enSeguimiento = ruta.startsWith("/seguimiento");

  return (
    <div className="relative mx-auto min-h-[100dvh] w-full max-w-[430px] bg-background shadow-[0_0_0_1px_var(--color-line)] sm:my-0 sm:min-h-[100dvh]">
      <div
        className="flex flex-1 flex-col"
        style={{
          paddingBottom: `calc(${ALTO_TAB} + env(safe-area-inset-bottom, 0px))`,
        }}
      >
        {children}
      </div>
      <nav
        className="fixed bottom-0 left-1/2 z-50 w-full max-w-[430px] -translate-x-1/2 border-t border-line bg-card/95 backdrop-blur-md"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        aria-label="Navegación del pedido"
      >
        <ul className="grid h-[3.75rem] grid-cols-2 gap-1 px-2">
          <li>
            <Link
              href="/pedir"
              className={`flex h-full min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${
                enPedir
                  ? "bg-accent-soft text-accent"
                  : "text-muted active:bg-line/30"
              }`}
            >
              <span className="text-lg leading-none" aria-hidden>
                🍝
              </span>
              Pedir
            </Link>
          </li>
          <li>
            <Link
              href="/seguimiento"
              className={`flex h-full min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${
                enSeguimiento
                  ? "bg-accent-soft text-accent"
                  : "text-muted active:bg-line/30"
              }`}
            >
              <span className="text-lg leading-none" aria-hidden>
                📍
              </span>
              Seguimiento
            </Link>
          </li>
        </ul>
      </nav>
    </div>
  );
}