import { RequiereSesion } from "@/components/RequiereSesion";
import { DomicilioVista } from "@/components/domicilio/DomicilioVista";

export const metadata = { title: "Domicilios · Trattoria Blue" };

export default function DomicilioPage() {
  return (
    <RequiereSesion>
      <DomicilioVista />
    </RequiereSesion>
  );
}