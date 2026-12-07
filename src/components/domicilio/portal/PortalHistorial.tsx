"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { PedidoHistorialPortal } from "@/lib/portal-historial-servidor";
import { usePortalAuth } from "@/components/domicilio/portal/PortalAuthProvider";
import { etiquetaPedido } from "@/lib/pedido-display";
import { RUTA_PORTAL_CLIENTE } from "@/lib/roles";

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

function fechaCorta(iso: string) {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function PortalHistorial() {
  const { estado, accessToken, user } = usePortalAuth();
  const [pedidos, setPedidos] = useState<PedidoHistorialPortal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    if (!accessToken) return;
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/historial", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(String(json.error ?? "No se pudo cargar el historial."));
        setPedidos([]);
        return;
      }
      setPedidos(json.pedidos ?? []);
    } catch {
      setError("Error de red.");
    } finally {
      setCargando(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (estado === "sesion" && accessToken) void cargar();
  }, [estado, accessToken, cargar]);

  if (estado === "cargando") {
    return <p className="text-sm text-muted">Comprobando sesión…</p>;
  }

  if (!user) {
    return (
      <p className="text-sm text-muted">
        Inicia sesión arriba para ver pedidos y pagos anteriores.
      </p>
    );
  }

  if (cargando) {
    return <p className="text-sm text-muted">Cargando historial…</p>;
  }

  if (error) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-warn">{error}</p>
        <button
          type="button"
          onClick={() => void cargar()}
          className="text-sm font-semibold text-olive"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!pedidos.length) {
    return (
      <div className="flex flex-col gap-3 text-sm text-muted">
        <p>Aún no tienes pedidos vinculados a esta cuenta.</p>
        <Link
          href={RUTA_PORTAL_CLIENTE}
          className="font-semibold text-olive underline"
        >
          Hacer un pedido
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {pedidos.map((p) => (
        <li
          key={p.folio}
          className="rounded-2xl border border-line/90 bg-card/90 p-4 text-sm shadow-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-foreground">
                {etiquetaPedido(p.folio)}
              </p>
              <p className="text-xs text-muted">{fechaCorta(p.creadoEn)}</p>
            </div>
            <p className="font-semibold text-olive">{dinero(p.total)}</p>
          </div>
          <p className="mt-2 text-xs text-muted">
            Venta: <strong className="text-foreground">{p.estado}</strong>
            {p.entrega
              ? ` · Entrega: ${p.entrega.estadoEntrega}`
              : null}
            {p.pagoDomicilio ? ` · ${p.pagoDomicilio}` : null}
          </p>
          {p.lineas.length ? (
            <ul className="mt-2 space-y-0.5 text-xs text-muted">
              {p.lineas.map((l, i) => (
                <li key={`${p.folio}-${i}`}>
                  {l.cantidad}× {l.productoNombre} ({dinero(l.precioUnitario)})
                </li>
              ))}
            </ul>
          ) : null}
          {p.pagos.length ? (
            <div className="mt-2 border-t border-line/70 pt-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                Pagos
              </p>
              <ul className="mt-1 space-y-0.5 text-xs">
                {p.pagos.map((pg, i) => (
                  <li key={`${p.folio}-pago-${i}`}>
                    {pg.metodo}: {dinero(pg.monto)}{" "}
                    <span className="text-muted">({fechaCorta(pg.creadoEn)})</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted">Sin pago registrado aún.</p>
          )}
          <Link
            href={`${RUTA_PORTAL_CLIENTE}/seguimiento/${encodeURIComponent(p.folio)}`}
            className="mt-3 inline-block text-xs font-semibold text-accent"
          >
            Ver seguimiento →
          </Link>
        </li>
      ))}
    </ul>
  );
}