"use client";

import { CENTRO_MAPA_ENTREGA, type PuntoEntrega } from "@/lib/delivery/mapaEntrega";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { Map as LeafletMap } from "leaflet";

export type OrigenUbicacion = "buscando" | "gps" | "predeterminada" | "mapa";

export type VueloMapa = {
  lat: number;
  lng: number;
  zoom?: number;
  seq: number;
};

export type MapaEntregaHandle = {
  irAMiUbicacion: () => void;
};

type LeafletNs = typeof import("leaflet");

function obtenerLeaflet(mod: LeafletNs & { default?: LeafletNs }) {
  return mod.default?.map ? mod.default : mod;
}

export const MapaEntregaInteractivo = forwardRef<
  MapaEntregaHandle,
  {
    vuelo: VueloMapa | null;
    onMoveEnd: (punto: PuntoEntrega) => void;
    onOrigen: (origen: OrigenUbicacion) => void;
  }
>(function MapaEntregaInteractivo({ vuelo, onMoveEnd, onOrigen }, ref) {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const onMoveEndRef = useRef(onMoveEnd);
  const onOrigenRef = useRef(onOrigen);
  const ignorarGps = useRef(false);
  const vueloAplicado = useRef(0);
  const gpsRef = useRef<(forzado: boolean) => void>(() => {});
  const [listo, setListo] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);

  onMoveEndRef.current = onMoveEnd;
  onOrigenRef.current = onOrigen;

  useImperativeHandle(ref, () => ({
    irAMiUbicacion: () => gpsRef.current(true),
  }));

  useEffect(() => {
    const el = contenedorRef.current;
    if (!el) return;
    let cancelado = false;
    let map: LeafletMap | null = null;
    let ajustar: (() => void) | null = null;
    let tarde = 0;

    (async () => {
      const leaflet = obtenerLeaflet(await import("leaflet"));
      if (cancelado || !contenedorRef.current) return;
      const nodo = contenedorRef.current;
      map = leaflet.map(nodo, {
        center: [CENTRO_MAPA_ENTREGA.lat, CENTRO_MAPA_ENTREGA.lng],
        zoom: 14,
        zoomControl: true,
        scrollWheelZoom: true,
      });
      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        })
        .addTo(map);

      map.on("dragstart", () => {
        ignorarGps.current = true;
        setArrastrando(true);
        onOrigenRef.current("mapa");
      });
      map.on("dragend", () => setArrastrando(false));
      map.on("moveend", () => {
        const centro = map?.getCenter();
        if (!centro) return;
        onMoveEndRef.current({ lat: centro.lat, lng: centro.lng });
      });

      mapRef.current = map;
      setListo(true);

      const centro = map.getCenter();
      onMoveEndRef.current({ lat: centro.lat, lng: centro.lng });

      const pedirGps = (forzado: boolean) => {
        if (!navigator.geolocation || !map) {
          onOrigenRef.current("predeterminada");
          return;
        }
        onOrigenRef.current("buscando");
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (cancelado || !map) return;
            if (!forzado && ignorarGps.current) return;
            onOrigenRef.current("gps");
            map.flyTo([pos.coords.latitude, pos.coords.longitude], 17, {
              duration: 0.8,
            });
          },
          () => {
            if (!cancelado) onOrigenRef.current("predeterminada");
          },
          {
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: forzado ? 0 : 60_000,
          },
        );
      };

      gpsRef.current = pedirGps;
      pedirGps(false);

      ajustar = () => map?.invalidateSize();
      tarde = window.setTimeout(ajustar, 250);
      window.addEventListener("resize", ajustar);
    })();

    return () => {
      cancelado = true;
      setListo(false);
      if (ajustar) window.removeEventListener("resize", ajustar);
      window.clearTimeout(tarde);
      map?.remove();
      mapRef.current = null;
      gpsRef.current = () => {};
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!listo || !map || !vuelo || vuelo.seq === vueloAplicado.current) return;
    vueloAplicado.current = vuelo.seq;
    ignorarGps.current = true;
    map.flyTo([vuelo.lat, vuelo.lng], vuelo.zoom ?? Math.max(map.getZoom(), 17), {
      duration: 0.6,
    });
  }, [listo, vuelo]);

  return (
    <div
      className={`delivery-mapa-real${arrastrando ? " is-dragging" : ""}`}
    >
      <link rel="stylesheet" href="/vendor/leaflet/leaflet.css" />
      <div
        ref={contenedorRef}
        className="delivery-mapa-real__lienzo"
        role="application"
        aria-label="Mapa de entrega. Arrastra para mover el pin."
      />
      <span className="delivery-mapa-real__sombra" aria-hidden />
      <span className="delivery-mapa-real__pin" aria-hidden>
        <svg width="32" height="42" viewBox="0 0 32 42">
          <path
            d="M16 40.5C16 40.5 3 24.5 3 15.2a13 13 0 1 1 26 0C29 24.5 16 40.5 16 40.5z"
            fill="#0055ff"
            stroke="#ffffff"
            strokeWidth="2"
          />
          <circle cx="16" cy="15" r="4.5" fill="#ffffff" />
        </svg>
      </span>
      <button
        type="button"
        className="delivery-mapa-real__gps"
        aria-label="Usar mi ubicación"
        onClick={() => gpsRef.current(true)}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
          <circle cx="9" cy="9" r="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M9 1.5v2.2M9 14.3v2.2M1.5 9h2.2M14.3 9h2.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
});
