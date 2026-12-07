"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEMO_ENTREGA_MS,
  DEMO_ENTREGA_TICK_MS,
} from "@/lib/pedido-domicilio-constants";
import {
  actualizarEstadoEntrega,
  actualizarProgresoRuta,
  listarEntregas,
  type EntregaLista,
} from "@/lib/entregas";
import { etiquetaPedido } from "@/lib/pedido-display";

const MapaEntregas = dynamic(
  () =>
    import("@/components/domicilio/MapaEntregas").then((m) => m.MapaEntregas),
  {
    ssr: false,
    loading: () => (
      <div className="h-[280px] animate-pulse rounded-xl bg-line/30" />
    ),
  },
);

const PASO_PROGRESO =
  DEMO_ENTREGA_TICK_MS / Math.max(DEMO_ENTREGA_MS, DEMO_ENTREGA_TICK_MS);

export function RepartoVista() {
  const [entregas, setEntregas] = useState<EntregaLista[]>([]);
  const [activa, setActiva] = useState<EntregaLista | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const recargar = useCallback(async () => {
    const { entregas: lista } = await listarEntregas(true);
    const visibles = lista.filter(
      (e) => e.estadoEntrega === "listo" || e.estadoEntrega === "en_ruta",
    );
    setEntregas(visibles);
    setActiva((prev) => {
      if (!prev) return prev;
      return visibles.find((e) => e.id === prev.id) ?? null;
    });
  }, []);

  useEffect(() => {
    const primero = window.setTimeout(() => void recargar(), 0);
    const id = window.setInterval(() => void recargar(), 6000);
    return () => {
      window.clearTimeout(primero);
      window.clearInterval(id);
    };
  }, [recargar]);

  const entregar = useCallback(
    async (e: EntregaLista) => {
      await actualizarEstadoEntrega(e.id, "entregado", { progresoRuta: 1 });
      setActiva((a) => (a?.id === e.id ? null : a));
      void recargar();
    },
    [recargar],
  );

  useEffect(() => {
    if (!activa || activa.estadoEntrega !== "en_ruta") {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setActiva((a) => {
        if (!a || a.estadoEntrega !== "en_ruta") return a;
        const siguiente = Math.min(1, (a.progresoRuta ?? 0) + PASO_PROGRESO);
        void actualizarProgresoRuta(a.id, siguiente);
        if (siguiente >= 1) {
          void entregar({ ...a, progresoRuta: 1 });
          return null;
        }
        return { ...a, progresoRuta: siguiente };
      });
    }, DEMO_ENTREGA_TICK_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activa, entregar]);

  const tomar = async (e: EntregaLista) => {
    await actualizarEstadoEntrega(e.id, "en_ruta", { progresoRuta: 0 });
    const siguiente = { ...e, estadoEntrega: "en_ruta" as const, progresoRuta: 0 };
    setActiva(siguiente);
    void recargar();
  };

  const enfocar = (e: EntregaLista) => {
    setActiva(e);
  };

  const listas = entregas.filter((e) => e.estadoEntrega === "listo");
  const enRuta = entregas.filter((e) => e.estadoEntrega === "en_ruta");

  const mapaEntregas = activa
    ? [
        {
          id: activa.id,
          folio: activa.folio,
          destino: { lat: activa.lat, lng: activa.lng },
          estadoEntrega: activa.estadoEntrega,
          progresoRuta: activa.progresoRuta,
        },
      ]
    : enRuta.map((e) => ({
        id: e.id,
        folio: e.folio,
        destino: { lat: e.lat, lng: e.lng },
        estadoEntrega: e.estadoEntrega,
        progresoRuta: e.progresoRuta,
      }));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <header>
        <h1 className="font-serif text-xl font-semibold">Reparto</h1>
        <p className="mt-1 text-sm text-muted">
          Los pedidos en camino se pueden marcar entregados aquí. El demo avanza
          solo ~{Math.round(DEMO_ENTREGA_MS / 60_000)} min si eliges uno en el
          mapa.
        </p>
      </header>

      <MapaEntregas entregas={mapaEntregas} altoPx={300} />

      {enRuta.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-bold">En camino</h2>
          <ul className="space-y-2">
            {enRuta.map((e) => (
              <li
                key={e.id}
                className={`rounded-xl border px-3 py-3 text-sm ${
                  activa?.id === e.id
                    ? "border-olive bg-olive-soft/60"
                    : "border-line bg-card"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-bold">
                      {etiquetaPedido(e.folio)}
                    </p>
                    <p className="text-xs text-muted">{e.clienteNombre}</p>
                    <p className="mt-1 line-clamp-2 text-xs">{e.direccion}</p>
                    <p className="mt-1 text-[11px] font-semibold text-olive">
                      Ruta {Math.round((e.progresoRuta ?? 0) * 100)}%
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <button
                      type="button"
                      className="rounded-full bg-foreground px-3 py-1.5 text-xs font-semibold text-card"
                      onClick={() => void entregar(e)}
                    >
                      Marcar entregado
                    </button>
                    {activa?.id !== e.id ? (
                      <button
                        type="button"
                        className="rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold"
                        onClick={() => enfocar(e)}
                      >
                        Ver en mapa
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {listas.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-sm font-bold">Listos para salir</h2>
          <ul className="space-y-2">
            {listas.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-mono font-bold">
                    {etiquetaPedido(e.folio)}
                  </span>
                  · {e.clienteNombre}
                </span>
                <button
                  type="button"
                  className="shrink-0 rounded-full bg-olive px-3 py-1 text-xs font-semibold text-white"
                  onClick={() => void tomar(e)}
                >
                  Tomar y salir
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {listas.length === 0 && enRuta.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No hay entregas pendientes. Avanza pedidos en{" "}
          <strong>Domicilio</strong> hasta &quot;Listo&quot;.
        </p>
      ) : null}
    </div>
  );
}