"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { etiquetaEstadoEntrega, type EstadoEntrega } from "@/lib/entregas";
import { etiquetaPedido } from "@/lib/pedido-display";
import {
  CLAVE_FOLIO_PORTAL,
  leerFolioPortal,
} from "@/lib/portal-pedido-activo";
import { RUTA_PORTAL_CLIENTE } from "@/lib/roles";

const FINALIZADOS: EstadoEntrega[] = ["entregado", "cancelado"];

type Resumen = {
  folio: string;
  estadoEntrega: string;
  total: number;
};

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

type Props = {
  variante?: "home" | "compacta" | "oculta";
  folioReciente?: string | null;
};

export function PortalPedidoActivoHome({
  variante = "home",
  folioReciente = null,
}: Props) {
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [cargando, setCargando] = useState(true);

  const cargarFolio = useCallback((folio: string) => {
    if (!folio.trim()) return;
    setCargando(true);
    void fetch(
      `/api/pedidos/seguimiento?folio=${encodeURIComponent(folio.trim())}`,
    )
      .then((r) => r.json())
      .then((j) => {
        if (j.error || !j.seguimiento) {
          setResumen(null);
          return;
        }
        const s = j.seguimiento;
        setResumen({
          folio: s.folio,
          estadoEntrega: s.estadoEntrega,
          total: Number(s.total),
        });
        try {
          sessionStorage.setItem(CLAVE_FOLIO_PORTAL, s.folio);
        } catch {
          /* ignore */
        }
      })
      .catch(() => setResumen(null))
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    const sync = () => {
      const f = folioReciente || leerFolioPortal();
      if (f) cargarFolio(f);
      else {
        setResumen(null);
        setCargando(false);
      }
    };
    sync();
    const onFolio = () => sync();
    window.addEventListener("portal-folio-actualizado", onFolio);
    const id = setInterval(sync, 5000);
    return () => {
      window.removeEventListener("portal-folio-actualizado", onFolio);
      clearInterval(id);
    };
  }, [cargarFolio, folioReciente]);

  if (variante === "oculta") return null;
  if (cargando && !resumen) {
    return (
      <div
        className={`animate-pulse rounded-2xl bg-line/40 ${
          variante === "compacta" ? "h-11" : "h-20"
        }`}
      />
    );
  }
  if (!resumen) return null;

  const estado = resumen.estadoEntrega as EstadoEntrega;
  const href = `${RUTA_PORTAL_CLIENTE}/seguimiento/${encodeURIComponent(resumen.folio)}`;
  const etiquetaEstado = etiquetaEstadoEntrega(estado);
  const entregado = estado === "entregado";
  const cancelado = estado === "cancelado";
  const enCurso = !FINALIZADOS.includes(estado);

  if (variante === "compacta") {
    return (
      <Link
        href={href}
        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left shadow-sm ${
          entregado
            ? "border-olive/40 bg-olive-soft"
            : cancelado
              ? "border-danger/30 bg-danger-soft/50"
              : "border-olive/25 bg-olive-soft/90"
        }`}
      >
        {enCurso ? (
          <span
            className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-olive"
            aria-hidden
          />
        ) : (
          <span className="shrink-0 text-sm" aria-hidden>
            {entregado ? "✓" : "×"}
          </span>
        )}
        <span className="min-w-0 flex-1 text-xs font-semibold leading-tight">
          {etiquetaPedido(resumen.folio)} · {etiquetaEstado}
        </span>
        <span className="shrink-0 text-[11px] font-bold text-foreground">
          Ver ›
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-sm ${
        entregado
          ? "border-olive/40 bg-olive-soft ring-1 ring-olive/25"
          : cancelado
            ? "border-danger/30 bg-danger-soft/40"
            : "border-olive/35 bg-olive-soft ring-1 ring-olive/20"
      }`}
    >
      <div className="min-w-0 text-left">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-olive">
          {enCurso ? (
            <span className="h-2 w-2 animate-pulse rounded-full bg-olive" />
          ) : null}
          {entregado
            ? "Pedido entregado"
            : cancelado
              ? "Pedido cancelado"
              : "Pedido en progreso"}
        </p>
        <p className="truncate text-base font-bold">
          {etiquetaPedido(resumen.folio)}
        </p>
        <p className="text-xs text-muted">
          {etiquetaEstado} · {dinero(resumen.total)}
        </p>
      </div>
      <span className="shrink-0 rounded-full bg-foreground px-3 py-2 text-xs font-semibold text-card">
        {entregado ? "Detalle" : "Seguir"}
      </span>
    </Link>
  );
}