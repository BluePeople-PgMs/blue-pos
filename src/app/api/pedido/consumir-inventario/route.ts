import { NextResponse } from "next/server";
import { lineasDesdeCompacto } from "@/lib/domicilio-stripe-line-items";
import { consumirInventarioPedidoRpc } from "@/lib/inventario-rpc";
import { getStripe } from "@/lib/stripe-server";

export async function POST(request: Request) {
  let body: { session_id?: string; lineas?: { producto_id: string; cantidad: number }[] };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Falta STRIPE_SECRET_KEY en .env.local" },
      { status: 500 },
    );
  }

  const sessionId = body.session_id?.trim();
  if (!sessionId) {
    return NextResponse.json({ error: "Falta session_id" }, { status: 400 });
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid") {
    return NextResponse.json(
      { error: "El pago aún no está confirmado" },
      { status: 402 },
    );
  }

  const meta = session.metadata ?? {};
  const lineas =
    body.lineas ??
    lineasDesdeCompacto(meta.lineas_compact ?? "").map((l) => ({
      producto_id: l.producto_id,
      cantidad: l.cantidad,
    }));

  if (!lineas.length) {
    return NextResponse.json({ error: "Sin líneas de pedido" }, { status: 400 });
  }

  const r = await consumirInventarioPedidoRpc(
    `stripe:${sessionId}`,
    lineas,
    `Pedido pagado Stripe ${sessionId.slice(0, 20)}`,
    { servidor: true },
  );

  if (r.error) {
    return NextResponse.json({ error: r.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}