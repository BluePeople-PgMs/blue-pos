import type { EstadoPedido } from "@/lib/domicilio-estados";
import type { FaltanteInventario } from "@/lib/inventario-pedido";

export const CLAVE_PEDIDOS_DOM = "bluepos_pedidos_domicilio_v1";
export const EVENTO_PEDIDOS_DOM = "bluepos-pedidos-domicilio";

export type LineaAlmacenada = {
  id: string;
  productoId: string;
  productoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
};

export type HistorialAlmacenado = {
  estado: EstadoPedido;
  cuando: string;
  usuarioId: string | null;
  usuarioNombre: string | null;
  /** Motivo de cancelación cuando estado es cancelado. */
  motivo?: string | null;
  /** Estado del pedido antes de cancelar. */
  estadoDesde?: EstadoPedido | null;
};

export type OrigenPedido = "cliente" | "staff";

export type PedidoAlmacenado = {
  id: string;
  folio: string;
  cliente: string;
  telefono: string | null;
  domicilio: string;
  notas: string | null;
  estado: EstadoPedido;
  subtotalProductos: number;
  iva: number;
  comisionEntrega: number;
  total: number;
  origen?: OrigenPedido;
  repartidor: string | null;
  /** PIN de 4 dígitos que el cliente muestra al repartidor (se genera al pasar a en_camino). */
  codigoEntrega?: string | null;
  creadoEn: string;
  /** Venta cobrada en Supabase al confirmar entrega. */
  ventaId?: string | null;
  /** Checkout Session de Stripe cuando el cliente pagó con tarjeta en /pedir. */
  stripeSessionId?: string | null;
  pagadoConStripe?: boolean;
  esPrueba?: boolean;
  inventarioSuficiente?: boolean;
  faltantesInventario?: FaltanteInventario[];
  lineas: LineaAlmacenada[];
  historial: HistorialAlmacenado[];
};

function puedeUsarStorage() {
  return typeof window !== "undefined";
}

export function leerPedidosAlmacenados(): PedidoAlmacenado[] {
  if (!puedeUsarStorage()) return [];
  try {
    const raw = localStorage.getItem(CLAVE_PEDIDOS_DOM);
    if (!raw) return [];
    const data = JSON.parse(raw) as PedidoAlmacenado[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function guardarPedidosAlmacenados(pedidos: PedidoAlmacenado[]) {
  if (!puedeUsarStorage()) return;
  localStorage.setItem(CLAVE_PEDIDOS_DOM, JSON.stringify(pedidos));
  window.dispatchEvent(new Event(EVENTO_PEDIDOS_DOM));
}

export function nuevoIdPedido() {
  return crypto.randomUUID();
}

const FOLIO_RE = /^(\d{2})-DOM-(\d{5})$/;

export function siguienteFolioDomicilio(pedidos: PedidoAlmacenado[]) {
  const yy = String(new Date().getFullYear()).slice(-2);
  let max = 0;
  for (const p of pedidos) {
    const m = p.folio.match(FOLIO_RE);
    if (!m || m[1] !== yy) continue;
    const n = Number(m[2]);
    if (n > max) max = n;
  }
  const sig = String(max + 1).padStart(5, "0");
  return `${yy}-DOM-${sig}`;
}

/** @deprecated Usa siguienteFolioDomicilio */
export function nuevoFolioPedido() {
  return siguienteFolioDomicilio(leerPedidosAlmacenados());
}

export function generarCodigoEntrega4() {
  const valores = new Uint32Array(1);
  crypto.getRandomValues(valores);
  const n = (valores[0]! % 10000) as number;
  return String(n).padStart(4, "0");
}

export function codigosEntregaCoinciden(
  esperado: string | null | undefined,
  ingresado: string,
) {
  const a = (esperado ?? "").replace(/\D/g, "").padStart(4, "0").slice(-4);
  const b = ingresado.replace(/\D/g, "").padStart(4, "0").slice(-4);
  if (a.length !== 4 || b.length !== 4) return false;
  return a === b;
}