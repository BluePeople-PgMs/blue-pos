export const ESTADOS_DELIVERY = [
  "PENDIENTE",
  "EMPACANDO",
  "LISTO_PARA_PICKUP",
  "EN_CAMINO",
  "ENTREGADO",
] as const;

export type EstadoDelivery = (typeof ESTADOS_DELIVERY)[number];

export const ETIQUETA_ESTADO: Record<EstadoDelivery, string> = {
  PENDIENTE: "Pendiente",
  EMPACANDO: "Empacando",
  LISTO_PARA_PICKUP: "Listo para pickup",
  EN_CAMINO: "En camino",
  ENTREGADO: "Entregado",
};

/** Fondo pastel del estatus. Empacando, listo, en camino y entregado. */
export function tonoEstadoDelivery(status: EstadoDelivery): string {
  switch (status) {
    case "EMPACANDO":
      return "delivery-tono--empacando";
    case "LISTO_PARA_PICKUP":
      return "delivery-tono--listo";
    case "EN_CAMINO":
      return "delivery-tono--camino";
    case "ENTREGADO":
      return "delivery-tono--entregado";
    default:
      return "delivery-tono--pendiente";
  }
}

/** Etiqueta de cierre en bandeja histórico (mesero/admin). */
export const ETIQUETA_HISTORICO_ENTREGADO = "Finalizado y Entregado";

export function etiquetaEstadoOps(
  status: EstadoDelivery,
  historico: boolean,
): string {
  if (historico && status === "ENTREGADO") {
    return ETIQUETA_HISTORICO_ENTREGADO;
  }
  return ETIQUETA_ESTADO[status];
}

export function textoCalificacion(valor: number | null | undefined): string {
  if (valor == null) return "No calificado";
  return `${valor}★`;
}

export const ORDEN_PROGRESO: EstadoDelivery[] = [
  "PENDIENTE",
  "EMPACANDO",
  "LISTO_PARA_PICKUP",
  "EN_CAMINO",
  "ENTREGADO",
];