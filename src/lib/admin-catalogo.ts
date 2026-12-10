import {
  AVISO_COLUMNAS_METADATA,
  faltaColumnasMetadataProductos,
  PRODUCTOS_SELECT_BASE,
  PRODUCTOS_SELECT_CON_METADATA,
} from "@/lib/productos-metadata";
import { getSupabaseBrowser } from "@/lib/supabase";

export type ProductoAdmin = {
  id: string;
  nombre: string;
  codigo: string;
  tipo: string;
  precio: number;
  activo: boolean;
  descripcion: string;
  imagenUrl: string;
  categoriaId: string | null;
  categoriaNombre: string;
  unidadId: string | null;
  unidad: string;
};

export type CategoriaAdmin = {
  id: string;
  nombre: string;
  orden: number;
};

export type UnidadAdmin = {
  id: string;
  nombre: string;
  abreviatura: string;
};

export async function listarCatalogoAdmin() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return {
      error: "Faltan las variables de Supabase.",
      productos: [] as ProductoAdmin[],
      categorias: [] as CategoriaAdmin[],
      unidades: [] as UnidadAdmin[],
    };
  }

  const [categoriasRes, unidadesRes] = await Promise.all([
    supabase.from("categorias").select("id, nombre, orden").order("orden"),
    supabase.from("unidades").select("id, nombre, abreviatura").order("nombre"),
  ]);

  let avisoMetadata: string | null = null;
  const productosConMeta = await supabase
    .from("productos")
    .select(PRODUCTOS_SELECT_CON_METADATA)
    .order("nombre");

  const productosRes =
    productosConMeta.error &&
    faltaColumnasMetadataProductos(productosConMeta.error.message)
      ? ((avisoMetadata = AVISO_COLUMNAS_METADATA),
        await supabase
          .from("productos")
          .select(PRODUCTOS_SELECT_BASE)
          .order("nombre"))
      : productosConMeta;

  const error =
    productosRes.error ?? categoriasRes.error ?? unidadesRes.error;
  if (error) {
    return {
      error: mensajeLegible(error.message),
      avisoMetadata,
      productos: [] as ProductoAdmin[],
      categorias: [] as CategoriaAdmin[],
      unidades: [] as UnidadAdmin[],
    };
  }

  const categorias = new Map(
    (categoriasRes.data ?? []).map((c) => [c.id, c.nombre]),
  );
  const unidades = new Map(
    (unidadesRes.data ?? []).map((u) => [u.id, u.abreviatura ?? u.nombre]),
  );

  const productos = (productosRes.data ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    codigo: p.codigo ?? "",
    tipo: p.tipo,
    precio: Number(p.precio ?? 0),
    activo: Boolean(p.activo),
    descripcion:
      "descripcion" in p && p.descripcion ? String(p.descripcion) : "",
    imagenUrl:
      "imagen_url" in p && p.imagen_url ? String(p.imagen_url) : "",
    categoriaId: p.categoria_id,
    categoriaNombre: p.categoria_id
      ? (categorias.get(p.categoria_id) ?? "Sin categoría")
      : "Sin categoría",
    unidadId: p.unidad_id,
    unidad: p.unidad_id ? (unidades.get(p.unidad_id) ?? "") : "",
  }));

  return {
    error: null,
    avisoMetadata,
    productos,
    categorias: (categoriasRes.data ?? []) as CategoriaAdmin[],
    unidades: (unidadesRes.data ?? []) as UnidadAdmin[],
  };
}

export type GuardarProductoInput = {
  id?: string;
  nombre: string;
  codigo: string;
  tipo: "directo" | "preparado" | "combo" | "insumo";
  precio: number;
  activo: boolean;
  descripcion: string;
  imagenUrl: string;
  categoriaId: string | null;
  unidadId: string | null;
};

export async function guardarProductoAdmin(input: GuardarProductoInput) {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { error: "Faltan las variables de Supabase." };

  const nombre = input.nombre.trim();
  if (!nombre) return { error: "El nombre es obligatorio." };
  if (!(input.precio >= 0)) return { error: "El precio no puede ser negativo." };

  const filaBase = {
    nombre,
    codigo: input.codigo.trim() || null,
    tipo: input.tipo,
    precio: input.precio,
    activo: input.activo,
    categoria_id: input.categoriaId,
    unidad_id: input.unidadId,
  };

  const filaCompleta = {
    ...filaBase,
    descripcion: input.descripcion.trim() || null,
    imagen_url: input.imagenUrl.trim() || null,
  };

  if (input.id) {
    let { error } = await supabase
      .from("productos")
      .update(filaCompleta)
      .eq("id", input.id);
    if (error && faltaColumnasMetadataProductos(error.message)) {
      ({ error } = await supabase
        .from("productos")
        .update(filaBase)
        .eq("id", input.id));
    }
    if (error) return { error: mensajeLegible(error.message) };
    return { error: null, id: input.id };
  }

  let { data, error } = await supabase
    .from("productos")
    .insert(filaCompleta)
    .select("id")
    .single();

  if (error && faltaColumnasMetadataProductos(error.message)) {
    ({ data, error } = await supabase
      .from("productos")
      .insert(filaBase)
      .select("id")
      .single());
  }

  if (error || !data) return { error: mensajeLegible(error?.message ?? "Error") };
  return { error: null, id: data.id as string };
}

export async function desactivarProductoAdmin(id: string) {
  const supabase = getSupabaseBrowser();
  if (!supabase) return { error: "Faltan las variables de Supabase." };

  const { error } = await supabase
    .from("productos")
    .update({ activo: false })
    .eq("id", id);

  if (error) return { error: mensajeLegible(error.message) };
  return { error: null };
}

function mensajeLegible(mensaje: string) {
  if (faltaColumnasMetadataProductos(mensaje)) {
    return AVISO_COLUMNAS_METADATA;
  }
  if (mensaje.toLowerCase().includes("solo administradores")) {
    return "Solo un administrador puede editar el catálogo.";
  }
  if (mensaje.includes("<") || mensaje.length > 200) {
    return "No se pudo guardar en el catálogo.";
  }
  return mensaje;
}