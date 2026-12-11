/**
 * Aplica la migración de catálogo/inventario cliente.
 * Uso: node scripts/aplicar-migracion-productos.mjs
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

const REF = "htabmnihtkudaakwkbhz";
const raiz = resolve(import.meta.dirname, "..");

function leerPassword() {
  const env = readFileSync(resolve(raiz, ".env.local"), "utf8");
  const linea = env
    .split("\n")
    .find((l) => l.startsWith("SUPABASE_DB_PASSWORD="));
  if (!linea) {
    throw new Error("Falta SUPABASE_DB_PASSWORD en .env.local");
  }
  return linea.slice("SUPABASE_DB_PASSWORD=".length).trim();
}

const password = leerPassword();
const sql = readFileSync(
  resolve(
    raiz,
    "supabase/migrations/20261209163000_productos_inventario_cliente.sql",
  ),
  "utf8",
);

const urls = [
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-west-2.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres:${encodeURIComponent(password)}@db.${REF}.supabase.co:5432/postgres`,
];

for (const url of urls) {
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    await client.query(sql);
    console.log("Migración aplicada correctamente.");
    process.exit(0);
  } catch (error) {
    console.warn(`Falló con ${url}:`, error.message);
  } finally {
    await client.end().catch(() => {});
  }
}

console.error("No se pudo aplicar la migración con ninguna URL.");
process.exit(1);