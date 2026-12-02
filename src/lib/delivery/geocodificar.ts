import { CENTRO_MAPA_ENTREGA, type PuntoEntrega } from "@/lib/delivery/mapaEntrega";

export type LugarGeocodificado = {
  id: string;
  lat: number;
  lng: number;
  direccion: string;
};

type NominatimAddress = {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
};

type NominatimLugar = {
  place_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    locality?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
};

const cacheReverse = new Map<string, LugarGeocodificado>();

function clavePunto(p: PuntoEntrega) {
  return `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
}

function normalizar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^municipio de /, "")
    .trim();
}

function mismoLugar(a: string, b: string) {
  return normalizar(a) === normalizar(b);
}

function unirPartes(partes: Array<string | undefined | null>) {
  const salida: string[] = [];
  for (const raw of partes) {
    const parte = raw?.replace(/\s+/g, " ").trim();
    if (!parte) continue;
    if (salida.some((existente) => mismoLugar(existente, parte))) continue;
    salida.push(parte);
  }
  return salida.join(", ");
}

function acortarDisplay(display: string) {
  const partes = display
    .split(",")
    .map((parte) => parte.trim())
    .filter((parte) => parte && !/^\d{4,5}$/.test(parte));
  return unirPartes(partes.slice(0, 4));
}

export function direccionDesdeNominatim(
  address: NominatimAddress,
  name?: string,
) {
  const calle = [
    address.house_number,
    address.road || address.pedestrian || address.footway,
  ]
    .filter(Boolean)
    .join(" ");
  const poi =
    name && !mismoLugar(name, calle) && !mismoLugar(name, address.road ?? "")
      ? name
      : "";
  const linea = poi && calle ? `${poi}, ${calle}` : poi || calle;
  const colonia = address.neighbourhood || address.suburb || address.quarter;
  const ciudad =
    address.city || address.town || address.village || address.municipality;
  const estado =
    address.state && ciudad && mismoLugar(address.state, ciudad)
      ? ""
      : address.state;
  const armada = unirPartes([linea, colonia, ciudad, estado, address.country]);
  return armada;
}

function lugarDesdeNominatim(item: NominatimLugar): LugarGeocodificado | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const direccion = item.address
    ? direccionDesdeNominatim(item.address, item.name)
    : "";
  return {
    id: String(item.place_id ?? `${lat},${lng}`),
    lat,
    lng,
    direccion: direccion || acortarDisplay(item.display_name ?? ""),
  };
}

function direccionDesdePhoton(props: NonNullable<PhotonFeature["properties"]>) {
  const calle = [props.housenumber, props.street].filter(Boolean).join(" ");
  const poi =
    props.name && !mismoLugar(props.name, calle) && !mismoLugar(props.name, props.street ?? "")
      ? props.name
      : "";
  const linea = poi && calle ? `${poi}, ${calle}` : poi || calle;
  const ciudad = props.city || props.county;
  const estado =
    props.state && ciudad && mismoLugar(props.state, ciudad) ? "" : props.state;
  return unirPartes([
    linea,
    props.district || props.locality,
    ciudad,
    estado,
    props.country,
  ]);
}

function esAbort(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

async function nominatimReverse(
  punto: PuntoEntrega,
  signal?: AbortSignal,
): Promise<LugarGeocodificado | null> {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(punto.lat),
    lon: String(punto.lng),
    "accept-language": "es",
    zoom: "18",
    addressdetails: "1",
  });
  const respuesta = await fetch(
    `https://nominatim.openstreetmap.org/reverse?${params}`,
    { signal, headers: { Accept: "application/json" } },
  );
  if (!respuesta.ok) return null;
  const data = (await respuesta.json()) as NominatimLugar;
  return lugarDesdeNominatim(data);
}

async function photonReverse(
  punto: PuntoEntrega,
  signal?: AbortSignal,
): Promise<LugarGeocodificado | null> {
  const params = new URLSearchParams({
    lat: String(punto.lat),
    lon: String(punto.lng),
  });
  const respuesta = await fetch(`https://photon.komoot.io/reverse?${params}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!respuesta.ok) return null;
  const data = (await respuesta.json()) as { features?: PhotonFeature[] };
  const feature = data.features?.[0];
  const coords = feature?.geometry?.coordinates;
  if (!feature?.properties || !coords) return null;
  return {
    id: String(feature.properties.osm_id ?? `${coords[1]},${coords[0]}`),
    lat: coords[1],
    lng: coords[0],
    direccion: direccionDesdePhoton(feature.properties),
  };
}

export async function reverseGeocodificar(
  punto: PuntoEntrega,
  signal?: AbortSignal,
): Promise<LugarGeocodificado | null> {
  const clave = clavePunto(punto);
  const cacheado = cacheReverse.get(clave);
  if (cacheado) return cacheado;

  try {
    const lugar =
      (await nominatimReverse(punto, signal)) ??
      (await photonReverse(punto, signal));
    if (lugar?.direccion) {
      cacheReverse.set(clave, { ...lugar, lat: punto.lat, lng: punto.lng });
      if (cacheReverse.size > 80) {
        const primera = cacheReverse.keys().next().value;
        if (primera) cacheReverse.delete(primera);
      }
      return { ...lugar, lat: punto.lat, lng: punto.lng };
    }
    return lugar;
  } catch (error) {
    if (esAbort(error)) throw error;
    return null;
  }
}

async function nominatimBuscar(
  consulta: string,
  signal: AbortSignal | undefined,
  viewbox?: string,
): Promise<LugarGeocodificado[] | null> {
  const params = new URLSearchParams({
    format: "jsonv2",
    q: consulta,
    limit: "5",
    "accept-language": "es",
    addressdetails: "1",
  });
  if (viewbox) {
    params.set("viewbox", viewbox);
    params.set("bounded", "1");
  }
  const respuesta = await fetch(
    `https://nominatim.openstreetmap.org/search?${params}`,
    { signal, headers: { Accept: "application/json" } },
  );
  if (!respuesta.ok) return null;
  const data = (await respuesta.json()) as NominatimLugar[];
  return data
    .map(lugarDesdeNominatim)
    .filter((lugar): lugar is LugarGeocodificado => lugar != null && lugar.direccion.length > 0);
}

async function photonBuscar(
  consulta: string,
  cerca: PuntoEntrega,
  signal?: AbortSignal,
): Promise<LugarGeocodificado[]> {
  const bbox = [
    cerca.lng - 0.22,
    cerca.lat - 0.18,
    cerca.lng + 0.22,
    cerca.lat + 0.18,
  ].join(",");
  const params = new URLSearchParams({
    q: consulta,
    lat: String(cerca.lat),
    lon: String(cerca.lng),
    bbox,
    limit: "5",
  });
  const respuesta = await fetch(`https://photon.komoot.io/api/?${params}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!respuesta.ok) return [];
  const data = (await respuesta.json()) as { features?: PhotonFeature[] };
  const lugares: LugarGeocodificado[] = [];
  for (const feature of data.features ?? []) {
    const coords = feature.geometry?.coordinates;
    if (!feature.properties || !coords) continue;
    const direccion = direccionDesdePhoton(feature.properties);
    if (!direccion) continue;
    lugares.push({
      id: String(feature.properties.osm_id ?? `${coords[1]},${coords[0]}`),
      lat: coords[1],
      lng: coords[0],
      direccion,
    });
  }
  return lugares;
}

function distanciaKm(a: PuntoEntrega, b: PuntoEntrega) {
  const aLat = (a.lat * Math.PI) / 180;
  const bLat = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(aLat) * Math.cos(bLat) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function sinRepetidos(lugares: LugarGeocodificado[]) {
  const vistos = new Set<string>();
  return lugares.filter((lugar) => {
    const clave = lugar.direccion.toLowerCase();
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

export async function buscarDirecciones(
  consulta: string,
  cerca: PuntoEntrega,
  signal?: AbortSignal,
): Promise<LugarGeocodificado[]> {
  const q = consulta.trim();
  if (q.length < 3) return [];

  const viewbox = [
    cerca.lng - 0.22,
    cerca.lat + 0.18,
    cerca.lng + 0.22,
    cerca.lat - 0.18,
  ].join(",");

  try {
    const locales = await nominatimBuscar(q, signal, viewbox);
    if (locales && locales.length > 0) return sinRepetidos(locales).slice(0, 5);

    const cercaDeAgs = distanciaKm(cerca, CENTRO_MAPA_ENTREGA) < 40;
    const yaMencionaAgs = /aguascalientes/i.test(q);
    if (locales && cercaDeAgs && !yaMencionaAgs) {
      const enCiudad = await nominatimBuscar(
        `${q}, Aguascalientes, México`,
        signal,
      );
      if (enCiudad && enCiudad.length > 0) return sinRepetidos(enCiudad).slice(0, 5);
    }

    if (locales) {
      const globales = await nominatimBuscar(q, signal);
      if (globales && globales.length > 0) return sinRepetidos(globales).slice(0, 5);
    }

    return sinRepetidos(await photonBuscar(q, cerca, signal)).slice(0, 5);
  } catch (error) {
    if (esAbort(error)) throw error;
    try {
      return sinRepetidos(await photonBuscar(q, cerca, signal)).slice(0, 5);
    } catch (fallback) {
      if (esAbort(fallback)) throw fallback;
      return [];
    }
  }
}
