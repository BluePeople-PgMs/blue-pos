import type { DatosPedidoDomicilio } from "@/lib/pedido-domicilio-servidor";

export function parsearCuerpoPedido(
  cuerpo: Partial<DatosPedidoDomicilio> & { lineas?: unknown },
): DatosPedidoDomicilio {
  const lineas = Array.isArray(cuerpo.lineas) ? cuerpo.lineas : [];
  return {
    clienteNombre: String(cuerpo.clienteNombre ?? "").slice(0, 120),
    clienteTelefono: String(cuerpo.clienteTelefono ?? "").slice(0, 40),
    direccion: String(cuerpo.direccion ?? "").slice(0, 280),
    notas: cuerpo.notas ? String(cuerpo.notas).slice(0, 400) : undefined,
    lat: Number(cuerpo.lat),
    lng: Number(cuerpo.lng),
    lineas: lineas.map((l) => ({
      productoId: String((l as { productoId?: string }).productoId ?? ""),
      cantidad: Number((l as { cantidad?: number }).cantidad),
    })),
    canal: cuerpo.canal === "telefono" ? "telefono" : "domicilio",
    pagoDomicilio:
      cuerpo.pagoDomicilio === "anticipado" ? "anticipado" : "contra_entrega",
    modalidadEntrega:
      cuerpo.modalidadEntrega === "recoger" ? "recoger" : "domicilio",
  };
}