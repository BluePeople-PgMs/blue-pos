export const ESTADOS_FLUJO = [
  "recibido",
  "en_preparacion",
  "listo_para_recoger",
  "en_camino",
  "entregado",
] as const;

export const ESTADOS_PEDIDO_FILTRO = [...ESTADOS_FLUJO, "cancelado"] as const;

/** @deprecated Usa ESTADOS_FLUJO o ESTADOS_PEDIDO_FILTRO */
export const ESTADOS_PEDIDO = ESTADOS_FLUJO;

export type EstadoFlujo = (typeof ESTADOS_FLUJO)[number];
export type EstadoPedido = EstadoFlujo | "cancelado";

export function esEstadoPedido(valor: string): valor is EstadoPedido {
  return (
    (ESTADOS_FLUJO as readonly string[]).includes(valor) || valor === "cancelado"
  );
}

export function esEstadoFlujo(valor: string): valor is EstadoFlujo {
  return (ESTADOS_FLUJO as readonly string[]).includes(valor);
}

export function pedidoSePuedeCancelar(estado: EstadoPedido) {
  return estado !== "entregado" && estado !== "cancelado";
}

export function etiquetaEstadoPedido(estado: EstadoPedido) {
  switch (estado) {
    case "recibido":
      return "Recibido";
    case "en_preparacion":
      return "En preparación";
    case "listo_para_recoger":
      return "Listo para recoger";
    case "en_camino":
      return "En camino";
    case "entregado":
      return "Entregado";
    case "cancelado":
      return "Cancelado";
  }
}

export function indiceEstado(estado: EstadoFlujo) {
  return ESTADOS_FLUJO.indexOf(estado);
}

export function estadoSiguiente(estado: EstadoPedido): EstadoFlujo | null {
  if (estado === "cancelado" || estado === "entregado") return null;
  const i = indiceEstado(estado);
  if (i < 0 || i >= ESTADOS_FLUJO.length - 1) return null;
  return ESTADOS_FLUJO[i + 1];
}

/** Solo permite avanzar un paso; nunca retroceder. */
export function transicionPermitida(
  desde: EstadoFlujo,
  hacia: EstadoFlujo,
): boolean {
  const esperado = estadoSiguiente(desde);
  return esperado !== null && esperado === hacia;
}

export function requiereRepartidorPara(estadoDestino: EstadoFlujo) {
  return estadoDestino === "en_camino";
}

/** Total de líneas como lo calcula el servidor (cantidad × precio unitario). */
export function calcularTotalLineas(
  lineas: { cantidad: number; precioUnitario: number }[],
) {
  return lineas.reduce(
    (acc, l) => acc + Math.round(l.cantidad * l.precioUnitario * 100) / 100,
    0,
  );
}