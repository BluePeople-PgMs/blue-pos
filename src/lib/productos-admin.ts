import { getSupabaseBrowser } from "@/lib/supabase";

export type ProductoAdmin = {
  id: string;
  nombre: string;
  codigo: string;
  tipo: string;
  precio: number | null;
  activo: boolean;
  categoriaId: string | null;
  categoria: string;
  unidadId: string | null;
  unidad: string;
  descripcion: string;
  imagenUrl: string;
  existencia: number | null;
  proveedorIds: string[];
  proveedorNombres: string[];
};

export type CategoriaOpcion = {
  id: string;
  nombre: string;
  orden: number;
};

export type UnidadOpcion = {
  id: string;
  nombre: string;
  abreviatura: string;
};

const SIN_SESION =
  "La sesión no autoriza la base. Entra de nuevo en /login con correo y contraseña.";

export type DatosProductoForm = {
  nombre: string;
  codigo: string;
  tipo: string;
  categoriaId: string;
  unidadId: string;
  precio: number;
  descripcion: string;
  imagenUrl: string;
  activo: boolean;
  existencia: number;
};

export function usaExistencia(tipo: string) {
  return tipo === "insumo" || tipo === "directo";
}

function mensajeLegible(mensaje: string) {
  if (
    mensaje.toLowerCase().includes("permission") ||
    mensaje.toLowerCase().includes("jwt") ||
    mensaje.toLowerCase().includes("row-level")
  ) {
    return SIN_SESION;
  }
  if (mensaje.includes("<") || mensaje.length > 180) {
    return "No se pudo guardar el producto. La base no respondió.";
  }
  return mensaje;
}

function imagenUrlValida(url: string) {
  const limpio = url.trim();
  if (!limpio) return true;
  try {
    const parsed = new URL(limpio);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function leerOpcionesCatalogo() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return {
      error: "Faltan las variables de Supabase.",
      categorias: [] as CategoriaOpcion[],
      unidades: [] as UnidadOpcion[],
    };
  }

  const [categoriasRes, unidadesRes] = await Promise.all([
    supabase.from("categorias").select("id, nombre, orden").order("orden"),
    supabase.from("unidades").select("id, nombre, abreviatura").order("nombre"),
  ]);

  const error = categoriasRes.error ?? unidadesRes.error;
  if (error) {
    return {
      error: mensajeLegible(error.message),
      categorias: [] as CategoriaOpcion[],
      unidades: [] as UnidadOpcion[],
    };
  }

  return {
    error: null,
    categorias: (categoriasRes.data ?? []).map((c) => ({
      id: c.id,
      nombre: c.nombre,
      orden: c.orden,
    })),
    unidades: (unidadesRes.data ?? []).map((u) => ({
      id: u.id,
      nombre: u.nombre,
      abreviatura: u.abreviatura,
    })),
  };
}

export async function listarProductosAdmin() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return {
      error: "Faltan las variables de Supabase.",
      sesion: false,
      productos: [] as ProductoAdmin[],
    };
  }

  const { data: sesionData } = await supabase.auth.getSession();
  const sesion = Boolean(sesionData.session);
  if (!sesion) {
    return { error: SIN_SESION, sesion: false, productos: [] as ProductoAdmin[] };
  }

  const [
    productosRes,
    categoriasRes,
    unidadesRes,
    existenciasRes,
    relRes,
    provRes,
  ] = await Promise.all([
    supabase
      .from("productos")
      .select(
        "id, nombre, codigo, tipo, precio, activo, categoria_id, unidad_id, descripcion, imagen_url",
      )
      .in("tipo", ["preparado", "directo", "combo", "insumo"])
      .order("nombre"),
    supabase.from("categorias").select("id, nombre"),
    supabase.from("unidades").select("id, nombre, abreviatura"),
    supabase.from("existencias").select("producto_id, cantidad"),
    supabase.from("producto_proveedores").select("producto_id, proveedor_id"),
    supabase.from("proveedores").select("id, nombre"),
  ]);

  const error =
    productosRes.error ??
    categoriasRes.error ??
    unidadesRes.error ??
    existenciasRes.error;
  if (error) {
    return { error: mensajeLegible(error.message), sesion, productos: [] as ProductoAdmin[] };
  }

  const categorias = new Map(
    (categoriasRes.data ?? []).map((c) => [c.id, c.nombre]),
  );
  const unidades = new Map(
    (unidadesRes.data ?? []).map((u) => [u.id, u]),
  );
  const existencias = new Map(
    (existenciasRes.data ?? []).map((e) => [e.producto_id, Number(e.cantidad)]),
  );
  const nombresProveedor = new Map(
    (provRes.data ?? []).map((v) => [v.id, v.nombre as string]),
  );
  const idsPorProducto = new Map<string, string[]>();
  for (const fila of relRes.data ?? []) {
    const lista = idsPorProducto.get(fila.producto_id) ?? [];
    lista.push(fila.proveedor_id);
    idsPorProducto.set(fila.producto_id, lista);
  }

  const productos: ProductoAdmin[] = (productosRes.data ?? []).map((p) => {
    const unidad = p.unidad_id ? unidades.get(p.unidad_id) : undefined;
    const proveedorIds = idsPorProducto.get(p.id) ?? [];
    return {
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo ?? "",
      tipo: p.tipo,
      precio: p.precio === null ? null : Number(p.precio),
      activo: p.activo,
      categoriaId: p.categoria_id,
      categoria:
        (p.categoria_id && categorias.get(p.categoria_id)) ?? "Sin categoría",
      unidadId: p.unidad_id,
      unidad: unidad?.abreviatura ?? unidad?.nombre ?? "",
      descripcion: p.descripcion ?? "",
      imagenUrl: p.imagen_url ?? "",
      existencia: existencias.has(p.id) ? (existencias.get(p.id) ?? 0) : null,
      proveedorIds,
      proveedorNombres: proveedorIds
        .map((id) => nombresProveedor.get(id) ?? "")
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "es")),
    };
  });

  return { error: null, sesion, productos };
}

export async function cambiarActivoProducto(productoId: string, activo: boolean) {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { error: "Faltan las variables de Supabase." };

  const { data: sesionData } = await supabase.auth.getSession();
  if (!sesionData.session) return { error: SIN_SESION };

  const { error } = await supabase
    .from("productos")
    .update({ activo })
    .eq("id", productoId);

  if (error) return { error: mensajeLegible(error.message) };
  return { error: null };
}

export async function guardarProductoAdmin(
  datos: DatosProductoForm,
  productoId?: string | null,
) {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { error: "Faltan las variables de Supabase.", id: null as string | null };

  const { data: sesionData } = await supabase.auth.getSession();
  if (!sesionData.session) return { error: SIN_SESION, id: null };

  const nombre = datos.nombre.trim();
  const codigo = datos.codigo.trim();
  const tipo = datos.tipo.trim();
  if (!nombre) return { error: "Escribe el nombre del producto.", id: null };
  if (!tipo) return { error: "Elige el tipo de producto.", id: null };
  if (!(datos.precio >= 0)) return { error: "El precio no puede ser negativo.", id: null };
  if (usaExistencia(tipo) && (!(datos.existencia >= 0) || Number.isNaN(datos.existencia))) {
    return { error: "La existencia no puede ser negativa.", id: null };
  }
  if (!imagenUrlValida(datos.imagenUrl)) {
    return { error: "La imagen debe ser una URL que empiece con http:// o https://.", id: null };
  }

  const fila = {
    nombre,
    codigo: codigo || null,
    tipo,
    categoria_id: datos.categoriaId || null,
    unidad_id: datos.unidadId || null,
    precio: datos.precio,
    descripcion: datos.descripcion.trim() || null,
    imagen_url: datos.imagenUrl.trim() || null,
    activo: datos.activo,
  };

  let idGuardado = productoId ?? null;

  if (productoId) {
    const { error } = await supabase.from("productos").update(fila).eq("id", productoId);
    if (error) return { error: mensajeLegible(error.message), id: null };
  } else {
    const { data, error } = await supabase
      .from("productos")
      .insert(fila)
      .select("id, tipo")
      .single();

    if (error || !data) {
      return { error: mensajeLegible(error?.message ?? "No se pudo crear."), id: null };
    }
    idGuardado = data.id;
  }

  if (idGuardado && usaExistencia(tipo)) {
    const existenciaError = await aplicarExistencia(
      supabase,
      idGuardado,
      datos.existencia,
    );
    if (existenciaError) {
      return { error: existenciaError, id: idGuardado };
    }
  }

  return { error: null, id: idGuardado };
}

async function aplicarExistencia(
  supabase: NonNullable<ReturnType<typeof getSupabaseBrowser>>,
  productoId: string,
  cantidadNueva: number,
) {
  const { data: actual, error: leerError } = await supabase
    .from("existencias")
    .select("id, cantidad")
    .eq("producto_id", productoId)
    .maybeSingle();
  if (leerError) return mensajeLegible(leerError.message);

  const anterior = Number(actual?.cantidad ?? 0);
  if (actual && anterior === cantidadNueva) return null;

  if (actual) {
    const { error } = await supabase
      .from("existencias")
      .update({ cantidad: cantidadNueva })
      .eq("id", actual.id);
    if (error) return mensajeLegible(error.message);
  } else {
    const { error } = await supabase.from("existencias").insert({
      producto_id: productoId,
      cantidad: cantidadNueva,
    });
    if (error) return mensajeLegible(error.message);
  }

  const delta = cantidadNueva - anterior;
  if (delta === 0) return null;

  const { error: movimientoError } = await supabase
    .from("movimientos_inventario")
    .insert({
      producto_id: productoId,
      caja_id: null,
      venta_id: null,
      pedido_id: null,
      tipo: delta > 0 ? "entrada" : "salida_ajuste",
      cantidad: Math.abs(delta),
      nota: "Ajuste desde catálogo",
    });
  if (movimientoError) {
    if (actual) {
      await supabase
        .from("existencias")
        .update({ cantidad: anterior })
        .eq("id", actual.id);
    }
    return mensajeLegible(movimientoError.message);
  }
  return null;
}
