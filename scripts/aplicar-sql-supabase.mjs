/**
 * Ejecuta un archivo .sql contra el proyecto remoto (requiere contraseña de DB).
 * Uso: SUPABASE_DB_PASSWORD=... node scripts/aplicar-sql-supabase.mjs supabase/migrations/20261120120000_combo_rol.sql
 */
import { readFileSync } from "node:fs";
import pg from "pg";

const ref = process.env.SUPABASE_PROJECT_REF?.trim() || "ptgnfqxakidibkjpveem";
const archivo = process.argv[2];
const password = process.env.SUPABASE_DB_PASSWORD;

if (!archivo) {
  console.error("Indica el archivo SQL.");
  process.exit(1);
}
if (!password) {
  console.error(
    "Define SUPABASE_DB_PASSWORD (Settings → Database en Supabase, contraseña del proyecto).",
  );
  process.exit(1);
}

const sql = readFileSync(archivo, "utf8");
const client = new pg.Client({
  host: `db.${ref}.supabase.co`,
  port: 5432,
  database: "postgres",
  user: "postgres",
  password,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
try {
  await client.query(sql);
  console.log(`Listo: ${archivo}`);
} finally {
  await client.end();
}