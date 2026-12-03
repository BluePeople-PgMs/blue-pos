import type { PedidoAlmacenado } from "@/lib/domicilio-local";
import { getSupabaseBrowser } from "@/lib/supabase";
import {
  agregarLinea,
  cancelarVentaAbierta,
  cobrarVenta,
  crearVentaAbierta,
  type MetodoPago,
} from "@/lib/ventas";

function notasLineaDomicilio(pedido: PedidoAlmacenado) {
  const partes = [
    `Domicilio ${pedido.folio}`,
    pedido.cliente,
    pedido.domicilio,
    pedido.telefono ? `Tel. ${pedido.telefono}` : "",
    pedido.repartidor ? `Repartidor: ${pedido.repartidor}` : "",
    pedido.notas ?? "",
  ].filter(Boolean);
  return partes.join(" · ").slice(0, 500);
}

/**
 * Crea venta cobrada en Supabase al entregar: aparece en ventas/reportes y descuenta inventario.
 */
export async function registrarPedidoDomicilioComoVenta(
  pedido: PedidoAlmacenado,
  metodo: MetodoPago = "efectivo",
) {
  if (pedido.esPrueba) {
    return { error: null, ventaId: null as string | null };
  }

  if (pedido.ventaId) {
    return { error: null, ventaId: pedido.ventaId };
  }

  const { ventaId, error: crearError } = await crearVentaAbierta(null);
  if (crearError || !ventaId) {
    return {
      error: crearError ?? "No se pudo crear la venta.",
      ventaId: null as string | null,
    };
  }

  const supabase = getSupabaseBrowser();
  if (supabase) {
    const { error: folioError } = await supabase
      .from("ventas")
      .update({ folio: pedido.folio })
      .eq("id", ventaId);
    if (folioError) {
      await cancelarVentaAbierta(ventaId);
      return { error: folioError.message, ventaId: null };
    }
  }

  const notas = notasLineaDomicilio(pedido);

  for (const linea of pedido.lineas) {
    const { error } = await agregarLinea({
      ventaId,
      productoId: linea.productoId,
      cantidad: linea.cantidad,
      notas,
    });
    if (error) {
      await cancelarVentaAbierta(ventaId);
      return { error, ventaId: null };
    }
  }

  const { error: cobroError } = await cobrarVenta({ ventaId, metodo });
  if (cobroError) {
    await cancelarVentaAbierta(ventaId);
    return { error: cobroError, ventaId: null };
  }

  return { error: null, ventaId };
}