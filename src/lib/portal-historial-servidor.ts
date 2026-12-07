import { getSupabaseServidor } from "@/lib/supabase-servidor";

export type PedidoHistorialPortal = {
  folio: string;
  total: number;
  estado: string;
  pagoDomicilio: string | null;
  creadoEn: string;
  entrega: {
    estadoEntrega: string;
    direccion: string;
  } | null;
  lineas: {
    cantidad: number;
    precioUnitario: number;
    productoNombre: string;
  }[];
  pagos: {
    metodo: string;
    monto: number;
    creadoEn: string;
  }[];
};

export async function historialPedidosPortal(clienteUsuarioId: string) {
  const admin = getSupabaseServidor();
  if (!admin) {
    return {
      error: "Historial no disponible: falta SUPABASE_SERVICE_ROLE_KEY en el servidor.",
      pedidos: [] as PedidoHistorialPortal[],
    };
  }

  const { data: ventas, error: ventasError } = await admin
    .from("ventas")
    .select("id, folio, total, estado, pago_domicilio, created_at")
    .eq("cliente_usuario_id", clienteUsuarioId)
    .in("canal", ["domicilio", "telefono"])
    .order("created_at", { ascending: false })
    .limit(50);

  if (ventasError) {
    return { error: ventasError.message, pedidos: [] as PedidoHistorialPortal[] };
  }

  const filas = ventas ?? [];
  if (!filas.length) {
    return { error: null, pedidos: [] };
  }

  const ventaIds = filas.map((v) => v.id);

  const [entregasRes, lineasRes, pagosRes] = await Promise.all([
    admin
      .from("entregas")
      .select("venta_id, estado_entrega, direccion")
      .in("venta_id", ventaIds),
    admin
      .from("venta_lineas")
      .select("venta_id, cantidad, precio_unitario, productos(nombre)")
      .in("venta_id", ventaIds),
    admin
      .from("pagos")
      .select("venta_id, metodo, monto, created_at")
      .in("venta_id", ventaIds)
      .order("created_at", { ascending: true }),
  ]);

  const entregaPorVenta = new Map(
    (entregasRes.data ?? []).map((e) => [e.venta_id, e]),
  );

  const lineasPorVenta = new Map<string, PedidoHistorialPortal["lineas"]>();
  for (const ln of lineasRes.data ?? []) {
    const nombre =
      (Array.isArray(ln.productos)
        ? ln.productos[0]?.nombre
        : (ln.productos as { nombre?: string } | null)?.nombre) ?? "Producto";
    const lista = lineasPorVenta.get(ln.venta_id) ?? [];
    lista.push({
      cantidad: Number(ln.cantidad),
      precioUnitario: Number(ln.precio_unitario),
      productoNombre: nombre,
    });
    lineasPorVenta.set(ln.venta_id, lista);
  }

  const pagosPorVenta = new Map<string, PedidoHistorialPortal["pagos"]>();
  for (const p of pagosRes.data ?? []) {
    const lista = pagosPorVenta.get(p.venta_id) ?? [];
    lista.push({
      metodo: p.metodo,
      monto: Number(p.monto),
      creadoEn: p.created_at,
    });
    pagosPorVenta.set(p.venta_id, lista);
  }

  const pedidos: PedidoHistorialPortal[] = filas.map((v) => {
    const ent = entregaPorVenta.get(v.id);
    return {
      folio: v.folio ?? "",
      total: Number(v.total),
      estado: v.estado,
      pagoDomicilio: v.pago_domicilio,
      creadoEn: v.created_at,
      entrega: ent
        ? { estadoEntrega: ent.estado_entrega, direccion: ent.direccion }
        : null,
      lineas: lineasPorVenta.get(v.id) ?? [],
      pagos: pagosPorVenta.get(v.id) ?? [],
    };
  });

  return { error: null, pedidos };
}