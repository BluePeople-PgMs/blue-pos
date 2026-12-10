import { getSupabaseBrowser } from "@/lib/supabase";
import { getSupabaseServiceRole } from "@/lib/supabase-server";

export type LineaInventarioRpc = {
  producto_id: string;
  cantidad: number;
};

function lineasJson(lineas: LineaInventarioRpc[]) {
  return lineas.map((l) => ({
    producto_id: l.producto_id,
    cantidad: l.cantidad,
  }));
}

export async function confirmarCobroVentaRpc(ventaId: string, metodo: string) {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { error: "Faltan las variables de Supabase." };

  const { error } = await supabase.rpc("confirmar_cobro_venta", {
    p_venta_id: ventaId,
    p_metodo: metodo,
  });

  if (error) {
    return { error: mensajeRpc(error.message) };
  }
  return { error: null };
}

export async function consumirInventarioPedidoRpc(
  idempotencyKey: string,
  lineas: LineaInventarioRpc[],
  nota?: string,
  opciones?: { servidor?: boolean },
) {
  const supabase = opciones?.servidor
    ? getSupabaseServiceRole()
    : getSupabaseBrowser();
  if (!supabase) {
    return { error: "No hay cliente Supabase para inventario." };
  }

  const { error } = await supabase.rpc("consumir_inventario_pedido", {
    p_idempotency_key: idempotencyKey,
    p_lineas: lineasJson(lineas),
    p_nota: nota ?? null,
  });

  if (error) {
    return { error: mensajeRpc(error.message) };
  }
  return { error: null };
}

export async function registrarEntradaRpc(datos: {
  productoId: string;
  cantidad: number;
  nota?: string;
  cajaId?: string | null;
}) {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { error: "Faltan las variables de Supabase." };

  const { error } = await supabase.rpc("registrar_entrada_inventario", {
    p_producto_id: datos.productoId,
    p_cantidad: datos.cantidad,
    p_nota: datos.nota ?? null,
    p_caja_id: datos.cajaId ?? null,
  });

  if (error) return { error: mensajeRpc(error.message) };
  return { error: null };
}

export async function registrarMermaRpc(datos: {
  productoId: string;
  cantidad: number;
  nota?: string;
  cajaId?: string | null;
}) {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { error: "Faltan las variables de Supabase." };

  const { error } = await supabase.rpc("registrar_merma", {
    p_producto_id: datos.productoId,
    p_cantidad: datos.cantidad,
    p_nota: datos.nota ?? null,
    p_caja_id: datos.cajaId ?? null,
  });

  if (error) return { error: mensajeRpc(error.message) };
  return { error: null };
}

function mensajeRpc(mensaje: string) {
  if (mensaje.includes("<") || mensaje.length > 220) {
    return "No se pudo completar el movimiento de inventario.";
  }
  return mensaje;
}