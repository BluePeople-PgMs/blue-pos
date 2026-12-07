import { marcarStockCatalogo } from "@/lib/catalogo-portal-stock";
import { evaluarStockParaLineas } from "@/lib/inventario-venta";
import { cobrarVentaServidor } from "@/lib/cobrar-venta-servidor";
import { dentroDeRadio, distanciaKm, leerConfigTienda } from "@/lib/geo";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServidor } from "@/lib/supabase-servidor";

function clientePublicoServidor() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function clienteLecturaCatalogo() {
  return getSupabaseServidor() ?? clientePublicoServidor();
}

export type LineaPedido = {
  productoId: string;
  cantidad: number;
};

export type DatosPedidoDomicilio = {
  clienteNombre: string;
  clienteTelefono: string;
  direccion: string;
  notas?: string;
  lat: number;
  lng: number;
  lineas: LineaPedido[];
  canal?: "domicilio" | "telefono";
  pagoDomicilio?: "anticipado" | "contra_entrega";
  modalidadEntrega?: "domicilio" | "recoger";
  clienteUsuarioId?: string;
};

export async function crearPedidoDomicilioServidor(datos: DatosPedidoDomicilio) {
  const supabase = clienteLecturaCatalogo();
  if (!supabase) {
    return {
      error: "Faltan variables de Supabase en el servidor.",
      folio: null as string | null,
    };
  }

  const config = leerConfigTienda();
  if (!config) {
    return {
      error:
        "Configura NEXT_PUBLIC_TIENDA_LAT y NEXT_PUBLIC_TIENDA_LNG en .env.local",
      folio: null,
    };
  }

  const modalidad = datos.modalidadEntrega ?? "domicilio";
  if (modalidad === "domicilio") {
    if (
      !dentroDeRadio(
        { lat: datos.lat, lng: datos.lng },
        config.tienda,
        config.radioKm,
      )
    ) {
      const km = distanciaKm(config.tienda, { lat: datos.lat, lng: datos.lng });
      return {
        error: `Tu dirección está a ${km.toFixed(1)} km; solo entregamos dentro de ${config.radioKm} km.`,
        folio: null,
      };
    }
  }

  if (!datos.lineas.length) {
    return { error: "Agrega al menos un producto.", folio: null };
  }

  const { error: stockError } = await evaluarStockParaLineas(
    supabase,
    datos.lineas.map((l) => ({
      productoId: l.productoId,
      cantidad: l.cantidad,
    })),
  );
  if (stockError) {
    return {
      error: `${stockError} Ajusta tu pedido o espera a que repongan inventario.`,
      folio: null,
    };
  }

  const canal = datos.canal ?? "domicilio";
  const pagoDomicilio = datos.pagoDomicilio ?? "contra_entrega";
  const distKm = distanciaKm(config.tienda, { lat: datos.lat, lng: datos.lng });

  const { data: resultado, error: rpcError } = await supabase.rpc(
    "crear_pedido_domicilio_publico",
    {
      p_payload: {
        cliente_nombre: datos.clienteNombre.trim(),
        cliente_telefono: datos.clienteTelefono.trim(),
        direccion: datos.direccion.trim(),
        notas: datos.notas?.trim() || null,
        lat: datos.lat,
        lng: datos.lng,
        distancia_km: distKm,
        canal,
        pago_domicilio: pagoDomicilio,
        cliente_usuario_id: datos.clienteUsuarioId ?? null,
        lineas: datos.lineas.map((l) => ({
          producto_id: l.productoId,
          cantidad: l.cantidad,
        })),
      },
    },
  );

  if (rpcError) {
    return { error: rpcError.message, folio: null };
  }

  const cuerpo = resultado as {
    folio?: string;
    venta_id?: string;
    error?: string;
  } | null;
  if (!cuerpo || cuerpo.error) {
    return { error: cuerpo?.error ?? "No se pudo crear el pedido.", folio: null };
  }

  const folio = cuerpo.folio ?? null;
  if (pagoDomicilio === "anticipado" && folio) {
    const admin = getSupabaseServidor();
    if (admin) {
      let ventaId = cuerpo.venta_id;
      if (!ventaId) {
        const { data: fila } = await admin
          .from("ventas")
          .select("id")
          .eq("folio", folio)
          .maybeSingle();
        ventaId = fila?.id;
      }
      if (ventaId) {
        const { error: cobroError } = await cobrarVentaServidor(
          admin,
          ventaId,
          "tarjeta",
        );
        if (cobroError) {
          return { error: cobroError, folio: null };
        }
      }
    }
  }

  return { error: null, folio };
}

export async function leerSeguimientoPorFolio(folio: string) {
  const supabase = getSupabaseServidor() ?? clienteLecturaCatalogo();
  if (!supabase) return { error: "Servidor sin configurar.", seguimiento: null };

  const { data: venta, error: ventaError } = await supabase
    .from("ventas")
    .select("id, folio, total, canal, estado, pago_domicilio")
    .eq("folio", folio)
    .maybeSingle();

  if (ventaError || !venta) {
    return { error: "No encontramos ese folio.", seguimiento: null };
  }
  if (venta.canal === "mostrador") {
    return { error: "Este folio no es un pedido a domicilio.", seguimiento: null };
  }

  const { data: entrega, error: entregaError } = await supabase
    .from("entregas")
    .select(
      "estado_entrega, lat, lng, progreso_ruta, direccion, actualizado_en, cliente_nombre",
    )
    .eq("venta_id", venta.id)
    .maybeSingle();

  if (entregaError || !entrega) {
    return { error: "Sin datos de entrega.", seguimiento: null };
  }

  return {
    error: null,
    seguimiento: {
      folio: venta.folio,
      total: Number(venta.total),
      estadoEntrega: entrega.estado_entrega as string,
      lat: entrega.lat,
      lng: entrega.lng,
      progresoRuta: Number(entrega.progreso_ruta ?? 0),
      direccion: entrega.direccion,
      actualizadoEn: entrega.actualizado_en,
      clienteNombre: entrega.cliente_nombre,
      pagoDomicilio: venta.pago_domicilio,
      ventaEstado: venta.estado,
    },
  };
}

export async function catalogoPedidoPublico() {
  const supabase = clienteLecturaCatalogo();
  if (!supabase) return { error: "Servidor sin configurar.", productos: [] };

  const { data, error } = await supabase
    .from("productos")
    .select("id, nombre, codigo, tipo, precio, categorias(nombre)")
    .eq("activo", true)
    .in("tipo", ["preparado", "directo", "combo"])
    .order("nombre");

  if (error) return { error: error.message, productos: [] };

  const base = (data ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    codigo: p.codigo ?? "",
    tipo: p.tipo,
    precio: Number(p.precio ?? 0),
    categoria:
      (Array.isArray(p.categorias)
        ? p.categorias[0]?.nombre
        : (p.categorias as { nombre: string } | null)?.nombre) ?? "Menú",
  }));

  const stock = await marcarStockCatalogo(
    supabase,
    base.map((p) => p.id),
  );
  const productos = base.map((p) => ({
    ...p,
    enStock: stock.get(p.id) ?? true,
  }));
  return { error: null, productos };
}