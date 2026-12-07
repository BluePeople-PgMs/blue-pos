import { leerSeguimientoPorFolio } from "@/lib/pedido-domicilio-servidor";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const folio = new URL(request.url).searchParams.get("folio")?.trim();
  if (!folio) {
    return NextResponse.json({ error: "Falta el folio." }, { status: 400 });
  }

  const { error, seguimiento } = await leerSeguimientoPorFolio(folio);
  if (error || !seguimiento) {
    return NextResponse.json({ error: error ?? "No encontrado." }, { status: 404 });
  }

  return NextResponse.json({ seguimiento });
}