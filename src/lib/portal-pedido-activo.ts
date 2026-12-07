export const CLAVE_FOLIO_PORTAL = "portal_ultimo_folio";

export function guardarFolioPortal(folio: string) {
  try {
    sessionStorage.setItem(CLAVE_FOLIO_PORTAL, folio);
    window.dispatchEvent(new CustomEvent("portal-folio-actualizado", { detail: folio }));
  } catch {
    /* ignore */
  }
}

export function leerFolioPortal(): string | null {
  try {
    return sessionStorage.getItem(CLAVE_FOLIO_PORTAL);
  } catch {
    return null;
  }
}