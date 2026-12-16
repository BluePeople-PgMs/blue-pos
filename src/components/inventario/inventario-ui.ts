import type { TipoMovimientoInventario } from "@/lib/inventario";

export function normalizar(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function textoCantidad(valor: number) {
  return new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: 3,
  }).format(valor);
}

export function etiquetaTipo(tipo: string) {
  if (tipo === "insumo") return "Insumo";
  if (tipo === "directo") return "Empacado";
  if (tipo === "preparado") return "Comida preparada";
  if (tipo === "combo") return "Combo";
  return "Producto";
}

export function etiquetaMovimiento(tipo: TipoMovimientoInventario) {
  if (tipo === "entrada") {
    return { texto: "Entrada", signo: "+" as const, icono: "↑" as const };
  }
  if (tipo === "salida_venta") {
    return { texto: "Salida venta", signo: "−" as const, icono: "↓" as const };
  }
  if (tipo === "salida_ajuste") {
    return { texto: "Salida ajuste", signo: "−" as const, icono: "↓" as const };
  }
  if (tipo === "salida_pedido") {
    return { texto: "Salida pedido", signo: "−" as const, icono: "↓" as const };
  }
  return { texto: "Cancelación", signo: "+" as const, icono: "↺" as const };
}