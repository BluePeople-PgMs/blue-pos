/** Folio interno D-019 → “Pedido 019”. */
export function etiquetaPedido(folio: string | null | undefined): string {
  if (!folio) return "Pedido";
  if (folio.startsWith("D-")) {
    return `Pedido ${folio.slice(2)}`;
  }
  return folio;
}

export function etiquetaPagoDomicilio(
  pago: string | null | undefined,
): string {
  if (pago === "anticipado") return "Pagado en línea";
  if (pago === "contra_entrega") return "Paga al recibir";
  return "Pago pendiente";
}