/**
 * Crea existencias_sucursal y copia el stock actual a cada sucursal.
 * Uso: node scripts/aplicar-migracion-existencias-sucursal.mjs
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
  const urlLine = env
    .split("\n")
    .find((l) => l.startsWith("NEXT_PUBLIC_SUPABASE_URL="));
  const url = urlLine?.slice("NEXT_PUBLIC_SUPABASE_URL=".length).trim() ?? "";
  const match = url.match(/https:\/\/([^.]+)\.supabase\.co/);
  if (!match) throw new Error("Revisa NEXT_PUBLIC_SUPABASE_URL");
  return match[1];
}

const sqlMigracion = readFileSync(
  resolve(raiz, "supabase/migrations/20261218180000_existencias_sucursal.sql"),
  "utf8",
);

const password = leerPassword();
const REF = refDesdeEnv();

const urls = [
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-1-us-west-2.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-west-2.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres:${encodeURIComponent(password)}@db.${REF}.supabase.co:5432/postgres`,
];

const sqlSemilla = `
insert into public.existencias_sucursal (producto_id, sucursal_id, cantidad)
select
  p.id,
  s.id,
  greatest(coalesce(e.cantidad, 0), 1)
from public.productos p
cross join public.sucursales s
left join public.existencias e on e.producto_id = p.id
where p.activo = true
  and p.tipo in ('insumo', 'directo')
on conflict (producto_id, sucursal_id) do nothing;
`;

for (const connectionString of urls) {
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  try {
    await client.connect();
    await client.query("begin");
    await client.query(sqlMigracion);
    const sembrado = await client.query(sqlSemilla);
    await client.query("commit");
    const { rows: total } = await client.query(
      "select count(*)::int as n from public.existencias_sucursal",
    );
    const { rows: sucursales } = await client.query(`
      select s.nombre, count(*)::int as insumos
      from public.existencias_sucursal e
      join public.sucursales s on s.id = e.sucursal_id
      where e.cantidad > 0
      group by s.nombre
      order by s.nombre
    `);
    console.log(
      `Migración existencias_sucursal lista. Filas nuevas: ${sembrado.rowCount ?? 0}. Total: ${total[0].n}.`,
    );
    for (const fila of sucursales) {
      console.log(`  ${fila.nombre}: ${fila.insumos} con existencia`);
    }
    await client.end();
    process.exit(0);
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      /* vacío */
    }
    console.warn(error instanceof Error ? error.message : String(error));
    await client.end().catch(() => {});
  }
}

process.exit(1);