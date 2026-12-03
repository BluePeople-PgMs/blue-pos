"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  consultarSeguimientoPedido,
  etiquetaEstadoPedido,
  type PedidoDetalle,
} from "@/lib/domicilio";
import {
  ESTADOS_FLUJO,
  indiceEstado,
  type EstadoFlujo,
} from "@/lib/domicilio-estados";
import { EVENTO_PEDIDOS_DOM } from "@/lib/domicilio-local";
import { telefonoValido } from "@/lib/domicilio-cliente-validacion";

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

export function SeguimientoClienteVista() {
  const searchParams = useSearchParams();
  const [folio, setFolio] = useState(searchParams.get("folio") ?? "");
  const [telefono, setTelefono] = useState(searchParams.get("tel") ?? "");
  const [pedido, setPedido] = useState<PedidoDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);

  const consultar = useCallback(async () => {
    if (!folio.trim()) {
      setError("Escribe el folio del pedido.");
      setPedido(null);
      return;
    }
    if (!telefono.trim()) {
      setError("El teléfono es obligatorio.");
      setPedido(null);
      return;
    }
    if (!telefonoValido(telefono)) {
      setError("Usa un teléfono de 10 dígitos (México).");
      setPedido(null);
      return;
    }

    setBuscando(true);
    const r = await consultarSeguimientoPedido(folio, telefono);
    setBuscando(false);
    if (r.error || !r.pedido) {
      setError(r.error ?? "Pedido no encontrado.");
      setPedido(null);
      return;
    }
    setError(null);
    setPedido(r.pedido);
  }, [folio, telefono]);

  useEffect(() => {
    if (searchParams.get("folio") && searchParams.get("tel")) {
      void consultar();
    }
  }, [searchParams, consultar]);

  useEffect(() => {
    if (!pedido) return;
    const id = window.setInterval(() => {
      void consultarSeguimientoPedido(folio, telefono).then((r) => {
        if (r.pedido) setPedido(r.pedido);
      });
    }, 5000);
    const onStorage = () => {
      void consultarSeguimientoPedido(folio, telefono).then((r) => {
        if (r.pedido) setPedido(r.pedido);
      });
    };
    window.addEventListener(EVENTO_PEDIDOS_DOM, onStorage);
    return () => {
      clearInterval(id);
      window.removeEventListener(EVENTO_PEDIDOS_DOM, onStorage);
    };
  }, [pedido, folio, telefono]);

  const pasoActual =
    pedido && pedido.estado !== "cancelado"
      ? indiceEstado(pedido.estado as EstadoFlujo)
      : -1;

  return (
    <div className="flex w-full flex-col gap-4 px-4 py-4">
      <header>
        <h1 className="font-display text-2xl font-semibold leading-tight">
          Seguimiento
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Folio y teléfono con los que pediste.
        </p>
      </header>

      <form
        className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void consultar();
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Folio</span>
          <input
            className="rounded-2xl border border-line bg-background px-4 py-3.5 font-mono text-base uppercase"
            value={folio}
            onChange={(e) => setFolio(e.target.value)}
            placeholder="26-DOM-00001"
            autoCapitalize="characters"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Teléfono</span>
          <input
            className="rounded-2xl border border-line bg-background px-4 py-3.5 text-base"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            inputMode="tel"
            autoComplete="tel"
          />
        </label>
        <button
          type="submit"
          disabled={buscando}
          className="min-h-12 w-full rounded-2xl bg-accent text-base font-semibold text-white disabled:opacity-50 active:opacity-90"
        >
          {buscando ? "Buscando…" : "Consultar pedido"}
        </button>
      </form>

      {error ? (
        <p
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {pedido ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <div className="rounded-2xl bg-line/15 px-4 py-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              Estado actual
            </p>
            <p className="mt-1 font-mono text-lg font-bold tracking-wide">
              {pedido.folio}
            </p>
            <p className="mt-2 text-xl font-semibold text-accent">
              {etiquetaEstadoPedido(pedido.estado)}
            </p>
            {pedido.estado === "cancelado" ? (
              <p className="mt-2 text-sm text-muted">
                Este pedido fue cancelado por el restaurante.
              </p>
            ) : (
              <p className="mt-2 text-xs text-muted">
                Se actualiza solo cada 5 s
              </p>
            )}
          </div>

          {pedido.estado === "en_camino" && pedido.repartidor ? (
            <div className="rounded-2xl border-2 border-accent/40 bg-accent-soft/40 px-4 py-4">
              <p className="text-base font-semibold">Va en camino</p>
              <p className="mt-2 text-sm">
                <span className="text-muted">Repartidor · </span>
                <span className="font-medium">{pedido.repartidor}</span>
              </p>
              {pedido.codigoEntrega ? (
                <div className="mt-4 rounded-xl bg-card px-3 py-4 text-center ring-1 ring-line">
                  <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-muted">
                    Código de entrega
                  </p>
                  <p className="mt-2 font-mono text-4xl font-bold tracking-[0.25em] text-accent">
                    {pedido.codigoEntrega}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    Díselo al repartidor al recibir. No lo compartas antes.
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          {pedido.estado !== "cancelado" ? (
            <ol className="relative space-y-0 pl-1">
              {ESTADOS_FLUJO.map((estado, i) => {
                const hecho = i <= pasoActual;
                const actual = i === pasoActual;
                const ultimo = i === ESTADOS_FLUJO.length - 1;
                return (
                  <li
                    key={estado}
                    className={`relative flex gap-3 pb-5 ${ultimo ? "pb-0" : ""}`}
                  >
                    {!ultimo ? (
                      <span
                        className={`absolute left-[1.15rem] top-10 bottom-0 w-0.5 ${
                          hecho ? "bg-olive/40" : "bg-line"
                        }`}
                        aria-hidden
                      />
                    ) : null}
                    <span
                      className={`relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        actual
                          ? "bg-accent text-white ring-4 ring-accent-soft"
                          : hecho
                            ? "bg-olive/25 text-olive"
                            : "bg-card text-muted ring-2 ring-line"
                      }`}
                      aria-hidden
                    >
                      {hecho ? "✓" : i + 1}
                    </span>
                    <PasoTimeline estado={estado} actual={actual} hecho={hecho} />
                  </li>
                );
              })}
            </ol>
          ) : null}

          <dl className="space-y-3 border-t border-line pt-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-muted">Total</dt>
              <dd className="text-right text-base font-semibold tabular-nums">
                {dinero(pedido.total)}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="shrink-0 text-muted">Domicilio</dt>
              <dd className="text-right leading-snug">{pedido.domicilio}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      <Link
        href="/pedir"
        className="flex min-h-11 items-center justify-center text-sm font-semibold text-accent active:opacity-80"
      >
        Hacer un nuevo pedido
      </Link>
    </div>
  );
}

function PasoTimeline({
  estado,
  actual,
  hecho,
}: {
  estado: EstadoFlujo;
  actual: boolean;
  hecho: boolean;
}) {
  return (
    <div className="min-w-0 pt-1.5">
      <p
        className={`text-base font-semibold leading-snug ${
          actual ? "text-accent" : hecho ? "text-foreground" : "text-muted"
        }`}
      >
        {etiquetaEstadoPedido(estado)}
      </p>
      {actual ? (
        <p className="mt-0.5 text-xs text-muted">En curso ahora</p>
      ) : hecho ? (
        <p className="mt-0.5 text-xs text-muted">Listo</p>
      ) : (
        <p className="mt-0.5 text-xs text-muted">Pendiente</p>
      )}
    </div>
  );
}