import { createClient, type User } from "@supabase/supabase-js";

async function usuarioDesdeBearer(
  jwt: string,
): Promise<{ user: User | null; error: string | null }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    return { user: null, error: "Supabase no está configurado en el servidor." };
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(jwt);
  if (error || !data.user) {
    return {
      user: null,
      error: error?.message ?? "Sesión inválida o expirada.",
    };
  }

  return { user: data.user, error: null };
}

/** Sesión opcional: invitado si no hay Bearer o el token no es válido. */
export async function leerUsuarioPortalOpcional(
  request: Request,
): Promise<{ user: User | null }> {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) {
    return { user: null };
  }
  const jwt = header.slice(7).trim();
  if (!jwt) return { user: null };
  const { user } = await usuarioDesdeBearer(jwt);
  return { user };
}

export async function leerUsuarioPortalRequest(
  request: Request,
): Promise<{ user: User | null; error: string | null }> {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) {
    return { user: null, error: "Inicia sesión en el portal para ver tu cuenta." };
  }

  const jwt = header.slice(7).trim();
  if (!jwt) {
    return { user: null, error: "Token de sesión vacío." };
  }

  return usuarioDesdeBearer(jwt);
}