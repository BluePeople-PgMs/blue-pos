"use client";

import { ORDEN_ESTADOS, type EstadoPedido } from "@/lib/cliente";

const ETIQUETA_CLIENTE: Record<EstadoPedido, string> = {
  recibido: "Pedido recibido",
  en_preparacion: "En preparación",
  listo: "Listo",
  en_camino: "En camino",
  entregado: "Entregado",
};

const ICONOS: Record<EstadoPedido, string> = {
  recibido: "✓",
  en_preparacion: "🍳",
  listo: "📦",
  en_camino: "🛵",
  entregado: "🏠",
};

export function StepperEstadoPedido({ estado }: { estado: EstadoPedido }) {
  const pasoActual = ORDEN_ESTADOS.indexOf(estado);

  return (
    <ol className="flex flex-col sm:flex-row sm:items-start" aria-label="Estado del pedido">
      {ORDEN_ESTADOS.map((paso, i) => {
        const completado = i < pasoActual;
        const actual = i === pasoActual;
        const pendiente = i > pasoActual;
        const ultimo = i === ORDEN_ESTADOS.length - 1;
        return (
          <li
            key={paso}
            aria-current={actual ? "step" : undefined}
            className="flex flex-1 gap-3 sm:flex-col sm:items-center sm:gap-2 sm:text-center"
          >
            <div className="flex flex-col items-center self-stretch sm:self-auto">
              <div
                className={`relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  actual
                    ? "bg-accent text-white ring-4 ring-accent-soft"
                    : completado
                      ? "bg-olive text-white"
                      : "bg-background text-muted ring-2 ring-line"
                }`}
                aria-hidden
              >
                {completado ? "✓" : ICONOS[paso]}
              </div>
              {ultimo ? null : (
                <span
                  className={`my-1 w-0.5 flex-1 sm:hidden ${
                    completado ? "bg-olive" : "bg-line"
                  }`}
                  aria-hidden
                />
              )}
            </div>
            <div className={`min-w-0 sm:px-1 ${ultimo ? "pb-0" : "pb-4 sm:pb-0"}`}>
              <p
                className={`text-sm font-semibold ${
                  actual ? "text-accent" : pendiente ? "text-muted" : "text-foreground"
                }`}
              >
                {ETIQUETA_CLIENTE[paso]}
              </p>
              {actual ? (
                <p className="mt-0.5 text-xs text-muted" role="status">
                  Estado actual
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
