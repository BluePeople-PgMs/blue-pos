import { PortalClienteShell } from "@/components/domicilio/PortalClienteShell";
import { SeguimientoPedido } from "@/components/domicilio/SeguimientoPedido";

type Props = { params: Promise<{ folio: string }> };

export const metadata = {
  title: "Seguimiento · Trattoria Blue",
};

export default async function OrdenSeguimientoPage({ params }: Props) {
  const { folio } = await params;
  return (
    <PortalClienteShell>
      <SeguimientoPedido folio={decodeURIComponent(folio)} />
    </PortalClienteShell>
  );
}