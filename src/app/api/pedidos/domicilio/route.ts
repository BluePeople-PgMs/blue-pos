import { ipDesdeRequest, rateLimitPedido } from "@/lib/api-rate-limit";
import { leerUsuarioPortalOpcional } from "@/lib/auth-portal-servidor";
import { parsearCuerpoPedido } from "@/lib/pedido-api-cuerpo";
import { crearPedidoDomicilioServidor } from "@/lib/pedido-domicilio-servidor";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const ip = ipDesdeRequest(request);
  if (!rateLimitPedido(ip)) {
    return NextResponse.json(
      { error: "Demasiados pedidos; espera un minuto." },
      { status: 429 },
    );
  }

  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const datos = parsearCuerpoPedido(
    (cuerpo ?? {}) as Parameters<typeof parsearCuerpoPedido>[0],
  );

  const { user } = await leerUsuarioPortalOpcional(request);
  if (user) {
    datos.clienteUsuarioId = user.id;
  }

  const resultado = await crearPedidoDomicilioServidor(datos);

  if (resultado.error || !resultado.folio) {
    return NextResponse.json(
      { error: resultado.error ?? "No se pudo crear el pedido." },
      { status: 400 },
    );
  }

  return NextResponse.json({ folio: resultado.folio });
}