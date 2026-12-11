/**
 * Aplica la migración de pedidos cliente leyendo SUPABASE_DB_PASSWORD de .env.local.
 * Uso: node scripts/aplicar-migracion-cliente.mjs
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
    "supabase/migrations/20261202143000_cliente_pedidos_domicilio.sql",
  ),
  "utf8",
);

const urls = [
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-1-us-west-2.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-east-1.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-east-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-west-1.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-west-2.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-sa-east-1.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres:${encodeURIComponent(password)}@db.${REF}.supabase.co:5432/postgres`,
];

for (const connectionString of urls) {
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  const etiqueta = connectionString.replace(/:([^:@]+)@/, ":***@");
  try {
    await client.connect();
    await client.query("begin");
    await client.query(sql);
    await client.query("commit");
    console.log("Migración aplicada correctamente.");
    console.log(`Conexión: ${etiqueta}`);
    await client.end();
    process.exit(0);
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      /* vacío */
    }
    const mensaje = error instanceof Error ? error.message : String(error);
    console.error(`No conectó: ${etiqueta}`);
    console.error(`  → ${mensaje.slice(0, 200)}`);
    try {
      await client.end();
    } catch {
      /* vacío */
    }
  }
}

console.error(
  "Ninguna ruta de conexión funcionó. En el panel de Supabase → Database → Connection string, copia el host del pooler (Session) y vuelve a intentar, o pega el SQL en SQL Editor.",
);
process.exit(1);