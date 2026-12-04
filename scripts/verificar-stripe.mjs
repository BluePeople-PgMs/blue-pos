/**
 * Comprueba que STRIPE_SECRET_KEY (sandbox / prueba) está en .env.local y es válida.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";

function loadStripeSecret() {
  if (process.env.STRIPE_SECRET_KEY?.trim()) {
    return process.env.STRIPE_SECRET_KEY.trim();
  }
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split("\n")) {
      const m = line.match(/^STRIPE_SECRET_KEY=(.+)$/);
      if (m) return m[1].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    // sin .env.local
  }
  return null;
}

const key = loadStripeSecret();
if (!key) {
  console.error(
    "Falta STRIPE_SECRET_KEY. Añádela a .env.local (clave secreta de prueba sk_test_…).",
  );
  process.exit(1);
}

if (!key.startsWith("sk_test_")) {
  console.warn(
    "Aviso: la clave no empieza con sk_test_. Para sandbox usa la clave de prueba, no la live (sk_live_).",
  );
}

const stripe = new Stripe(key);
const balance = await stripe.balance.retrieve();
console.log("Stripe OK — cuenta de prueba conectada.");
console.log(
  "Saldo disponible (MXN):",
  balance.available.find((b) => b.currency === "mxn")?.amount ?? "(sin MXN en balance)",
);
console.log(
  "Documentación de prueba: https://docs.stripe.com/testing#cards",
);