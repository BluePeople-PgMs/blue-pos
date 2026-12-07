import type { SupabaseClient } from "@supabase/supabase-js";
import { evaluarStockParaLineas } from "@/lib/inventario-venta";

/** Cobro de venta abierta desde API pública (service role). */
export async function cobrarVentaServidor(
  supabase: SupabaseClient,
  ventaId: string,
  metodo: "tarjeta" | "efectivo" | "transferencia",
): Promise<{ error: string | null }> {
  const { data: venta, error: ventaError } = await supabase
    .from("ventas")
    .select("id, folio, estado, total, caja_id")
    .eq("id", ventaId)
    .maybeSingle();

  if (ventaError || !venta) {
    return { error: ventaError?.message ?? "Venta no encontrada." };
  }
  if (venta.estado !== "abierta") {
    return { error: null };
  }

  const { data: lineas, error: lineasError } = await supabase
    .from("venta_lineas")
    .select("producto_id, cantidad")
    .eq("venta_id", ventaId);
  if (lineasError) return { error: lineasError.message };

  const lineasStock = (lineas ?? [])
    .filter((l) => l.producto_id)
    .map((l) => ({
      productoId: l.producto_id as string,
      cantidad: Number(l.cantidad),
    }));

  const { error: stockError, salidas } = await evaluarStockParaLineas(
    supabase,
    lineasStock,
  );
  if (stockError) return { error: stockError };

  const { data: productos } = await supabase
    .from("productos")
    .select("id, nombre")
    .in("id", [...salidas.keys()]);

  const nombrePorId = new Map(
    (productos ?? []).map((p) => [p.id, p.nombre]),
  );

  const total = Number(venta.total);
  const { error: pagoError } = await supabase.from("pagos").insert({
    venta_id: ventaId,
    metodo,
    monto: total,
  });
  if (pagoError) return { error: pagoError.message };

  const { error: estadoError } = await supabase
    .from("ventas")
    .update({ estado: "cobrada" })
    .eq("id", ventaId);
  if (estadoError) return { error: estadoError.message };

  for (const [productoId, cantidad] of salidas) {
    const { data: existencia, error: leerError } = await supabase
      .from("existencias")
      .select("id, cantidad")
      .eq("producto_id", productoId)
      .maybeSingle();
    if (leerError) return { error: leerError.message };

    const anterior = Number(existencia?.cantidad ?? 0);
    const siguiente = anterior - cantidad;
    if (siguiente < 0) {
      const etiqueta = nombrePorId.get(productoId) ?? "producto";
      return { error: `Existencia insuficiente para ${etiqueta}.` };
    }

    if (existencia) {
      const { error } = await supabase
        .from("existencias")
        .update({ cantidad: siguiente })
        .eq("id", existencia.id);
      if (error) return { error: error.message };
    } else {
      const etiqueta = nombrePorId.get(productoId) ?? "producto";
      return { error: `No hay fila de existencia para ${etiqueta}.` };
    }

    const { error: movError } = await supabase
      .from("movimientos_inventario")
      .insert({
        producto_id: productoId,
        caja_id: venta.caja_id,
        venta_id: ventaId,
        tipo: "salida_venta",
        cantidad,
        nota: `Cobro portal folio ${venta.folio ?? ventaId}`,
      });
    if (movError) return { error: movError.message };
  }

  return { error: null };
}