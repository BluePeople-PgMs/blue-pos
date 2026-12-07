import { RequiereAdministrador } from "@/components/RequiereAdministrador";
import { RequiereSesion } from "@/components/RequiereSesion";
import { RepartoVista } from "@/components/domicilio/RepartoVista";

export const metadata = { title: "Reparto · Trattoria Blue" };

export default function RepartoPage() {
  return (
    <RequiereSesion>
      <RequiereAdministrador>
        <RepartoVista />
      </RequiereAdministrador>
    </RequiereSesion>
  );
}