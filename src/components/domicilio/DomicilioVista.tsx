"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  actualizarEstadoEntrega,
  etiquetaEstadoEntrega,
  listarEntregas,
  type EntregaLista,
  type EstadoEntrega,
} from "@/lib/entregas";
import { etiquetaPedido, etiquetaPagoDomicilio } from "@/lib/pedido-display";
import { cancelarVentaAbierta } from "@/lib/ventas";

const COLUMNAS: EstadoEntrega[] = [
  "recibido",
  "preparando",
  "listo",
  "en_ruta",
  "entregado",
];

const ESTILO_COLUMNA: Record<
  EstadoEntrega,
  { franja: string; fondo: string; borde: string }
> = {
  recibido: {
    franja: "bg-olive",
    fondo: "bg-olive-soft/35",
    borde: "border-olive/20",
  },
  preparando: {
    franja: "bg-warn",
    fondo: "bg-warn-soft/50",
    borde: "border-warn/25",
  },
  listo: {
    franja: "bg-accent",
    fondo: "bg-accent-soft/55",
    borde: "border-accent/20",
  },
  en_ruta: {
    franja: "bg-olive/80",
    fondo: "bg-card/90",
    borde: "border-olive/15",
  },
  entregado: {
    franja: "bg-olive/50",
    fondo: "bg-olive-soft/25",
    borde: "border-line",
  },
  cancelado: {
    franja: "bg-danger/50",
    fondo: "bg-danger-soft/40",
    borde: "border-danger/20",
  },
};

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

function haceMinutos(iso: string): string {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "Recién";
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `Hace ${h} h` : `Hace ${Math.floor(h / 24)} d`;
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}

export function DomicilioVista() {
  const [entregas, setEntregas] = useState<EntregaLista[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    const { error: err, entregas: lista } = await listarEntregas(false);
    setError(err);
    setEntregas(lista.filter((e) => e.canal !== "mostrador"));
    setCargando(false);
  }, []);

  useEffect(() => {
    const primero = window.setTimeout(() => void recargar(), 0);
    const id = window.setInterval(() => void recargar(), 8000);
    return () => {
      window.clearTimeout(primero);
      window.clearInterval(id);
    };
  }, [recargar]);

  const porEstado = useMemo(() => {
    const map = new Map<EstadoEntrega, EntregaLista[]>();
    for (const col of COLUMNAS) map.set(col, []);
    for (const e of entregas) {
      if (e.estadoEntrega === "cancelado") continue;
      const lista = map.get(e.estadoEntrega) ?? [];
      lista.push(e);
      map.set(e.estadoEntrega, lista);
    }
    return map;
  }, [entregas]);

  const avanzar = async (e: EntregaLista, siguiente: EstadoEntrega) => {
    const { error: err } = await actualizarEstadoEntrega(e.id, siguiente);
    if (err) setError(err);
    else void recargar();
  };

  const cancelar = async (e: EntregaLista) => {
    const { error: errVenta } = await cancelarVentaAbierta(e.ventaId);
    if (errVenta) {
      setError(errVenta);
      return;
    }
    await actualizarEstadoEntrega(e.id, "cancelado");
    void recargar();
  };

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight">
            Domicilios
          </h1>
          <p className="mt-1 text-sm text-muted">
            Cocina y entregas · actualiza cada pocos segundos
          </p>
        </div>
        <Link
          href="/domicilio/mapa"
          className="rounded-full border border-olive/30 bg-olive-soft px-4 py-2 text-sm font-semibold text-olive transition hover:bg-olive-soft/80"
        >
          Ver mapa
        </Link>
      </div>

      {error ? (
        <p className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {cargando ? <p className="text-sm text-muted">Cargando…</p> : null}

      <div className="flex min-h-[min(72vh,640px)] gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-5 md:overflow-visible">
        {COLUMNAS.map((col) => {
          const cards = porEstado.get(col) ?? [];
          const estilo = ESTILO_COLUMNA[col];
          return (
            <section
              key={col}
              className={`flex min-w-[min(100%,17.5rem)] flex-1 flex-col overflow-hidden rounded-2xl border shadow-sm ${estilo.fondo} ${estilo.borde}`}
            >
              <header className="relative px-4 pb-3 pt-4">
                <div
                  className={`absolute inset-x-0 top-0 h-1 ${estilo.franja}`}
                  aria-hidden
                />
                <div className="flex items-center justify-between gap-2 pt-1">
                  <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-foreground/80">
                    {etiquetaEstadoEntrega(col)}
                  </h2>
                  <span className="rounded-full bg-background/80 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted shadow-sm">
                    {cards.length}
                  </span>
                </div>
              </header>

              <ul className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 pb-4">
                {cards.length === 0 ? (
                  <li className="rounded-xl border border-dashed border-line/80 bg-background/40 px-3 py-8 text-center text-xs text-muted">
                    Sin pedidos
                  </li>
                ) : (
                  cards.map((e) => (
                    <li
                      key={e.id}
                      className="rounded-2xl border border-line/70 bg-card p-3.5 shadow-sm transition hover:border-olive/25 hover:shadow-md"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-olive-soft text-sm font-bold text-olive"
                          aria-hidden
                        >
                          {iniciales(e.clienteNombre)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-serif text-lg font-semibold leading-tight">
                            {etiquetaPedido(e.folio)}
                          </p>
                          <p className="mt-0.5 text-sm font-medium text-foreground">
                            {e.clienteNombre}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-muted">
                          {haceMinutos(e.cuando)}
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">
                        {e.direccion}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold">
                          {dinero(e.total)}
                        </span>
                        <span className="rounded-full border border-line bg-background/60 px-2.5 py-0.5 text-[11px] font-medium text-muted">
                          {etiquetaPagoDomicilio(e.pagoDomicilio)}
                        </span>
                        {e.distanciaKm != null ? (
                          <span className="text-[11px] text-muted">
                            {e.distanciaKm.toFixed(1)} km
                          </span>
                        ) : null}
                      </div>

                      {col === "en_ruta" ? (
                        <div className="mt-3">
                          <div className="h-1.5 overflow-hidden rounded-full bg-line">
                            <div
                              className="h-full rounded-full bg-olive transition-all"
                              style={{
                                width: `${Math.round(e.progresoRuta * 100)}%`,
                              }}
                            />
                          </div>
                          <p className="mt-1 text-[10px] text-muted">
                            Ruta {Math.round(e.progresoRuta * 100)}%
                          </p>
                        </div>
                      ) : null}

                      <div className="mt-3 flex flex-col gap-2 border-t border-line/60 pt-3">
                        {col === "recibido" ? (
                          <button
                            type="button"
                            className="w-full rounded-full bg-olive py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
                            onClick={() => void avanzar(e, "preparando")}
                          >
                            Preparar
                          </button>
                        ) : null}
                        {col === "preparando" ? (
                          <button
                            type="button"
                            className="w-full rounded-full bg-accent py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
                            onClick={() => void avanzar(e, "listo")}
                          >
                            Marcar listo
                          </button>
                        ) : null}
                        {col === "listo" ? (
                          <p className="text-center text-[11px] text-muted">
                            Esperando reparto en{" "}
                            <Link
                              href="/reparto"
                              className="font-semibold text-olive underline"
                            >
                              Reparto
                            </Link>
                          </p>
                        ) : null}
                        {col !== "entregado" && col !== "listo" ? (
                          <Link
                            href="/ventas"
                            className="text-center text-xs font-semibold text-olive underline"
                          >
                            Cobrar en ventas
                          </Link>
                        ) : null}
                        {col === "recibido" || col === "preparando" ? (
                          <button
                            type="button"
                            className="text-xs text-danger underline"
                            onClick={() => void cancelar(e)}
                          >
                            Cancelar
                          </button>
                        ) : null}
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}