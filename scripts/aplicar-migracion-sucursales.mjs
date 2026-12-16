/**
 * Crea la tabla sucursales y sembra 5 locales de demo.
 * Uso: node scripts/aplicar-migracion-sucursales.mjs
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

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

function refDesdeEnv() {
  const env = readFileSync(resolve(raiz, ".env.local"), "utf8");
  const urlLine = env.split("\n").find((l) => l.startsWith("NEXT_PUBLIC_SUPABASE_URL="));
  const url = urlLine?.slice("NEXT_PUBLIC_SUPABASE_URL=".length).trim() ?? "";
  const match = url.match(/https:\/\/([^.]+)\.supabase\.co/);
  if (!match) {
    throw new Error("Revisa NEXT_PUBLIC_SUPABASE_URL en .env.local");
  }
  return match[1];
}

const password = leerPassword();
const REF = refDesdeEnv();
const sql = readFileSync(
  resolve(raiz, "supabase/migrations/20261216183000_sucursales.sql"),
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
    const { rows } = await client.query(
      "select count(*)::int as total from public.sucursales",
    );
    console.log("Migración de sucursales aplicada correctamente.");
    console.log(`Conexión: ${etiqueta}`);
    console.log(`Sucursales en la base: ${rows[0].total}`);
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
    console.error(`  → ${mensaje.slice(0, 240)}`);
    try {
      await client.end();
    } catch {
      /* vacío */
    }
  }
}

console.error(
  "Ninguna ruta de conexión funcionó. Pega el SQL de supabase/migrations/20261216183000_sucursales.sql en Supabase → SQL Editor.",
);
process.exit(1);