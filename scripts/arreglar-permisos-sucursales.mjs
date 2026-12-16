/**
 * Otorga permisos a la API de Supabase sobre public.sucursales (la tabla ya existe).
 * Uso: node scripts/arreglar-permisos-sucursales.mjs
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
  if (!match) throw new Error("Revisa NEXT_PUBLIC_SUPABASE_URL");
  return match[1];
}

const sql = `
grant select, insert, update, delete on table public.sucursales to authenticated;
grant select, insert, update, delete on table public.sucursales to service_role;
grant select on table public.sucursales to anon;
notify pgrst, 'reload schema';
`;

const password = leerPassword();
const REF = refDesdeEnv();

const urls = [
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-1-us-west-2.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-west-2.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres:${encodeURIComponent(password)}@db.${REF}.supabase.co:5432/postgres`,
];

for (const connectionString of urls) {
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  try {
    await client.connect();
    await client.query(sql);
    const { rows } = await client.query(
      "select count(*)::int as total from public.sucursales",
    );
    console.log("Permisos de sucursales listos.");
    console.log(`Sucursales en la base: ${rows[0].total}`);
    await client.end();
    process.exit(0);
  } catch (error) {
    console.warn(error instanceof Error ? error.message : String(error));
    await client.end().catch(() => {});
  }
}

process.exit(1);