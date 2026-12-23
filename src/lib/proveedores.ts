import { getSupabaseBrowser } from "@/lib/supabase";

export type Proveedor = {
  id: string;
  nombre: string;
  contactoNombre: string;
  telefono: string;
  correo: string;
  productoIds: string[];
  productoNombres: string[];
};

export type DatosProveedorForm = {
  nombre: string;
  contactoNombre: string;
  telefono: string;
  correo: string;
  productoIds: string[];
};

export type ProductoParaProveedor = {
  id: string;
  nombre: string;
  codigo: string;
  tipo: string;
};

const SIN_SESION =
  "La sesión no autoriza la base. Entra de nuevo en /login con correo y contraseña.";

export function formularioProveedorVacio(): DatosProveedorForm {
  return {
    nombre: "",
    contactoNombre: "",
    telefono: "",
    correo: "",
    productoIds: [],
  };
}

function mensajeLegible(mensaje: string) {
  if (
    mensaje.toLowerCase().includes("permission") ||
    mensaje.toLowerCase().includes("jwt") ||
    mensaje.toLowerCase().includes("row-level")
  ) {
    return SIN_SESION;
  }
  if (
    mensaje.toLowerCase().includes("proveedores") &&
    mensaje.toLowerCase().includes("does not exist")
  ) {
    return "Falta la tabla proveedores. Ejecuta node scripts/aplicar-migracion-proveedores.mjs";
  }
  if (mensaje.includes("<") || mensaje.length > 200) {
    return "No se pudo guardar el proveedor. La base no respondió.";
  }
  return mensaje;
}

async function exigirSesion() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return {
      supabase: null,
      error: "Faltan las variables de Supabase.",
    };
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    return { supabase, error: SIN_SESION };
  }
  return { supabase, error: null };
}

export async function listarProductosParaProveedor() {
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase || sesionError) {
    return {
      error: sesionError ?? "Faltan las variables de Supabase.",
      productos: [] as ProductoParaProveedor[],
    };
  }

  const { data, error } = await supabase
    .from("productos")
    .select("id, nombre, codigo, tipo")
    .eq("activo", true)
    .in("tipo", ["insumo", "directo", "preparado", "combo"])
    .order("nombre");

  if (error) {
    return {
      error: mensajeLegible(error.message),
      productos: [] as ProductoParaProveedor[],
    };
  }

  const productos = (data ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    codigo: p.codigo ?? "",
    tipo: p.tipo,
  }));
  productos.sort((a, b) => {
    const peso = (tipo: string) =>
      tipo === "insumo" ? 0 : tipo === "directo" ? 1 : 2;
    const d = peso(a.tipo) - peso(b.tipo);
    return d !== 0 ? d : a.nombre.localeCompare(b.nombre, "es");
  });
  return { error: null, productos };
}

export async function listarProveedores() {
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase || sesionError) {
    return {
      error: sesionError ?? "Faltan las variables de Supabase.",
      proveedores: [] as Proveedor[],
    };
  }

  const [provRes, relRes, prodRes] = await Promise.all([
    supabase
      .from("proveedores")
      .select("id, nombre, contacto_nombre, telefono, correo")
      .order("nombre"),
    supabase.from("producto_proveedores").select("producto_id, proveedor_id"),
    supabase.from("productos").select("id, nombre"),
  ]);

  const error = provRes.error ?? relRes.error ?? prodRes.error;
  if (error) {
    return {
      error: mensajeLegible(error.message),
      proveedores: [] as Proveedor[],
    };
  }

  const nombres = new Map(
    (prodRes.data ?? []).map((p) => [p.id, p.nombre as string]),
  );
  const porProveedor = new Map<string, string[]>();
  for (const fila of relRes.data ?? []) {
    const lista = porProveedor.get(fila.proveedor_id) ?? [];
    lista.push(fila.producto_id);
    porProveedor.set(fila.proveedor_id, lista);
  }

  const proveedores: Proveedor[] = (provRes.data ?? []).map((fila) => {
    const productoIds = porProveedor.get(fila.id) ?? [];
    return {
      id: fila.id,
      nombre: fila.nombre,
      contactoNombre: fila.contacto_nombre ?? "",
      telefono: fila.telefono ?? "",
      correo: fila.correo ?? "",
      productoIds,
      productoNombres: productoIds
        .map((id) => nombres.get(id) ?? "")
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "es")),
    };
  });

  return { error: null, proveedores };
}

async function guardarProductosDeProveedor(
  supabase: NonNullable<ReturnType<typeof getSupabaseBrowser>>,
  proveedorId: string,
  productoIds: string[],
) {
  const unicas = [...new Set(productoIds.filter(Boolean))];
  const { error: borrarError } = await supabase
    .from("producto_proveedores")
    .delete()
    .eq("proveedor_id", proveedorId);
  if (borrarError) return mensajeLegible(borrarError.message);
  if (unicas.length === 0) return null;
  const { error: insertError } = await supabase.from("producto_proveedores").insert(
    unicas.map((productoId) => ({
      producto_id: productoId,
      proveedor_id: proveedorId,
    })),
  );
  if (insertError) return mensajeLegible(insertError.message);
  return null;
}

export async function guardarProveedor(
  datos: DatosProveedorForm,
  id?: string | null,
) {
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase || sesionError) {
    return { error: sesionError ?? "Faltan las variables de Supabase.", id: null };
  }

  const nombre = datos.nombre.trim();
  if (!nombre) {
    return { error: "Escribe el nombre del proveedor.", id: null };
  }

  const fila = {
    nombre,
    contacto_nombre: datos.contactoNombre.trim(),
    telefono: datos.telefono.trim(),
    correo: datos.correo.trim(),
    updated_at: new Date().toISOString(),
  };

  let proveedorId = id ?? null;
  if (proveedorId) {
    const { error } = await supabase
      .from("proveedores")
      .update(fila)
      .eq("id", proveedorId);
    if (error) return { error: mensajeLegible(error.message), id: null };
  } else {
    const { data, error } = await supabase
      .from("proveedores")
      .insert({
        nombre: fila.nombre,
        contacto_nombre: fila.contacto_nombre,
        telefono: fila.telefono,
        correo: fila.correo,
      })
      .select("id")
      .single();
    if (error || !data) {
      return {
        error: mensajeLegible(error?.message ?? "No se pudo crear."),
        id: null,
      };
    }
    proveedorId = data.id;
  }

  const relError = await guardarProductosDeProveedor(
    supabase,
    proveedorId,
    datos.productoIds,
  );
  if (relError) return { error: relError, id: proveedorId };
  return { error: null, id: proveedorId };
}

export async function guardarProveedoresDeProducto(
  productoId: string,
  proveedorIds: string[],
) {
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase || sesionError) {
    return { error: sesionError ?? "Faltan las variables de Supabase." };
  }

  const unicas = [...new Set(proveedorIds.filter(Boolean))];
  const { error: borrarError } = await supabase
    .from("producto_proveedores")
    .delete()
    .eq("producto_id", productoId);
  if (borrarError) return { error: mensajeLegible(borrarError.message) };
  if (unicas.length === 0) return { error: null };
  const { error: insertError } = await supabase.from("producto_proveedores").insert(
    unicas.map((proveedorId) => ({
      producto_id: productoId,
      proveedor_id: proveedorId,
    })),
  );
  if (insertError) return { error: mensajeLegible(insertError.message) };
  return { error: null };
}