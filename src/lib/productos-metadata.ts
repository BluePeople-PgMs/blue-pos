export const PRODUCTOS_SELECT_BASE =
  "id, nombre, codigo, tipo, precio, activo, categoria_id, unidad_id";

export const PRODUCTOS_SELECT_CON_METADATA =
  `${PRODUCTOS_SELECT_BASE}, descripcion, imagen_url`;

export function faltaColumnasMetadataProductos(mensaje: string) {
  const m = mensaje.toLowerCase();
  return (
    m.includes("does not exist") &&
    (m.includes("descripcion") || m.includes("imagen_url"))
  );
}

export const AVISO_COLUMNAS_METADATA =
  "Faltan columnas descripcion e imagen_url en Supabase. Ejecuta supabase/aplicar-columnas-catalogo.sql en el SQL Editor.";