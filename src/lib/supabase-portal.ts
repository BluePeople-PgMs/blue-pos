import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let portalClient: SupabaseClient | null | undefined;

const STORAGE_KEY = "blue-pos-portal-auth";

/**
 * Cliente de Auth del portal de clientes. Usa storage distinto al POS
 * para que cajero y cliente puedan tener sesión simultánea en el mismo navegador.
 */
export function getSupabasePortal(): SupabaseClient | null {
  if (portalClient !== undefined) return portalClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    portalClient = null;
    return null;
  }

  portalClient = createClient(url, key, {
    auth: {
      storageKey: STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return portalClient;
}