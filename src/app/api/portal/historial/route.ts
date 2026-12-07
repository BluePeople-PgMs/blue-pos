import { leerUsuarioPortalRequest } from "@/lib/auth-portal-servidor";
import { historialPedidosPortal } from "@/lib/portal-historial-servidor";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { user, error: authError } = await leerUsuarioPortalRequest(request);
  if (authError || !user) {
    return NextResponse.json(
      { error: authError ?? "Inicia sesión para ver tu historial." },
      { status: 401 },
    );
  }

  const resultado = await historialPedidosPortal(user.id);
  if (resultado.error) {
    return NextResponse.json({ error: resultado.error }, { status: 500 });
  }

  return NextResponse.json({ pedidos: resultado.pedidos });
}