"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { listarEntregas, type EntregaLista } from "@/lib/entregas";

const MapaEntregas = dynamic(
  () =>
    import("@/components/domicilio/MapaEntregas").then((m) => m.MapaEntregas),
  { ssr: false },
);

export function MapaOperativo() {
  const [entregas, setEntregas] = useState<EntregaLista[]>([]);

  useEffect(() => {
    const cargar = () =>
      void listarEntregas(true).then(({ entregas: lista }) =>
        setEntregas(lista.filter((e) => e.canal !== "mostrador")),
      );
    cargar();
    const id = setInterval(cargar, 5000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="px-4 py-6">
      <h1 className="mb-4 font-serif text-xl font-semibold">Mapa de entregas</h1>
      <MapaEntregas
        altoPx={420}
        entregas={entregas.map((e) => ({
          id: e.id,
          folio: e.folio,
          destino: { lat: e.lat, lng: e.lng },
          estadoEntrega: e.estadoEntrega,
          progresoRuta: e.progresoRuta,
        }))}
      />
    </div>
  );
}