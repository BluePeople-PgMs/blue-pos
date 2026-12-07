import type { SupabaseClient } from "@supabase/supabase-js";

type RecetaPlato = {
  rendimiento: number;
  lineas: { insumoId: string; cantidad: number }[];
};

function acumularSalidaDesdeProducto(
  productoId: string,
  cantidad: number,
  tipoPorId: Map<string, string>,
  recetaPorPlato: Map<string, RecetaPlato>,
  salidas: Map<string, number>,
  nombrePorId: Map<string, string>,
): string | null {
  const tipo = tipoPorId.get(productoId);

  if (tipo === "directo") {
    salidas.set(productoId, (salidas.get(productoId) ?? 0) + cantidad);
    return null;
  }

  if (tipo === "preparado") {
    const receta = recetaPorPlato.get(productoId);
    const nombre = nombrePorId.get(productoId) ?? "platillo";
    if (!receta || receta.lineas.length === 0) {
      return `No hay receta cargada para ${nombre}.`;
    }
    const rendimiento = receta.rendimiento > 0 ? receta.rendimiento : 1;
    const factor = cantidad / rendimiento;
    for (const insumo of receta.lineas) {
      const total = insumo.cantidad * factor;
      salidas.set(insumo.insumoId, (salidas.get(insumo.insumoId) ?? 0) + total);
    }
    return null;
  }

  if (tipo === "combo") {
    return "Configuración de combo inválida.";
  }

  return null;
}

export type LineaStock = { productoId: string; cantidad: number };

/**
 * Misma lógica que al cobrar: recetas + combos + productos directos.
 * Devuelve salidas de inventario requeridas o un error legible.
 */
export async function evaluarStockParaLineas(
  supabase: SupabaseClient,
  lineas: LineaStock[],
): Promise<{ error: string | null; salidas: Map<string, number> }> {
  const vacio = { error: null as string | null, salidas: new Map<string, number>() };
  if (!lineas.length) {
    return { ...vacio, error: "Agrega al menos un producto." };
  }

  const productoIds = [...new Set(lineas.map((l) => l.productoId))];
  const { data: productosVenta, error: productosError } = await supabase
    .from("productos")
    .select("id, nombre, tipo")
    .in("id", productoIds);
  if (productosError) {
    return { error: productosError.message, salidas: vacio.salidas };
  }

  const tipoPorId = new Map(
    (productosVenta ?? []).map((p) => [p.id, p.tipo]),
  );
  const nombrePorId = new Map(
    (productosVenta ?? []).map((p) => [p.id, p.nombre]),
  );

  const comboIdsEnVenta = productoIds.filter(
    (id) => tipoPorId.get(id) === "combo",
  );

  const componentesPorCombo = new Map<
    string,
    { productoId: string; cantidad: number }[]
  >();

  if (comboIdsEnVenta.length > 0) {
    const { data: filasComponentes, error: compError } = await supabase
      .from("combo_componentes")
      .select("combo_id, producto_id, cantidad")
      .in("combo_id", comboIdsEnVenta);
    if (compError) {
      return { error: compError.message, salidas: vacio.salidas };
    }
    for (const fila of filasComponentes ?? []) {
      if (!fila.combo_id || !fila.producto_id) continue;
      const lista = componentesPorCombo.get(fila.combo_id) ?? [];
      lista.push({
        productoId: fila.producto_id,
        cantidad: Number(fila.cantidad ?? 1),
      });
      componentesPorCombo.set(fila.combo_id, lista);
    }
  }

  const idsParaTipos = [
    ...new Set([
      ...productoIds,
      ...[...componentesPorCombo.values()].flat().map((p) => p.productoId),
    ]),
  ];

  const { data: productosExtra, error: extraError } = await supabase
    .from("productos")
    .select("id, nombre, tipo")
    .in("id", idsParaTipos);
  if (extraError) {
    return { error: extraError.message, salidas: vacio.salidas };
  }
  for (const p of productosExtra ?? []) {
    tipoPorId.set(p.id, p.tipo);
    nombrePorId.set(p.id, p.nombre);
  }

  const preparadoIds = idsParaTipos.filter(
    (id) => tipoPorId.get(id) === "preparado",
  );

  const recetaPorPlato = new Map<string, RecetaPlato>();

  if (preparadoIds.length > 0) {
    const { data: recetas, error: recetasError } = await supabase
      .from("recetas")
      .select("id, producto_id, rendimiento")
      .in("producto_id", preparadoIds);
    if (recetasError) {
      return { error: recetasError.message, salidas: vacio.salidas };
    }

    const recetaIds = (recetas ?? []).map((r) => r.id);
    const { data: insumosReceta, error: insumosError } = await supabase
      .from("receta_insumos")
      .select("receta_id, insumo_id, cantidad")
      .in("receta_id", recetaIds);
    if (insumosError) {
      return { error: insumosError.message, salidas: vacio.salidas };
    }

    const lineasPorReceta = new Map<string, { insumoId: string; cantidad: number }[]>();
    for (const fila of insumosReceta ?? []) {
      const lista = lineasPorReceta.get(fila.receta_id) ?? [];
      lista.push({
        insumoId: fila.insumo_id,
        cantidad: Number(fila.cantidad),
      });
      lineasPorReceta.set(fila.receta_id, lista);
    }

    for (const receta of recetas ?? []) {
      recetaPorPlato.set(receta.producto_id, {
        rendimiento: Number(receta.rendimiento || 1),
        lineas: lineasPorReceta.get(receta.id) ?? [],
      });
    }
  }

  const salidas = new Map<string, number>();

  for (const linea of lineas) {
    if (!linea.productoId || !(linea.cantidad > 0)) continue;
    const tipo = tipoPorId.get(linea.productoId);

    if (tipo === "combo") {
      const partes = componentesPorCombo.get(linea.productoId) ?? [];
      const nombreCombo = nombrePorId.get(linea.productoId) ?? "combo";
      if (partes.length === 0) {
        return {
          error: `El combo «${nombreCombo}» no tiene componentes.`,
          salidas,
        };
      }
      for (const parte of partes) {
        const cantidadPieza = linea.cantidad * parte.cantidad;
        const errorPieza = acumularSalidaDesdeProducto(
          parte.productoId,
          cantidadPieza,
          tipoPorId,
          recetaPorPlato,
          salidas,
          nombrePorId,
        );
        if (errorPieza) return { error: errorPieza, salidas };
      }
      continue;
    }

    const errorLinea = acumularSalidaDesdeProducto(
      linea.productoId,
      linea.cantidad,
      tipoPorId,
      recetaPorPlato,
      salidas,
      nombrePorId,
    );
    if (errorLinea) return { error: errorLinea, salidas };
  }

  const insumoIdsSalida = [...salidas.keys()].filter(
    (id) => !nombrePorId.has(id),
  );
  if (insumoIdsSalida.length > 0) {
    const { data: nombresInsumo, error: nombresError } = await supabase
      .from("productos")
      .select("id, nombre")
      .in("id", insumoIdsSalida);
    if (nombresError) {
      return { error: nombresError.message, salidas };
    }
    for (const fila of nombresInsumo ?? []) {
      nombrePorId.set(fila.id, fila.nombre);
    }
  }

  for (const [productoId, cantidadNecesaria] of salidas) {
    const { data: existencia, error } = await supabase
      .from("existencias")
      .select("id, cantidad")
      .eq("producto_id", productoId)
      .maybeSingle();
    if (error) return { error: error.message, salidas };
    const stock = Number(existencia?.cantidad ?? 0);
    const etiqueta = nombrePorId.get(productoId) ?? "insumo";
    if (stock < cantidadNecesaria) {
      const necesita = Math.ceil(cantidadNecesaria * 100) / 100;
      const hay = Math.floor(stock * 100) / 100;
      return {
        error: `No alcanza la existencia de ${etiqueta}. Hay ${hay}, se necesitan ${necesita}.`,
        salidas,
      };
    }
  }

  return { error: null, salidas };
}