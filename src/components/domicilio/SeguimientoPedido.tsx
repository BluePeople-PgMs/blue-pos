"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useEffect, useState } from "react";
import { etiquetaEstadoEntrega, type EstadoEntrega } from "@/lib/entregas";
import { distanciaKm, leerConfigTienda } from "@/lib/geo";
import { estimarTiempoEntrega } from "@/lib/eta-entrega";
import { etiquetaPedido } from "@/lib/pedido-display";
import { RUTA_PORTAL_CLIENTE } from "@/lib/roles";

const MapaEntregas = dynamic(
  () =>
    import("@/components/domicilio/MapaEntregas").then((m) => m.MapaEntregas),
  {
    ssr: false,
    loading: () => (
      <div className="h-44 w-full animate-pulse rounded-2xl bg-line/30" />
    ),
  },
);

type Seguimiento = {
  folio: string;
  total: number;
  estadoEntrega: string;
  lat: number;
  lng: number;
  progresoRuta: number;
  direccion: string;
  distanciaKm: number | null;
};

const PASOS: EstadoEntrega[] = [
  "recibido",
  "preparando",
  "listo",
  "en_ruta",
  "entregado",
];

function indicePaso(estado: EstadoEntrega): number {
  const i = PASOS.indexOf(estado);
  return i >= 0 ? i : 0;
}

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

export function SeguimientoPedido({ folio }: { folio: string }) {
  const [datos, setDatos] = useState<Seguimiento | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cargar = () => {
      void fetch(`/api/pedidos/seguimiento?folio=${encodeURIComponent(folio)}`)
        .then((r) => r.json())
        .then((j) => {
          if (j.error) {
            setError(j.error);
            setDatos(null);
            return;
          }
          setDatos(j.seguimiento);
          setError(null);
        })
        .catch(() => setError("No se pudo cargar el seguimiento."));
    };
    cargar();
    const id = setInterval(cargar, 5000);
    return () => clearInterval(id);
  }, [folio]);

  const estimado = useMemo(() => {
    if (!datos) return null;
    const config = leerConfigTienda();
    const km =
      datos.distanciaKm ??
      (config
        ? distanciaKm(config.tienda, { lat: datos.lat, lng: datos.lng })
        : 5);
    return estimarTiempoEntrega(
      datos.estadoEntrega as EstadoEntrega,
      km,
      datos.progresoRuta,
    );
  }, [datos]);

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <p className="text-sm text-danger">{error}</p>
        <Link
          href={RUTA_PORTAL_CLIENTE}
          className="mt-4 text-sm font-semibold text-olive underline"
        >
          Volver al menú
        </Link>
      </div>
    );
  }

  if (!datos) {
    return (
      <p className="px-5 py-10 text-center text-sm text-muted">Cargando…</p>
    );
  }

  const estado = datos.estadoEntrega as EstadoEntrega;
  const pasoActual = indicePaso(estado);
  const esRecoger = datos.direccion.toLowerCase().includes("recoger");

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-3">
      <header className="text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-olive">
          En progreso
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold">
          {etiquetaPedido(datos.folio)}
        </h1>
        <p className="mt-1 text-sm text-muted">{dinero(datos.total)}</p>
      </header>

      {estimado ? (
        <div
          className="mt-4 rounded-2xl bg-olive-soft/80 px-4 py-3 text-center"
          role="status"
        >
          <p className="font-semibold text-olive">{estimado.titulo}</p>
          <p className="mt-0.5 text-xs text-muted">{estimado.detalle}</p>
        </div>
      ) : null}

      <ol className="mt-5 space-y-0" aria-label="Estado del pedido">
        {PASOS.filter((p) => (esRecoger ? p !== "en_ruta" : true)).map(
          (paso, idx, arr) => {
            const hecho = pasoActual > idx;
            const activo = pasoActual === idx;
            const etiqueta =
              esRecoger && paso === "listo"
                ? "Listo para recoger"
                : paso === "en_ruta"
                  ? "Reparto en camino"
                  : etiquetaEstadoEntrega(paso);
            return (
              <li key={paso} className="relative flex gap-3 pb-5 last:pb-0">
                {idx < arr.length - 1 ? (
                  <span
                    className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${
                      hecho ? "bg-olive" : "bg-line"
                    }`}
                    aria-hidden
                  />
                ) : null}
                <span
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    hecho
                      ? "bg-olive text-white"
                      : activo
                        ? "bg-foreground text-card ring-4 ring-olive/25"
                        : "bg-line text-muted"
                  }`}
                >
                  {hecho ? "✓" : idx + 1}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p
                    className={`text-sm font-semibold ${
                      activo ? "text-foreground" : "text-muted"
                    }`}
                  >
                    {etiqueta}
                  </p>
                  {activo ? (
                    <p className="mt-0.5 text-xs text-olive">Paso actual</p>
                  ) : null}
                </div>
              </li>
            );
          },
        )}
      </ol>

      {!esRecoger ? (
        <div className="mt-2 w-full min-h-[200px] overflow-hidden rounded-2xl border border-line/80">
          <MapaEntregas
            entregas={[
              {
                id: datos.folio,
                folio: datos.folio,
                destino: { lat: datos.lat, lng: datos.lng },
                estadoEntrega: datos.estadoEntrega,
                progresoRuta: datos.progresoRuta,
              },
            ]}
            altoPx={220}
            className="w-full"
            soloLectura
          />
        </div>
      ) : (
        <p className="mt-2 rounded-2xl bg-card px-4 py-3 text-sm text-muted ring-1 ring-line">
          {datos.direccion}
        </p>
      )}

      <Link
        href={RUTA_PORTAL_CLIENTE}
        className="mt-5 block text-center text-sm font-semibold text-olive"
      >
        Hacer otro pedido
      </Link>
    </section>
  );
}