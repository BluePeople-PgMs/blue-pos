"use client";

import {
  MapaEntregaInteractivo,
  type OrigenUbicacion,
  type VueloMapa,
} from "@/components/delivery/cliente/MapaEntregaInteractivo";
import {
  buscarDirecciones,
  reverseGeocodificar,
  type LugarGeocodificado,
} from "@/lib/delivery/geocodificar";
import {
  CENTRO_MAPA_ENTREGA,
  formatoCoordenadas,
  type PuntoEntrega,
} from "@/lib/delivery/mapaEntrega";
import { useEffect, useRef, useState } from "react";

const PRESETS: { id: string; label: string; punto: PuntoEntrega }[] = [
  {
    id: "uaa",
    label: "UAA Centro Univ.",
    punto: { lat: 21.8815, lng: -102.2938 },
  },
  {
    id: "jardines",
    label: "Fracc. Jardines",
    punto: { lat: 21.887, lng: -102.278 },
  },
  {
    id: "villas",
    label: "Villas del Sol",
    punto: { lat: 21.869, lng: -102.301 },
  },
];

function mensajeOrigen(origen: OrigenUbicacion) {
  switch (origen) {
    case "buscando":
      return "Buscando tu ubicación…";
    case "gps":
      return "Centrado en tu ubicación. Arrastra el mapa para afinar el pin.";
    case "predeterminada":
      return "Ubicación predeterminada: Aguascalientes, Ags. Arrastra el mapa para elegir el punto.";
    default:
      return "Arrastra el mapa: la dirección sigue al pin.";
  }
}

export function SelectorPuntoMapa({
  direccion,
  onDireccionChange,
  value,
  onChange,
}: {
  direccion: string;
  onDireccionChange: (direccion: string) => void;
  value: PuntoEntrega | null;
  onChange: (p: PuntoEntrega) => void;
}) {
  const [vuelo, setVuelo] = useState<VueloMapa | null>(null);
  const [sugerencias, setSugerencias] = useState<LugarGeocodificado[]>([]);
  const [origen, setOrigen] = useState<OrigenUbicacion>("buscando");
  const [buscandoDir, setBuscandoDir] = useState(false);
  const editandoRef = useRef(false);
  const omitirReverse = useRef(false);
  const ultimaDesdeMapa = useRef("");
  const cercaRef = useRef<PuntoEntrega>(CENTRO_MAPA_ENTREGA);
  const direccionRef = useRef(direccion);
  const onDireccionRef = useRef(onDireccionChange);
  const onChangeRef = useRef(onChange);
  const seqRef = useRef(0);

  direccionRef.current = direccion;
  onDireccionRef.current = onDireccionChange;
  onChangeRef.current = onChange;

  function programarDireccion(punto: PuntoEntrega) {
    if (omitirReverse.current) {
      omitirReverse.current = false;
      return;
    }
    if (editandoRef.current) return;
    const seq = ++seqRef.current;
    window.setTimeout(() => {
      if (seq !== seqRef.current || editandoRef.current) return;
      setBuscandoDir(true);
      void reverseGeocodificar(punto)
        .then((lugar) => {
          if (seq !== seqRef.current || editandoRef.current || !lugar?.direccion) {
            return;
          }
          ultimaDesdeMapa.current = lugar.direccion;
          onDireccionRef.current(lugar.direccion);
        })
        .catch(() => {
          /* consulta cancelada o sin red */
        })
        .finally(() => {
          if (seq === seqRef.current) setBuscandoDir(false);
        });
    }, 400);
  }

  function alMoverMapa(punto: PuntoEntrega) {
    cercaRef.current = punto;
    onChangeRef.current(punto);
    programarDireccion(punto);
  }

  function irA(punto: PuntoEntrega, conservarTexto: boolean) {
    editandoRef.current = false;
    setSugerencias([]);
    omitirReverse.current = conservarTexto;
    onChangeRef.current(punto);
    setVuelo({ lat: punto.lat, lng: punto.lng, zoom: 17, seq: Date.now() });
    setOrigen("mapa");
  }

  function elegir(lugar: LugarGeocodificado) {
    editandoRef.current = false;
    ultimaDesdeMapa.current = lugar.direccion;
    onDireccionRef.current(lugar.direccion);
    irA({ lat: lugar.lat, lng: lugar.lng }, true);
  }

  useEffect(() => {
    if (!editandoRef.current) {
      setSugerencias([]);
      return;
    }
    const consulta = direccion.trim();
    if (consulta.length < 3) {
      setSugerencias([]);
      return;
    }
    const ctrl = new AbortController();
    const espera = window.setTimeout(() => {
      void buscarDirecciones(consulta, cercaRef.current, ctrl.signal)
        .then((lista) => {
          if (!ctrl.signal.aborted) setSugerencias(lista);
        })
        .catch(() => {
          /* consulta cancelada */
        });
    }, 350);
    return () => {
      window.clearTimeout(espera);
      ctrl.abort();
    };
  }, [direccion]);

  function alSalirCampo() {
    window.setTimeout(() => {
      if (!editandoRef.current) return;
      const consulta = direccionRef.current.trim();
      editandoRef.current = false;
      setSugerencias([]);
      if (!consulta || consulta === ultimaDesdeMapa.current) {
        programarDireccion(cercaRef.current);
        return;
      }
      void buscarDirecciones(consulta, cercaRef.current).then((lista) => {
        if (editandoRef.current) return;
        const primero = lista[0];
        if (!primero || direccionRef.current.trim() !== consulta) return;
        irA({ lat: primero.lat, lng: primero.lng }, true);
      });
    }, 180);
  }

  const pin = value ?? CENTRO_MAPA_ENTREGA;

  return (
    <div className="delivery-mapa-picker">
      <label className="block text-sm font-medium" htmlFor="direccion-entrega">
        Dirección de entrega
      </label>
      <div className="relative">
        <textarea
          id="direccion-entrega"
          value={direccion}
          rows={2}
          placeholder="Calle, número, colonia…"
          className="mt-1 w-full rounded-xl border border-line bg-background px-3 py-2 text-sm"
          onChange={(e) => {
            editandoRef.current = true;
            onDireccionChange(e.target.value);
          }}
          onBlur={alSalirCampo}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              const primero = sugerencias[0];
              if (primero) elegir(primero);
            }
          }}
        />
        {sugerencias.length > 0 ? (
          <ul className="delivery-sugerencias" role="listbox">
            {sugerencias.map((lugar) => (
              <li key={lugar.id}>
                <button
                  type="button"
                  role="option"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    elegir(lugar);
                  }}
                >
                  {lugar.direccion}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-muted">
        {buscandoDir ? "Actualizando dirección…" : mensajeOrigen(origen)}
      </p>

      <MapaEntregaInteractivo
        vuelo={vuelo}
        onMoveEnd={alMoverMapa}
        onOrigen={setOrigen}
      />

      <p className="mt-2 font-mono text-xs text-muted">{formatoCoordenadas(pin)}</p>

      <div className="mt-2 flex flex-wrap gap-2">
        {PRESETS.map((pr) => (
          <button
            key={pr.id}
            type="button"
            className="rounded-full border border-line bg-card px-2.5 py-1 text-xs font-medium"
            onClick={() => irA(pr.punto, false)}
          >
            {pr.label}
          </button>
        ))}
      </div>
    </div>
  );
}
