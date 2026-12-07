export type PuntoGeo = { lat: number; lng: number };

const RAD = Math.PI / 180;

export function distanciaKm(a: PuntoGeo, b: PuntoGeo): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const lat1 = a.lat * RAD;
  const lat2 = b.lat * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function dentroDeRadio(
  destino: PuntoGeo,
  tienda: PuntoGeo,
  radioKm: number,
): boolean {
  return distanciaKm(tienda, destino) <= radioKm;
}

export function leerConfigTienda(): {
  tienda: PuntoGeo;
  radioKm: number;
} | null {
  const lat = Number(process.env.NEXT_PUBLIC_TIENDA_LAT?.trim());
  const lng = Number(process.env.NEXT_PUBLIC_TIENDA_LNG?.trim());
  const radio = Number(process.env.NEXT_PUBLIC_RADIO_KM?.trim() ?? "8");
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    tienda: { lat, lng },
    radioKm: Number.isFinite(radio) && radio > 0 ? radio : 8,
  };
}

/** Punto en la línea tienda → destino (t de 0 a 1). */
export function interpolarRuta(
  tienda: PuntoGeo,
  destino: PuntoGeo,
  t: number,
): PuntoGeo {
  const k = Math.min(1, Math.max(0, t));
  return {
    lat: tienda.lat + (destino.lat - tienda.lat) * k,
    lng: tienda.lng + (destino.lng - tienda.lng) * k,
  };
}