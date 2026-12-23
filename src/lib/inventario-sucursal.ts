import { getSupabaseBrowser } from "@/lib/supabase";
import type { ProductoInventario } from "@/lib/inventario";
import type { Sucursal } from "@/lib/sucursales";
import { listarSucursales } from "@/lib/sucursales";

const SIN_SESION =
  "La sesión no autoriza la base. Entra de nuevo en /login con correo y contraseña.";

export type ProductoEnSucursal = ProductoInventario & {
  sucursalId: string;
};

function mensajeLegible(mensaje: string) {
  if (
    mensaje.toLowerCase().includes("permission") ||
    mensaje.toLowerCase().includes("jwt") ||
    mensaje.toLowerCase().includes("row-level")
  ) {
    return SIN_SESION;
  }
  if (
    mensaje.toLowerCase().includes("existencias_sucursal") &&
    mensaje.toLowerCase().includes("does not exist")
  ) {
    return "Falta la tabla existencias_sucursal. Ejecuta node scripts/aplicar-migracion-existencias-sucursal.mjs";
  }
  return mensaje;
}

export async function leerInventarioPorSucursal() {
  const { error: errSuc, sucursales } = await listarSucursales();
  if (errSuc) {
    return {
      error: errSuc,
      sucursales: [] as Sucursal[],
      productos: [] as ProductoEnSucursal[],
    };
  }

  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return {
      error: "Faltan las variables de Supabase.",
      sucursales,
      productos: [] as ProductoEnSucursal[],
    };
  }

  const { data: sesionData } = await supabase.auth.getSession();
  if (!sesionData.session) {
    return {
      error: SIN_SESION,
      sucursales,
      productos: [] as ProductoEnSucursal[],
    };
  }

  const [productosRes, categoriasRes, unidadesRes, existenciasRes] =
    await Promise.all([
      supabase
        .from("productos")
        .select("id, nombre, codigo, tipo, categoria_id, unidad_id")
        .eq("activo", true)
        .in("tipo", ["insumo", "directo"]),
      supabase.from("categorias").select("id, nombre, orden"),
      supabase.from("unidades").select("id, nombre, abreviatura"),
      supabase
        .from("existencias_sucursal")
        .select("producto_id, sucursal_id, cantidad"),
    ]);

  const error =
    productosRes.error ??
    categoriasRes.error ??
    unidadesRes.error ??
    existenciasRes.error;
  if (error) {
    return {
      error: mensajeLegible(error.message),
      sucursales,
      productos: [] as ProductoEnSucursal[],
    };
  }

  const categorias = new Map(
    (categoriasRes.data ?? []).map((c) => [c.id, c]),
  );
  const unidades = new Map((unidadesRes.data ?? []).map((u) => [u.id, u]));
  const catalogo = new Map(
    (productosRes.data ?? []).map((p) => {
      const categoria = p.categoria_id
        ? categorias.get(p.categoria_id)
        : undefined;
      const unidad = p.unidad_id ? unidades.get(p.unidad_id) : undefined;
      return [
        p.id,
        {
          id: p.id,
          nombre: p.nombre,
          codigo: p.codigo ?? "",
          tipo: p.tipo,
          categoria: categoria?.nombre ?? "Sin categoría",
          orden: categoria?.orden ?? 999,
          unidad: unidad?.abreviatura ?? unidad?.nombre ?? "",
        },
      ] as const;
    }),
  );

  const productos: ProductoEnSucursal[] = [];
  for (const fila of existenciasRes.data ?? []) {
    const base = catalogo.get(fila.producto_id);
    if (!base) continue;
    productos.push({
      ...base,
      sucursalId: fila.sucursal_id,
      existencia: Number(fila.cantidad),
    });
  }

  productos.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return { error: null, sucursales, productos };
}