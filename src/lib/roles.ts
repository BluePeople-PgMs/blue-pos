export type RolSistema = "cajero" | "administrador";

export const ROL_PREDETERMINADO: RolSistema = "cajero";

export function etiquetaRol(rol: RolSistema) {
  if (rol === "administrador") return "Administrador";
  return "Cajero";
}

export function esRolSistema(valor: string): valor is RolSistema {
  return valor === "cajero" || valor === "administrador";
}

/** Rutas que cualquier rol con sesión puede abrir. */
const RUTAS_CAJERO = new Set([
  "/",
  "/login",
  "/ventas",
  "/domicilio",
  "/catalogos",
  "/catalogos/comidas",
  "/catalogos/productos",
]);

const RUTAS_SOLO_ADMIN = new Set(["/admin/catalogo"]);

/** Flujo público del cliente (sin menú del punto de venta). */
export function esRutaPedidoCliente(pathname: string) {
  return pathname.startsWith("/pedir") || pathname.startsWith("/seguimiento");
}

export function rutaPermitida(rol: RolSistema, pathname: string) {
  if (esRutaPedidoCliente(pathname)) {
    return true;
  }
  if (RUTAS_SOLO_ADMIN.has(pathname)) {
    return rol === "administrador";
  }
  if (rol === "administrador") return true;
  if (RUTAS_CAJERO.has(pathname)) return true;
  return pathname.startsWith("/catalogos/");
}

export function menuVisibleParaRol(
  rol: RolSistema,
  rolesPermitidos: RolSistema[] | undefined,
) {
  if (!rolesPermitidos || rolesPermitidos.length === 0) return true;
  return rolesPermitidos.includes(rol);
}