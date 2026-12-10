import { getSupabaseBrowser } from "@/lib/supabase";
import {
  getSupabaseServer,
  getSupabaseServiceRole,
} from "@/lib/supabase-server";

function supabaseInventario(opciones?: { sinSesion?: boolean }) {
  if (typeof window !== "undefined") return getSupabaseBrowser();
  if (opciones?.sinSesion) {
    const privilegiado = getSupabaseServiceRole();
    if (privilegiado) return privilegiado;
  }
  return getSupabaseServer();
}

export type LineaInventario = {
  productoId: string;
  cantidad: number;
  producto?: string;
};

export type FaltanteInventario = {
  productoId: string;
  nombre: string;
  necesita: number;
  hay: number;
};

function mensajeLegible(mensaje: string) {
  if (mensaje.includes("permission denied for table existencias")) {
    return (
      "Falta permiso de lectura en existencias para pedidos sin sesión. " +
      "En Supabase → SQL Editor ejecuta el archivo supabase/aplicar-existencias-anon.sql " +
      "o añade SUPABASE_SERVICE_ROLE_KEY en .env.local (solo servidor)."
    );
  }
  if (mensaje.includes("<") || mensaje.length > 200) {
    return "No se pudo revisar el inventario.";
  }
  return mensaje;
}

/**
 * Calcula salidas (como al cobrar) y compara con existencias.
 */
export async function revisarInventarioParaLineas(
  lineas: LineaInventario[],
  opciones?: { sinSesion?: boolean },
) {
  const supabase = supabaseInventario(opciones);
  if (!supabase) {
    return {
      error: "Faltan las variables de Supabase.",
      faltantes: [] as FaltanteInventario[],
      suficiente: false,
    };
  }

  if (!opciones?.sinSesion) {
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) {
      return {
        error: "La sesión no autoriza la base.",
        faltantes: [] as FaltanteInventario[],
        suficiente: false,
      };
    }
  }

  if (lineas.length === 0) {
    return { error: null, faltantes: [] as FaltanteInventario[], suficiente: true };
  }

  const productoIds = [...new Set(lineas.map((l) => l.productoId))];

  const { data: productosVenta, error: productosError } = await supabase
    .from("productos")
    .select("id, nombre, tipo, activo")
    .in("id", productoIds);
  if (productosError) {
    return {
      error: mensajeLegible(productosError.message),
      faltantes: [],
      suficiente: false,
    };
  }

  const tipoPorId = new Map(
    (productosVenta ?? []).map((p) => [p.id, p.tipo]),
  );
  const nombrePorId = new Map(
    (productosVenta ?? []).map((p) => [p.id, p.nombre]),
  );
  const activoPorId = new Map(
    (productosVenta ?? []).map((p) => [p.id, p.activo !== false]),
  );

  for (const id of productoIds) {
    if (activoPorId.get(id) === false) {
      return {
        error: `Producto no disponible: ${nombrePorId.get(id) ?? id}`,
        faltantes: [],
        suficiente: false,
      };
    }
  }

  const comboIds = productoIds.filter((id) => tipoPorId.get(id) === "combo");
  const componentesPorCombo = new Map<
    string,
    { productoId: string; cantidad: number }[]
  >();

  if (comboIds.length > 0) {
    const { data: componentes, error: compError } = await supabase
      .from("combo_componentes")
      .select("combo_id, producto_id, cantidad")
      .in("combo_id", comboIds);
    if (compError) {
      return { error: mensajeLegible(compError.message), faltantes: [], suficiente: false };
    }
    const idsComponente = new Set<string>();
    for (const fila of componentes ?? []) {
      if (!fila.combo_id || !fila.producto_id) continue;
      idsComponente.add(fila.producto_id);
      const lista = componentesPorCombo.get(fila.combo_id) ?? [];
      lista.push({
        productoId: fila.producto_id,
        cantidad: Number(fila.cantidad),
      });
      componentesPorCombo.set(fila.combo_id, lista);
    }
    const faltanTipo = [...idsComponente].filter((id) => !tipoPorId.has(id));
    if (faltanTipo.length > 0) {
      const { data: prodsComp, error: prodCompError } = await supabase
        .from("productos")
        .select("id, nombre, tipo, activo")
        .in("id", faltanTipo);
      if (prodCompError) {
        return {
          error: mensajeLegible(prodCompError.message),
          faltantes: [],
          suficiente: false,
        };
      }
      for (const p of prodsComp ?? []) {
        tipoPorId.set(p.id, p.tipo);
        nombrePorId.set(p.id, p.nombre);
        activoPorId.set(p.id, p.activo !== false);
        if (p.activo === false) {
          return {
            error: `Componente no disponible: ${p.nombre}`,
            faltantes: [],
            suficiente: false,
          };
        }
      }
    }
  }

  const preparadoIds = [
    ...new Set(
      [
        ...productoIds.filter((id) => tipoPorId.get(id) === "preparado"),
        ...[...componentesPorCombo.values()]
          .flat()
          .map((c) => c.productoId)
          .filter((id) => tipoPorId.get(id) === "preparado"),
      ],
    ),
  ];

  const recetaPorPlato = new Map<
    string,
    { rendimiento: number; lineas: { insumoId: string; cantidad: number }[] }
  >();

  if (preparadoIds.length > 0) {
    const { data: recetas, error: recetasError } = await supabase
      .from("recetas")
      .select("id, producto_id, rendimiento")
      .in("producto_id", preparadoIds);
    if (recetasError) {
      return {
        error: mensajeLegible(recetasError.message),
        faltantes: [],
        suficiente: false,
      };
    }

    const recetaIds = (recetas ?? []).map((r) => r.id);
    const { data: insumosReceta, error: insumosError } = await supabase
      .from("receta_insumos")
      .select("receta_id, insumo_id, cantidad")
      .in("receta_id", recetaIds);
    if (insumosError) {
      return {
        error: mensajeLegible(insumosError.message),
        faltantes: [],
        suficiente: false,
      };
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
    const nombreLinea =
      linea.producto ?? nombrePorId.get(linea.productoId) ?? "Producto";
    const tipo = tipoPorId.get(linea.productoId);

    if (tipo === "directo") {
      salidas.set(
        linea.productoId,
        (salidas.get(linea.productoId) ?? 0) + linea.cantidad,
      );
      continue;
    }

    if (tipo === "preparado") {
      const receta = recetaPorPlato.get(linea.productoId);
      if (!receta || receta.lineas.length === 0) {
        return {
          error: `No hay receta cargada para ${nombreLinea}.`,
          faltantes: [],
          suficiente: false,
        };
      }
      const factor = linea.cantidad / receta.rendimiento;
      for (const insumo of receta.lineas) {
        salidas.set(
          insumo.insumoId,
          (salidas.get(insumo.insumoId) ?? 0) + insumo.cantidad * factor,
        );
      }
      continue;
    }

    if (tipo === "combo") {
      const piezas = componentesPorCombo.get(linea.productoId) ?? [];
      if (piezas.length === 0) {
        return {
          error: `El combo ${nombreLinea} no tiene componentes cargados.`,
          faltantes: [],
          suficiente: false,
        };
      }
      for (const pieza of piezas) {
        const cantidadPieza = linea.cantidad * pieza.cantidad;
        const tipoPieza = tipoPorId.get(pieza.productoId);
        const nombrePieza =
          nombrePorId.get(pieza.productoId) ?? "componente del combo";
        if (tipoPieza === "directo") {
          salidas.set(
            pieza.productoId,
            (salidas.get(pieza.productoId) ?? 0) + cantidadPieza,
          );
          continue;
        }
        if (tipoPieza === "preparado") {
          const receta = recetaPorPlato.get(pieza.productoId);
          if (!receta || receta.lineas.length === 0) {
            return {
              error: `No hay receta para ${nombrePieza} (combo ${nombreLinea}).`,
              faltantes: [],
              suficiente: false,
            };
          }
          const factor = cantidadPieza / receta.rendimiento;
          for (const insumo of receta.lineas) {
            salidas.set(
              insumo.insumoId,
              (salidas.get(insumo.insumoId) ?? 0) + insumo.cantidad * factor,
            );
          }
          continue;
        }
        return {
          error: `No se pudo calcular inventario del combo ${nombreLinea}.`,
          faltantes: [],
          suficiente: false,
        };
      }
      continue;
    }

    return {
      error: `Producto no válido para inventario: ${nombreLinea}.`,
      faltantes: [],
      suficiente: false,
    };
  }

  const insumoIds = [...salidas.keys()].filter((id) => !nombrePorId.has(id));
  if (insumoIds.length > 0) {
    const { data: nombresInsumo, error: nombresError } = await supabase
      .from("productos")
      .select("id, nombre")
      .in("id", insumoIds);
    if (nombresError) {
      return {
        error: mensajeLegible(nombresError.message),
        faltantes: [],
        suficiente: false,
      };
    }
    for (const fila of nombresInsumo ?? []) {
      nombrePorId.set(fila.id, fila.nombre);
    }
  }

  const faltantes: FaltanteInventario[] = [];

  for (const [productoId, necesita] of salidas) {
    const { data: existencia, error } = await supabase
      .from("existencias")
      .select("cantidad")
      .eq("producto_id", productoId)
      .maybeSingle();
    if (error) {
      return {
        error: mensajeLegible(error.message),
        faltantes: [],
        suficiente: false,
      };
    }
    const hay = Number(existencia?.cantidad ?? 0);
    if (hay < necesita) {
      faltantes.push({
        productoId,
        nombre: nombrePorId.get(productoId) ?? "producto",
        necesita: Math.round(necesita * 1000) / 1000,
        hay,
      });
    }
  }

  return {
    error: null,
    faltantes,
    suficiente: faltantes.length === 0,
  };
}

export async function revisarInventarioLinea(
  productoId: string,
  cantidad: number,
  producto?: string,
  opciones?: { sinSesion?: boolean },
) {
  return revisarInventarioParaLineas(
    [{ productoId, cantidad, producto }],
    opciones,
  );
}

/** ¿Hay inventario para vender 1 unidad de cada id? (menú público /pedir). */
export async function disponibilidadUnidadPorProducto(
  productoIds: string[],
  opciones?: { sinSesion?: boolean },
) {
  const disponible = new Map<string, boolean>();
  if (productoIds.length === 0) {
    return { error: null as string | null, disponible };
  }

  const resultados = await Promise.all(
    productoIds.map(async (id) => {
      const r = await revisarInventarioParaLineas(
        [{ productoId: id, cantidad: 1 }],
        opciones,
      );
      const ok = !r.error && r.suficiente;
      return { id, ok, error: r.error };
    }),
  );

  let errorGlobal: string | null = null;
  for (const fila of resultados) {
    disponible.set(fila.id, fila.ok);
    if (fila.error && !errorGlobal) {
      errorGlobal = fila.error;
    }
  }

  return { error: errorGlobal, disponible };
}