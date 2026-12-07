import { RequiereSesion } from "@/components/RequiereSesion";
import { MapaOperativo } from "@/components/domicilio/MapaOperativo";

export const metadata = { title: "Mapa domicilios · Trattoria Blue" };

export default function MapaDomicilioPage() {
  return (
    <RequiereSesion>
      <MapaOperativo />
    </RequiereSesion>
  );
}