import { NextResponse } from "next/server";
import { lineasDesdeCompacto } from "@/lib/domicilio-stripe-line-items";
import { getStripe } from "@/lib/stripe-server";

export async function GET(request: Request) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Falta STRIPE_SECRET_KEY en .env.local" },
      { status: 500 },
    );
  }

  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim();
  if (!sessionId) {
    return NextResponse.json({ error: "Falta session_id" }, { status: 400 });
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid") {
    return NextResponse.json(
      { error: "El pago aún no está confirmado", status: session.payment_status },
      { status: 402 },
    );
  }

  const meta = session.metadata ?? {};
  const lineas = lineasDesdeCompacto(meta.lineas_compact ?? "");

  if (!meta.cliente || !meta.domicilio || !lineas.length) {
    return NextResponse.json(
      { error: "Sesión sin datos del pedido" },
      { status: 400 },
    );
  }

  return NextResponse.json({
    sessionId,
    pedido: {
      cliente: meta.cliente,
      telefono: meta.telefono ?? "",
      domicilio: meta.domicilio,
      notas: meta.notas || undefined,
      lineas,
    },
  });
}