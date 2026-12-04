import { NextResponse } from "next/server";
import { lineItemsCheckoutDomicilio } from "@/lib/domicilio-stripe-line-items";
import {
  prepararPedidoDomicilioCliente,
  type InputPedidoDomicilioCliente,
} from "@/lib/domicilio";
import { getStripe } from "@/lib/stripe-server";

export async function POST(request: Request) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Falta STRIPE_SECRET_KEY en .env.local" },
      { status: 500 },
    );
  }

  let body: InputPedidoDomicilioCliente;
  try {
    body = (await request.json()) as InputPedidoDomicilioCliente;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const prep = await prepararPedidoDomicilioCliente(body);
  if (prep.error || !prep.lineas || !prep.totales || !prep.lineasCompact) {
    return NextResponse.json(
      { error: prep.error ?? "No se pudo preparar el pedido" },
      { status: 400 },
    );
  }

  const origin =
    request.headers.get("origin")?.replace(/\/$/, "") ?? "http://localhost:3000";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card"],
    line_items: lineItemsCheckoutDomicilio(prep.lineas, prep.totales),
    success_url: `${origin}/pedir/retorno?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pedir?pago=cancelado`,
    metadata: {
      cliente: body.cliente.trim().slice(0, 500),
      telefono: (body.telefono ?? "").trim().slice(0, 50),
      domicilio: body.domicilio.trim().slice(0, 500),
      notas: (body.notas ?? "").trim().slice(0, 500),
      lineas_compact: prep.lineasCompact.slice(0, 500),
    },
  });

  if (!session.url) {
    return NextResponse.json(
      { error: "Stripe no devolvió URL de pago" },
      { status: 500 },
    );
  }

  return NextResponse.json({ url: session.url });
}