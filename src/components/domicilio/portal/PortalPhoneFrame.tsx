"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { LogoPizza } from "@/components/LogoPizza";
import { usePortalAuth } from "@/components/domicilio/portal/PortalAuthProvider";

type Props = {
  children: ReactNode;
  /** Barra superior opcional (título de pantalla). */
  titulo?: string;
  mostrarHero?: boolean;
};

export function PortalPhoneFrame({
  children,
  titulo,
  mostrarHero = true,
}: Props) {
  const { estado, user } = usePortalAuth();

  return (
    <div className="flex min-h-dvh w-full items-center justify-center p-3 sm:p-6">
      <div
        className="portal-app-screen relative flex w-full max-w-[404px] flex-col overflow-hidden rounded-[2.35rem] border border-black/12 bg-[#f2f2ef] shadow-[0_24px_80px_rgba(0,0,0,0.35)] ring-1 ring-white/20"
        style={{ minHeight: "min(860px, 100dvh)" }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-11 items-end justify-center pb-1"
          aria-hidden
        >
          <div className="h-7 w-[34%] rounded-full bg-black/85" />
        </div>

        <header className="relative z-10 shrink-0 border-b border-line/80 bg-card/95 px-4 pb-3 pt-12 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <Link href="/orden" className="flex min-w-0 items-center gap-2.5">
              <LogoPizza className="h-10 w-10 shrink-0 drop-shadow-sm" />
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-semibold leading-tight text-foreground">
                  Trattoria Blue
                </p>
                <p className="truncate text-[11px] font-medium text-olive">
                  Orden en línea
                </p>
              </div>
            </Link>
            <Link
              href="/orden/cuenta"
              className="relative flex h-11 min-w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-olive/40 bg-olive-soft px-2 shadow-sm"
              title="Mi cuenta"
            >
              {estado === "sesion" && user ? (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-olive text-xs font-bold text-white">
                  {(user.email?.[0] ?? "?").toUpperCase()}
                </span>
              ) : (
                <LogoPizza className="h-8 w-8" />
              )}
            </Link>
          </div>
          {titulo ? (
            <p className="mt-3 text-center text-sm font-semibold text-muted">
              {titulo}
            </p>
          ) : null}
        </header>

        {mostrarHero ? (
          <p className="shrink-0 bg-gradient-to-r from-olive-soft/80 to-accent-soft/50 px-5 py-3 text-center text-[13px] leading-snug text-foreground">
            <span className="font-semibold text-olive">¡Hola!</span> Explora el
            menú, arma tu pedido y sigue cada paso como en una app.
          </p>
        ) : null}

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}