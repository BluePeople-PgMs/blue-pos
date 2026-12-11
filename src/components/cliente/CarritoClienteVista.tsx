"use client";

import Link from "next/link";
import {
  nombreLineaCarrito,
  precioLineaCarrito,
  useCarritoCliente,
} from "@/components/cliente/CarritoClienteContext";
import { dinero } from "@/lib/cliente";

export function CarritoClienteVista() {
  const { lineas, total, actualizarCantidad, quitarLinea } = useCarritoCliente();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold">Tu carrito</h2>
        <p className="mt-1 text-sm text-muted">
          Ajusta cantidades; el total se actualiza al instante.
        </p>
      </div>

      {lineas.length === 0 ? (
        <section className="rounded-2xl border border-line bg-card px-5 py-8 text-center">
          <p className="text-sm text-muted">Tu carrito está vacío.</p>
          <Link
            href="/pedir"
            className="mt-4 inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
          >
            Volver al menú
          </Link>
        </section>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {lineas.map((linea) => {
              const pu = precioLineaCarrito(linea);
              return (
                <li
                  key={linea.key}
                  className="flex flex-col gap-3 rounded-2xl border border-line bg-card px-4 py-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">
                        {nombreLineaCarrito(linea)}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {dinero(pu)} c/u
                      </p>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums">
                      {dinero(pu * linea.cantidad)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Quitar uno"
                        onClick={() => actualizarCantidad(linea.key, linea.cantidad - 1)}
                        className="size-9 rounded-full bg-background text-lg font-semibold ring-1 ring-line"
                      >
                        −
                      </button>
                      <span className="min-w-8 text-center font-semibold tabular-nums">
                        {linea.cantidad}
                      </span>
                      <button
                        type="button"
                        aria-label="Agregar uno"
                        onClick={() => actualizarCantidad(linea.key, linea.cantidad + 1)}
                        className="size-9 rounded-full bg-background text-lg font-semibold ring-1 ring-line"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => quitarLinea(linea.key)}
                      className="text-sm font-semibold text-danger"
                    >
                      Quitar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="rounded-2xl border border-accent/20 bg-accent-soft px-5 py-4">
            <p className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-muted">Total</span>
              <span className="text-2xl font-bold tabular-nums text-accent">
                {dinero(total)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/pedir"
              className="rounded-full bg-background px-4 py-2.5 text-sm font-semibold ring-1 ring-line"
            >
              Seguir comprando
            </Link>
            <Link
              href="/pedir/envio"
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white"
            >
              Datos de envío →
            </Link>
          </div>
        </>
      )}
    </div>
  );
}