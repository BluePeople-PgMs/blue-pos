"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useRol } from "@/components/contexto/RolContext";
import { InicioAcciones } from "@/components/inicio/InicioAcciones";
import { InicioModulosTecnicos } from "@/components/inicio/InicioModulosTecnicos";

export function InicioPortada({ conexion }: { conexion: ReactNode }) {
  const { estado } = useRol();
  const conSesion = estado === "listo";

  return (
    <>
      <section className="rounded-2xl border border-accent/25 bg-[linear-gradient(135deg,var(--accent-soft)_0%,var(--card)_55%)] px-6 py-8 sm:px-8">
        <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">
          Sin cuenta · Sin contraseña
        </p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Pide a domicilio
        </h2>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-muted">
          Arma tu pedido con el menú del restaurante. Al confirmarlo, cocina lo
          recibe en el tablero de domicilio del punto de venta.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/pedir"
            className="rounded-full bg-accent px-6 py-3 text-base font-semibold text-white shadow-sm hover:opacity-95"
          >
            Pedir en línea →
          </Link>
          {!conSesion ? (
            <Link
              href="/login"
              className="rounded-full bg-card px-5 py-3 text-base font-semibold ring-1 ring-line"
            >
              Soy del restaurante
            </Link>
          ) : null}
        </div>
      </section>

      {conSesion ? (
        <>
          {conexion}
          <InicioAcciones />
          <InicioModulosTecnicos />
        </>
      ) : (
        <p className="text-center text-sm text-muted">
          ¿Trabajas en caja?{" "}
          <Link href="/login" className="font-semibold text-accent">
            Inicia sesión
          </Link>{" "}
          para cobrar, inventario y el tablero de pedidos.
        </p>
      )}
    </>
  );
}