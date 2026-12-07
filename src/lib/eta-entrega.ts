import type { EstadoEntrega } from "@/lib/entregas";

/** Tiempo fijo en cocina para el estimado (presentación / demo). */
export const PREPARACION_MINUTOS = 20;

const VELOCIDAD_REPARTO_KM_H = 28;

export function minutosViaje(distanciaKm: number): number {
  if (!Number.isFinite(distanciaKm) || distanciaKm <= 0) return 8;
  return Math.max(3, Math.ceil((distanciaKm / VELOCIDAD_REPARTO_KM_H) * 60));
}

export type EstimadoEntrega = {
  minutos: number;
  titulo: string;
  detalle: string;
};

export function estimarTiempoEntrega(
  estado: EstadoEntrega,
  distanciaKm: number,
  progresoRuta: number,
): EstimadoEntrega {
  const viaje = minutosViaje(distanciaKm);
  const km = Number.isFinite(distanciaKm) ? distanciaKm : 0;

  if (estado === "entregado") {
    return {
      minutos: 0,
      titulo: "Entregado",
      detalle: "¡Buen provecho!",
    };
  }
  if (estado === "cancelado") {
    return {
      minutos: 0,
      titulo: "Cancelado",
      detalle: "Este pedido fue cancelado.",
    };
  }
  if (estado === "en_ruta") {
    const restante = Math.max(
      1,
      Math.ceil(viaje * (1 - Math.min(1, progresoRuta))),
    );
    return {
      minutos: restante,
      titulo: `Llega en ~${restante} min`,
      detalle: "Tu repartidor va en camino.",
    };
  }
  if (estado === "listo") {
    return {
      minutos: viaje,
      titulo: `Llega en ~${viaje} min`,
      detalle: "Ya salió de cocina; solo falta el trayecto.",
    };
  }
  if (estado === "preparando") {
    const total = PREPARACION_MINUTOS + viaje;
    return {
      minutos: total,
      titulo: `Llega en ~${total} min`,
      detalle: `En cocina (~${PREPARACION_MINUTOS} min) + ~${viaje} min de camino (${km.toFixed(1)} km).`,
    };
  }
  const total = PREPARACION_MINUTOS + viaje;
  return {
    minutos: total,
    titulo: `Llega en ~${total} min`,
    detalle: `Preparación ~${PREPARACION_MINUTOS} min y reparto ~${viaje} min (${km.toFixed(1)} km).`,
  };
}