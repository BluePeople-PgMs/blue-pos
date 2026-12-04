/**
 * Aplica supabase/migrations/20261127180000_pedidos_domicilio.sql
 * y recarga el caché de PostgREST.
 *
 * En .env.local (no commitear):
 *   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
 *   SUPABASE_DB_PASSWORD=...   (Settings → Database → database password)
 * o bien DATABASE_URL completa.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

const MIGRATION = "20261127180000_pedidos_domicilio.sql";

function loadEnvLocal() {
  const valores = new Map();
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split("\n")) {
      const limpio = line.trim();
      if (!limpio || limpio.startsWith("#")) continue;
      const i = limpio.indexOf("=");
      if (i === -1) continue;
      const k = limpio.slice(0, i).trim();
      let v = limpio.slice(i + 1).trim();
      v = v.replace(/^["']|["']$/g, "");
      valores.set(k, v);
    }
  } catch {
    // sin .env.local
  }
  return valores;
}

function projectRefFromUrl(url) {
  try {
    const host = new URL(url).hostname;
    return host.replace(/\.supabase\.co$/, "");
  } catch {
    return null;
  }
}

function construirDatabaseUrl(env) {
  const directo =
    process.env.DATABASE_URL?.trim() ||
    env.get("DATABASE_URL")?.trim() ||
    env.get("SUPABASE_DB_URL")?.trim();
  if (directo) return directo;

  const publicUrl =
    env.get("NEXT_PUBLIC_SUPABASE_URL") ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const password =
    process.env.SUPABASE_DB_PASSWORD?.trim() ||
    env.get("SUPABASE_DB_PASSWORD")?.trim();
  const ref = publicUrl ? projectRefFromUrl(publicUrl) : null;
  if (!ref || !password) return null;

  const user = encodeURIComponent(`postgres.${ref}`);
  const pass = encodeURIComponent(password);
  return `postgresql://${user}:${pass}@aws-0-us-east-1.pooler.supabase.com:6543/postgres`;
}

function construirDatabaseUrlDirecta(env) {
  const publicUrl =
    env.get("NEXT_PUBLIC_SUPABASE_URL") ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const password =
    process.env.SUPABASE_DB_PASSWORD?.trim() ||
    env.get("SUPABASE_DB_PASSWORD")?.trim();
  const ref = publicUrl ? projectRefFromUrl(publicUrl) : null;
  if (!ref || !password) return null;
  const pass = encodeURIComponent(password);
  return `postgresql://postgres:${pass}@db.${ref}.supabase.co:5432/postgres`;
}

async function aplicarConPg(connectionString) {
  const sql = readFileSync(
    resolve(process.cwd(), "supabase/migrations", MIGRATION),
    "utf8",
  );
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();
  try {
    await client.query(sql);
    await client.query("NOTIFY pgrst, 'reload schema'");
    console.log("Migración domicilio aplicada y schema cache recargado.");
  } finally {
    await client.end();
  }
}

async function aplicarConManagementApi(ref, token) {
  const sql = readFileSync(
    resolve(process.cwd(), "supabase/migrations", MIGRATION),
    "utf8",
  );
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${ref}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: sql }),
    },
  );
  const cuerpo = await res.text();
  if (!res.ok) {
    throw new Error(`Management API (${res.status}): ${cuerpo}`);
  }
  await fetch(
    `https://api.supabase.com/v1/projects/${ref}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: "NOTIFY pgrst, 'reload schema'" }),
    },
  );
  console.log("Migración domicilio aplicada y schema cache recargado.");
}

function ayuda(ref) {
  const editor = ref
    ? `https://supabase.com/dashboard/project/${ref}/sql/new`
    : "https://supabase.com/dashboard";
  console.error(
    [
      "Falta la contraseña de Postgres del proyecto.",
      "",
      "Añade en .env.local (Settings → Database → database password):",
      "  SUPABASE_DB_PASSWORD=tu_contraseña",
      "",
      "Luego: npm run migrar:domicilio",
      "",
      "O pega el SQL en:",
      `  ${editor}`,
      `  Archivo: supabase/migrations/${MIGRATION}`,
    ].join("\n"),
  );
}

const env = loadEnvLocal();
const urlPublica = env.get("NEXT_PUBLIC_SUPABASE_URL") ?? "";
const ref =
  projectRefFromUrl(urlPublica) ?? process.env.SUPABASE_PROJECT_REF ?? null;

const token =
  process.env.SUPABASE_ACCESS_TOKEN?.trim() ||
  env.get("SUPABASE_ACCESS_TOKEN")?.trim() ||
  "";

let databaseUrl = construirDatabaseUrl(env);

try {
  if (databaseUrl) {
    try {
      await aplicarConPg(databaseUrl);
      process.exit(0);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("Tenant or user not found") || msg.includes("ECONNREFUSED")) {
        databaseUrl = construirDatabaseUrlDirecta(env);
        if (databaseUrl) {
          await aplicarConPg(databaseUrl);
          process.exit(0);
        }
      }
      throw e;
    }
  }
  if (token && ref) {
    await aplicarConManagementApi(ref, token);
    process.exit(0);
  }
  ayuda(ref);
  process.exit(1);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}