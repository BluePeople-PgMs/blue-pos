import { getSupabaseBrowser } from "@/lib/supabase";

export type EstadoEntrega =
  | "recibido"
  | "preparando"
  | "listo"
  | "en_ruta"
  | "entregado"
  | "cancelado";

export type EntregaLista = {
  id: string;
  ventaId: string;
  folio: string | null;
  estadoEntrega: EstadoEntrega;
  clienteNombre: string;
  clienteTelefono: string;
  direccion: string;
  notas: string | null;
  lat: number;
  lng: number;
  distanciaKm: number | null;
  progresoRuta: number;
  total: number;
  cuando: string;
  canal: string;
  pagoDomicilio: string | null;
};

const SIN_SESION = "Inicia sesión para continuar.";

async function exigirSesion() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { supabase: null as null, error: "Faltan las variables de Supabase." };
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    return { supabase, error: SIN_SESION };
  }
  return { supabase, error: null };
}

export async function listarEntregas(soloActivas = true) {
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase || sesionError) {
    return { error: sesionError, entregas: [] as EntregaLista[] };
  }

  let q = supabase
    .from("entregas")
    .select(
      "id, venta_id, estado_entrega, cliente_nombre, cliente_telefono, direccion, notas, lat, lng, distancia_km, progreso_ruta, created_at, ventas!inner(folio, total, canal, estado, pago_domicilio)",
    )
    .order("created_at", { ascending: false })
    .limit(50);

  if (soloActivas) {
    q = q.not("estado_entrega", "in", '("entregado","cancelado")');
  }

  const { data, error } = await q;
  if (error) {
    return { error: error.message, entregas: [] as EntregaLista[] };
  }

  const entregas: EntregaLista[] = (data ?? []).map((fila) => {
    const ventaRaw = fila.ventas;
    const venta = (Array.isArray(ventaRaw) ? ventaRaw[0] : ventaRaw) as {
      folio: string | null;
      total: number;
      canal: string;
      estado: string;
      pago_domicilio: string | null;
    };
    return {
      id: fila.id,
      ventaId: fila.venta_id,
      folio: venta.folio,
      estadoEntrega: fila.estado_entrega as EstadoEntrega,
      clienteNombre: fila.cliente_nombre,
      clienteTelefono: fila.cliente_telefono,
      direccion: fila.direccion,
      notas: fila.notas,
      lat: fila.lat,
      lng: fila.lng,
      distanciaKm: fila.distancia_km != null ? Number(fila.distancia_km) : null,
      progresoRuta: Number(fila.progreso_ruta ?? 0),
      total: Number(venta.total),
      cuando: fila.created_at,
      canal: venta.canal,
      pagoDomicilio: venta.pago_domicilio,
    };
  });

  return { error: null, entregas };
}

export async function actualizarEstadoEntrega(
  entregaId: string,
  estado: EstadoEntrega,
  extra?: { repartidorId?: string; progresoRuta?: number },
) {
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase || sesionError) return { error: sesionError };

  const patch: Record<string, unknown> = { estado_entrega: estado };
  if (extra?.repartidorId !== undefined) {
    patch.repartidor_id = extra.repartidorId;
  }
  if (extra?.progresoRuta !== undefined) {
    patch.progreso_ruta = extra.progresoRuta;
  }

  const { error } = await supabase
    .from("entregas")
    .update(patch)
    .eq("id", entregaId);

  if (error) return { error: error.message };
  return { error: null };
}

export async function actualizarProgresoRuta(entregaId: string, progreso: number) {
  const t = Math.min(1, Math.max(0, progreso));
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase || sesionError) return { error: sesionError };

  const { error } = await supabase
    .from("entregas")
    .update({ progreso_ruta: t })
    .eq("id", entregaId);

  if (error) return { error: error.message };
  return { error: null };
}

export function etiquetaEstadoEntrega(estado: EstadoEntrega): string {
  const map: Record<EstadoEntrega, string> = {
    recibido: "Recibido",
    preparando: "En cocina",
    listo: "Listo",
    en_ruta: "En ruta",
    entregado: "Entregado",
    cancelado: "Cancelado",
  };
  return map[estado];
}