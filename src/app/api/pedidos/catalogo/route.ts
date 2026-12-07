import { catalogoPedidoPublico } from "@/lib/pedido-domicilio-servidor";
import { NextResponse } from "next/server";

export async function GET() {
  const { error, productos } = await catalogoPedidoPublico();
  if (error) {
    return NextResponse.json({ error, productos: [] }, { status: 500 });
  }
  return NextResponse.json({ productos });
}