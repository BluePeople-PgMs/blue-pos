import Stripe from "stripe";

let stripe: Stripe | null | undefined;

export function getStripe(): Stripe | null {
  if (stripe !== undefined) return stripe;

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    stripe = null;
    return null;
  }

  stripe = new Stripe(key);
  return stripe;
}

/** Pesos MXN → centavos (unidad mínima en Stripe para MXN). */
export function mxnACentavos(mxn: number) {
  return Math.round(mxn * 100);
}