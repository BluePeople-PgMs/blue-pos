/**
 * Crea proveedores y los liga a insumos y empacados.
 * Uso: node scripts/aplicar-migracion-proveedores.mjs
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
  resolve(raiz, "supabase/migrations/20261218183000_proveedores.sql"),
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
insert into public.proveedores (nombre, contacto_nombre, telefono, correo)
select v.nombre, v.contacto_nombre, v.telefono, v.correo
from (
  values
    ('Lácteos del Norte', 'Mariana Solís', '81 3100 4410', 'pedidos@lacteosdelnorte.mx'),
    ('Harinas Italia', 'Luca Bianchi', '55 2188 9021', 'ventas@harinasitalia.mx'),
    ('Embutidos Roma', 'Teresa Aguilar', '33 1560 7788', 'contacto@embutidosroma.mx'),
    ('Despensa Mediterránea', 'Omar Ríos', '222 140 6633', 'compras@despensamed.mx'),
    ('Bebidas del Valle', 'Paola Méndez', '81 8340 2211', 'hola@bebidasdelvalle.mx')
) as v(nombre, contacto_nombre, telefono, correo)
where not exists (select 1 from public.proveedores limit 1);

insert into public.producto_proveedores (producto_id, proveedor_id)
select p.id, v.id
from (
  select id, row_number() over (order by nombre) as n
  from public.productos
  where activo = true and tipo in ('insumo', 'directo')
) p
join (
  select id, row_number() over (order by nombre) as n,
         count(*) over () as total
  from public.proveedores
) v on ((p.n - 1) % v.total) + 1 = v.n
on conflict do nothing;

insert into public.producto_proveedores (producto_id, proveedor_id)
select p.id, v.id
from (
  select id, row_number() over (order by nombre) as n
  from public.productos
  where activo = true and tipo in ('insumo', 'directo')
) p
join (
  select id, row_number() over (order by nombre) as n,
         count(*) over () as total
  from public.proveedores
) v on (p.n % v.total) + 1 = v.n
where p.n % 3 = 0
on conflict do nothing;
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
    await client.query(sqlSemilla);
    await client.query("commit");
    const { rows: proveedores } = await client.query(`
      select v.nombre, count(pp.producto_id)::int as productos
      from public.proveedores v
      left join public.producto_proveedores pp on pp.proveedor_id = v.id
      group by v.nombre
      order by v.nombre
    `);
    console.log("Migración de proveedores lista.");
    for (const fila of proveedores) {
      console.log(`  ${fila.nombre}: ${fila.productos} productos`);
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