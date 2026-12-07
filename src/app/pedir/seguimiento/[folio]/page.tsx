import { redirect } from "next/navigation";
import { RUTA_PORTAL_CLIENTE } from "@/lib/roles";

type Props = { params: Promise<{ folio: string }> };

export default async function PedirSeguimientoLegacy({ params }: Props) {
  const { folio } = await params;
  redirect(`${RUTA_PORTAL_CLIENTE}/seguimiento/${encodeURIComponent(folio)}`);
}