import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const env = {};
  const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    env[k] = v;
  }
  return env;
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o PUBLISHABLE_KEY en .env.local");
  process.exit(1);
}

function refFromSupabaseUrl(supabaseUrl) {
  try {
    return new URL(supabaseUrl).hostname.split(".")[0] ?? null;
  } catch {
    return null;
  }
}

const ref = refFromSupabaseUrl(url);
if (ref) {
  console.log("Proyecto Supabase:", ref);
  console.log(
    "SQL Editor:",
    `https://supabase.com/dashboard/project/${ref}/sql/new`,
  );
}

const sb = createClient(url, key);
const r = await sb.from("existencias").select("producto_id,cantidad").limit(3);
if (r.error) {
  console.error("existencias (anon):", r.error.message);
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey) {
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false },
    });
    const r2 = await admin.from("existencias").select("producto_id").limit(1);
    if (!r2.error) {
      console.log(
        "existencias (service_role): OK — reinicia npm run dev; el checkout debería funcionar.",
      );
      console.log(
        "Aun así ejecuta supabase/aplicar-existencias-anon.sql para el menú en el navegador.",
      );
      process.exit(0);
    }
  }
  console.error("");
  console.error("Solución A — SQL (recomendada): abre el SQL Editor arriba, pega y ejecuta");
  console.error("  el archivo supabase/aplicar-existencias-anon.sql del repo.");
  console.error("Solución B — en .env.local agrega SUPABASE_SERVICE_ROLE_KEY (Settings → API");
  console.error("  → service_role, solo servidor) y reinicia npm run dev.");
  process.exit(1);
}
console.log("existencias (anon): OK, filas de muestra:", r.data?.length ?? 0);