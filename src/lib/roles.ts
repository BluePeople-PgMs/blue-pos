export type RolSistema = "cajero" | "administrador";

export const ROL_PREDETERMINADO: RolSistema = "cajero";

export const RUTA_PORTAL_CLIENTE = "/orden";

export function etiquetaRol(rol: RolSistema) {
  if (rol === "administrador") return "Administrador";
  return "Cajero";
}

export function esRolSistema(valor: string): valor is RolSistema {
  return valor === "cajero" || valor === "administrador";
}

export function esRutaPortalCliente(pathname: string) {
  return (
    pathname === RUTA_PORTAL_CLIENTE ||
    pathname.startsWith(`${RUTA_PORTAL_CLIENTE}/`) ||
    pathname === "/pedir" ||
    pathname.startsWith("/pedir/")
  );
}

/** Rutas que cualquier rol con sesión puede abrir. */
const RUTAS_CAJERO = new Set([
  "/",
  "/login",
  "/ventas",
  "/catalogos",
  "/catalogos/comidas",
  "/catalogos/productos",
  "/domicilio",
  "/domicilio/mapa",
  "/reparto",
]);

export function rutaPermitida(rol: RolSistema, pathname: string) {
  if (esRutaPortalCliente(pathname)) return true;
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