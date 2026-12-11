import type { SupabaseClient } from "@supabase/supabase-js";

type RecetaPlato = {
  rendimiento: number;
  lineas: { insumoId: string; cantidad: number }[];
};

export type LineaCantidad = {
  productoId: string;
  cantidad: number;
};

function acumularSalida(
  productoId: string,
  cantidad: number,
  tipoPorId: Map<string, string>,
  recetaPorPlato: Map<string, RecetaPlato>,
  salidas: Map<string, number>,
): string | null {
  const tipo = tipoPorId.get(productoId);

  if (tipo === "directo") {
    salidas.set(productoId, (salidas.get(productoId) ?? 0) + cantidad);
    return null;
  }

  if (tipo === "preparado") {
    const receta = recetaPorPlato.get(productoId);
    if (!receta || receta.lineas.length === 0) {
      return null;
    }
    const factor = cantidad / receta.rendimiento;
    for (const insumo of receta.lineas) {
      const total = insumo.cantidad * factor;
      salidas.set(insumo.insumoId, (salidas.get(insumo.insumoId) ?? 0) + total);
    }
    return null;
  }

  if (tipo === "combo") {
    return "Los combos no están soportados en pedidos en línea todavía.";
  }

  return null;
}

async function cargarRecetas(
  supabase: SupabaseClient,
  preparadoIds: string[],
): Promise<Map<string, RecetaPlato>> {
  const recetaPorPlato = new Map<string, RecetaPlato>();
  if (preparadoIds.length === 0) return recetaPorPlato;

  const { data: recetas, error: recetasError } = await supabase
    .from("recetas")
    .select("id, producto_id, rendimiento")
    .in("producto_id", preparadoIds);
  if (recetasError || !recetas?.length) return recetaPorPlato;

  const recetaIds = recetas.map((receta) => receta.id);
  const { data: insumosReceta, error: insumosError } = await supabase
    .from("receta_insumos")
    .select("receta_id, insumo_id, cantidad")
    .in("receta_id", recetaIds);
  if (insumosError) return recetaPorPlato;

  const lineasPorReceta = new Map<string, { insumoId: string; cantidad: number }[]>();
  for (const fila of insumosReceta ?? []) {
    if (!fila.insumo_id) continue;
    const lista = lineasPorReceta.get(fila.receta_id) ?? [];
    lista.push({
      insumoId: fila.insumo_id,
      cantidad: Number(fila.cantidad),
    });
    lineasPorReceta.set(fila.receta_id, lista);
  }

  for (const receta of recetas) {
    if (!receta.producto_id) continue;
    recetaPorPlato.set(receta.producto_id, {
      rendimiento: Number(receta.rendimiento || 1),
      lineas: lineasPorReceta.get(receta.id) ?? [],
    });
  }

  return recetaPorPlato;
}

export async function calcularSalidasDesdeLineas(
  supabase: SupabaseClient,
  lineas: LineaCantidad[],
): Promise<{ error: string | null; salidas: Map<string, number> }> {
  const ids = [
    ...new Set(
      lineas
        .map((l) => l.productoId)
        .filter((id) => Boolean(id) && !id.startsWith("mock-")),
    ),
  ];
  if (ids.length === 0) {
    return { error: null, salidas: new Map() };
  }

  const { data: productos, error: productosError } = await supabase
    .from("productos")
    .select("id, nombre, tipo, activo")
    .in("id", ids);

  if (productosError) {
    return { error: productosError.message, salidas: new Map() };
  }

  const tipoPorId = new Map(
    (productos ?? []).map((producto) => [producto.id, producto.tipo]),
  );
  const nombrePorId = new Map(
    (productos ?? []).map((producto) => [producto.id, producto.nombre]),
  );

  if (ids.some((id) => !tipoPorId.get(id))) {
    return { error: "Un producto del pedido ya no está en el catálogo.", salidas: new Map() };
  }
  if (ids.some((id) => productos?.find((p) => p.id === id && !p.activo))) {
    return { error: "Un producto del pedido ya no está disponible.", salidas: new Map() };
  }

  const preparadoIds = ids.filter((id) => tipoPorId.get(id) === "preparado");
  const recetaPorPlato = await cargarRecetas(supabase, preparadoIds);

  const salidas = new Map<string, number>();
  for (const linea of lineas) {
    if (linea.productoId.startsWith("mock-")) continue;
    const errorLinea = acumularSalida(
      linea.productoId,
      linea.cantidad,
      tipoPorId,
      recetaPorPlato,
      salidas,
    );
    if (errorLinea) return { error: errorLinea, salidas: new Map() };
  }

  const insumoIds = [...salidas.keys()].filter((id) => !nombrePorId.has(id));
  if (insumoIds.length > 0) {
    const { data: nombresInsumo } = await supabase
      .from("productos")
      .select("id, nombre")
      .in("id", insumoIds);
    for (const fila of nombresInsumo ?? []) {
      nombrePorId.set(fila.id, fila.nombre);
    }
  }

  return { error: null, salidas };
}

export async function validarStockSuficiente(
  supabase: SupabaseClient,
  salidas: Map<string, number>,
  nombres?: Map<string, string>,
): Promise<string | null> {
  if (salidas.size === 0) return null;

  const ids = [...salidas.keys()];
  const { data: existencias, error } = await supabase
    .from("existencias")
    .select("producto_id, cantidad")
    .in("producto_id", ids);

  if (error) return "No se pudo consultar el inventario.";

  const stockPorId = new Map(
    (existencias ?? []).map((fila) => [fila.producto_id, Number(fila.cantidad)]),
  );

  for (const [productoId, necesario] of salidas) {
    const stock = stockPorId.get(productoId) ?? 0;
    if (stock < necesario) {
      const etiqueta = nombres?.get(productoId) ?? "insumo";
      return `No alcanza la existencia de ${etiqueta}. Hay ${stock}, se necesitan ${necesario}.`;
    }
  }

  return null;
}

/** Cuántas porciones se pueden vender (mínimo según insumos o stock directo). */
export async function porcionesDisponibles(
  supabase: SupabaseClient,
  productoId: string,
  tipo: string,
): Promise<number | null> {
  if (tipo === "combo") return 999;

  const { salidas } = await calcularSalidasDesdeLineas(supabase, [
    { productoId, cantidad: 1 },
  ]);
  if (salidas.size === 0) {
    if (tipo === "preparado") return null;
    return 0;
  }

  const { data: existencias } = await supabase
    .from("existencias")
    .select("producto_id, cantidad")
    .in("producto_id", [...salidas.keys()]);

  const stockPorId = new Map(
    (existencias ?? []).map((fila) => [fila.producto_id, Number(fila.cantidad)]),
  );

  let minimo = Number.POSITIVE_INFINITY;
  for (const [insumoId, necesario] of salidas) {
    if (!(necesario > 0)) continue;
    const stock = stockPorId.get(insumoId) ?? 0;
    minimo = Math.min(minimo, Math.floor(stock / necesario));
  }

  return Number.isFinite(minimo) ? Math.max(0, minimo) : null;
}