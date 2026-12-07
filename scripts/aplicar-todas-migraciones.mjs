/**
 * Aplica migraciones al proyecto remoto.
 * Opción 1: SUPABASE_DB_URL (Session pooler URI desde Dashboard → Database)
 * Opción 2: SUPABASE_DB_PASSWORD + SUPABASE_PROJECT_REF (host directo; puede fallar sin IPv6)
 * Opción 3: SUPABASE_ACCESS_TOKEN → Management API (sin Postgres directo)
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

function cargarEnvLocal() {
  try {
    const texto = readFileSync(join(process.cwd(), ".env.local"), "utf8");
    for (const linea of texto.split("\n")) {
      const t = linea.trim();
      if (!t || t.startsWith("#")) continue;
      const corte = t.indexOf("=");
      if (corte === -1) continue;
      const clave = t.slice(0, corte).trim();
      const valor = t.slice(corte + 1).trim();
      if (!process.env[clave]) process.env[clave] = valor;
    }
  } catch {
    /* sin .env.local */
  }
}

cargarEnvLocal();

const ref = process.env.SUPABASE_PROJECT_REF?.trim() || "ptgnfqxakidibkjpveem";
const dir = join(process.cwd(), "supabase/migrations");
const archivos = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

async function viaManagementApi() {
  const token = process.env.SUPABASE_ACCESS_TOKEN?.trim();
  if (!token) return false;

  console.log("Usando Supabase Management API…");
  for (const archivo of archivos) {
    const query = readFileSync(join(dir, archivo), "utf8");
    console.log(`→ ${archivo}`);
    const res = await fetch(
      `https://api.supabase.com/v1/projects/${ref}/database/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query }),
      },
    );
    const cuerpo = await res.text();
    if (!res.ok) {
      console.error(cuerpo);
      throw new Error(`API ${res.status} en ${archivo}`);
    }
  }
  console.log(`Listo: ${archivos.length} migraciones vía API.`);
  return true;
}

async function viaPostgres() {
  const connectionString =
    process.env.SUPABASE_DB_URL?.trim() ||
    process.env.DATABASE_URL?.trim();

  let client;
  if (connectionString) {
    client = new pg.Client({
      connectionString,
      ssl: { rejectUnauthorized: false },
    });
  } else {
    const password = process.env.SUPABASE_DB_PASSWORD?.trim();
    if (!password) {
      console.error(
        "Define SUPABASE_DB_URL (recomendado) o SUPABASE_DB_PASSWORD en .env.local",
      );
      process.exit(1);
    }
    client = new pg.Client({
      host: `db.${ref}.supabase.co`,
      port: 5432,
      database: "postgres",
      user: "postgres",
      password,
      ssl: { rejectUnauthorized: false },
    });
  }

  await client.connect();
  try {
    for (const archivo of archivos) {
      const sql = readFileSync(join(dir, archivo), "utf8");
      console.log(`→ ${archivo}`);
      await client.query(sql);
    }
    console.log(`Listo: ${archivos.length} migraciones en ${ref}.`);
  } finally {
    await client.end();
  }
  return true;
}

if (await viaManagementApi()) {
  process.exit(0);
}

await viaPostgres();