import type { SupabaseClient } from "@supabase/supabase-js";

export type PerfilClientePortal = {
  nombre: string;
  telefono: string;
};

export async function leerPerfilClientePortal(
  supabase: SupabaseClient,
  userId: string,
): Promise<PerfilClientePortal> {
  const { data } = await supabase
    .from("clientes_portal")
    .select("nombre, telefono")
    .eq("id", userId)
    .maybeSingle();

  return {
    nombre: data?.nombre?.trim() ?? "",
    telefono: data?.telefono?.trim() ?? "",
  };
}

export async function guardarPerfilClientePortal(
  supabase: SupabaseClient,
  userId: string,
  datos: PerfilClientePortal,
) {
  return supabase.from("clientes_portal").upsert(
    {
      id: userId,
      nombre: datos.nombre.trim().slice(0, 120),
      telefono: datos.telefono.trim().slice(0, 40),
      actualizado_en: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
}

export async function esUsuarioPortalCliente(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("id", userId)
    .maybeSingle();
  return data?.rol === "cliente_portal";
}