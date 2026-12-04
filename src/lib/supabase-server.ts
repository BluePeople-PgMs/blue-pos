import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let servidor: SupabaseClient | null | undefined;

/** Cliente anon para Route Handlers y Server Actions (mismas reglas RLS que el navegador). */
export function getSupabaseServer(): SupabaseClient | null {
  if (servidor !== undefined) return servidor;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    servidor = null;
    return null;
  }

  servidor = createClient(url, key);
  return servidor;
}

let servicio: SupabaseClient | null | undefined;

/** Solo en Route Handlers / servidor. No exponer al cliente ni commitear la key. */
export function getSupabaseServiceRole(): SupabaseClient | null {
  if (servicio !== undefined) return servicio;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    servicio = null;
    return null;
  }

  servicio = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return servicio;
}