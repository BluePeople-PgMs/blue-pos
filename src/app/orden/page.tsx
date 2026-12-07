import { PortalClienteShell } from "@/components/domicilio/PortalClienteShell";
import { PortalPedir } from "@/components/domicilio/PortalPedir";

export const metadata = {
  title: "Orden en línea · Trattoria Blue",
  description: "Pide a domicilio sin crear cuenta.",
};

export default function OrdenPage() {
  return (
    <PortalClienteShell>
      <PortalPedir />
    </PortalClienteShell>
  );
}