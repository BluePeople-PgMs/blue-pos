import type Stripe from "stripe";
import type { LineaAlmacenada } from "@/lib/domicilio-local";
import type { TotalesDomicilio } from "@/lib/domicilio-totales";
import { mxnACentavos } from "@/lib/stripe-server";

export function lineItemsCheckoutDomicilio(
  lineas: LineaAlmacenada[],
  totales: TotalesDomicilio,
): Stripe.Checkout.SessionCreateParams.LineItem[] {
  const productos: Stripe.Checkout.SessionCreateParams.LineItem[] = lineas.map(
    (l) => ({
      quantity: l.cantidad,
      price_data: {
        currency: "mxn",
        unit_amount: mxnACentavos(l.precioUnitario),
        product_data: {
          name: l.productoNombre.slice(0, 120),
        },
      },
    }),
  );

  return [
    ...productos,
    {
      quantity: 1,
      price_data: {
        currency: "mxn",
        unit_amount: mxnACentavos(totales.iva),
        product_data: { name: "IVA (16 %)" },
      },
    },
    {
      quantity: 1,
      price_data: {
        currency: "mxn",
        unit_amount: mxnACentavos(totales.comisionEntrega),
        product_data: { name: "Entrega a domicilio" },
      },
    },
  ];
}

export function lineasDesdeCompacto(texto: string): { producto_id: string; cantidad: number }[] {
  if (!texto.trim()) return [];
  return texto.split(",").map((par) => {
    const [id, qty] = par.split(":");
    return {
      producto_id: id ?? "",
      cantidad: Math.max(1, Math.trunc(Number(qty))),
    };
  });
}