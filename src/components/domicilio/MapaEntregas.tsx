"use client";

import { useEffect, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { interpolarRuta, leerConfigTienda, type PuntoGeo } from "@/lib/geo";
import "leaflet/dist/leaflet.css";

export type MarcadorEntrega = {
  id: string;
  folio?: string | null;
  destino: PuntoGeo;
  estadoEntrega: string;
  progresoRuta: number;
};

type Props = {
  entregas: MarcadorEntrega[];
  className?: string;
  altoPx?: number;
  soloLectura?: boolean;
};

const iconTienda = L.icon({
  iconUrl:
    "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const iconDestino = L.icon({
  iconUrl:
    "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const iconRepartidor = L.divIcon({
  className: "",
  html: `<img src="/entregas/repartidor-moto.svg" width="48" height="48" alt="" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,.35));" />`,
  iconSize: [48, 48],
  iconAnchor: [24, 44],
});

function Centrar({ centro }: { centro: PuntoGeo }) {
  const map = useMap();
  useEffect(() => {
    map.setView([centro.lat, centro.lng], map.getZoom());
  }, [centro, map]);
  return null;
}

export function MapaEntregas({
  entregas,
  className = "",
  altoPx = 360,
  soloLectura = false,
}: Props) {
  const config = leerConfigTienda();

  const centro = useMemo(() => {
    if (config) return config.tienda;
    if (entregas[0]) return entregas[0].destino;
    return { lat: 25.6866, lng: -100.3161 };
  }, [config, entregas]);

  if (typeof window === "undefined") {
    return (
      <div
        className={`rounded-xl border border-line bg-background ${className}`}
        style={{ height: altoPx }}
      />
    );
  }

  return (
    <div
      className={`overflow-hidden rounded-xl border border-line ${className}`}
      style={{ height: altoPx }}
    >
      <MapContainer
        center={[centro.lat, centro.lng]}
        zoom={13}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom={!soloLectura}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Centrar centro={centro} />
        {config ? (
          <Marker position={[config.tienda.lat, config.tienda.lng]} icon={iconTienda}>
            <Popup>Trattoria Blue</Popup>
          </Marker>
        ) : null}
        {entregas.map((e) => {
          const enRuta = e.estadoEntrega === "en_ruta" && config;
          const posicion = enRuta
            ? interpolarRuta(config.tienda, e.destino, e.progresoRuta)
            : e.destino;
          return (
            <span key={e.id}>
              <Marker
                position={[e.destino.lat, e.destino.lng]}
                icon={iconDestino}
              >
                <Popup>
                  {e.folio ? `Folio ${e.folio}` : "Entrega"} · {e.estadoEntrega}
                </Popup>
              </Marker>
              {enRuta ? (
                <Marker
                  position={[posicion.lat, posicion.lng]}
                  icon={iconRepartidor}
                  zIndexOffset={500}
                >
                  <Popup>En camino</Popup>
                </Marker>
              ) : null}
            </span>
          );
        })}
      </MapContainer>
    </div>
  );
}