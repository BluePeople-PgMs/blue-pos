/**
 * Marca un usuario como administrador en perfiles.rol.
 * Primero créalo en /login → Crear cuenta.
 * Uso: node scripts/promover-administrador.mjs correo@ejemplo.com
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

const raiz = resolve(import.meta.dirname, "..");
const email = process.argv[2]?.trim();

if (!email || !email.includes("@")) {
  console.error("Uso: node scripts/promover-administrador.mjs correo@ejemplo.com");
  process.exit(1);
}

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
  return match?.[1] ?? "htabmnihtkudaakwkbhz";
}

const password = leerPassword();
const REF = refDesdeEnv();

const urls = [
  `postgresql://postgres:${encodeURIComponent(password)}@db.${REF}.supabase.co:5432/postgres`,
  `postgresql://postgres.${REF}:${encodeURIComponent(password)}@aws-0-us-west-2.pooler.supabase.com:5432/postgres`,
];

const sql = `
update public.perfiles p
set rol = 'administrador'
from auth.users u
where p.id = u.id
  and lower(u.email) = lower($1)
returning p.id, u.email;
`;

for (const connectionString of urls) {
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });
  try {
    await client.connect();
    const { rows, rowCount } = await client.query(sql, [email]);
    if (!rowCount) {
      console.error(
        `No encontré usuario con ese correo en auth.users + perfiles.\n` +
          `1. Abre http://127.0.0.1:3000/login → pestaña «Crear cuenta».\n` +
          `2. Vuelve a ejecutar este script con el mismo correo.`,
      );
      process.exit(1);
    }
    console.log(`Listo: ${rows[0].email} ahora es administrador.`);
    console.log("Cierra sesión en la app y vuelve a entrar para refrescar el rol.");
    process.exit(0);
  } catch (error) {
    console.warn(`Intento falló: ${error.message}`);
  } finally {
    await client.end().catch(() => {});
  }
}

console.error("No se pudo conectar a la base. Revisa SUPABASE_DB_PASSWORD en .env.local.");
process.exit(1);