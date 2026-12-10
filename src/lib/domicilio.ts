import {
  calcularTotalLineas,
  esEstadoFlujo,
  estadoSiguiente,
  type EstadoPedido,
  pedidoSePuedeCancelar,
  requiereRepartidorPara,
  transicionPermitida,
} from "@/lib/domicilio-estados";
import { telefonosCoinciden, normalizarTelefono } from "@/lib/domicilio-cliente-validacion";
import {
  codigosEntregaCoinciden,
  generarCodigoEntrega4,
  guardarPedidosAlmacenados,
  leerPedidosAlmacenados,
  nuevoIdPedido,
  siguienteFolioDomicilio,
  type LineaAlmacenada,
  type OrigenPedido,
  type PedidoAlmacenado,
} from "@/lib/domicilio-local";
import { calcularTotalesDomicilio } from "@/lib/domicilio-totales";
import { registrarPedidoDomicilioComoVenta } from "@/lib/domicilio-venta";
import { consumirInventarioPedidoRpc } from "@/lib/inventario-rpc";
import {
  faltaColumnasMetadataProductos,
  PRODUCTOS_SELECT_BASE,
  PRODUCTOS_SELECT_CON_METADATA,
} from "@/lib/productos-metadata";
import {
  disponibilidadUnidadPorProducto,
  revisarInventarioParaLineas,
  type FaltanteInventario,
} from "@/lib/inventario-pedido";
import { getSupabaseBrowser } from "@/lib/supabase";
import { getSupabaseServer } from "@/lib/supabase-server";
function supabaseCatalogoPublico() {
  if (typeof window !== "undefined") return getSupabaseBrowser();
  return getSupabaseServer();
}

export type { EstadoPedido };
export {
  etiquetaEstadoPedido,
  esEstadoPedido,
  pedidoSePuedeCancelar,
} from "@/lib/domicilio-estados";

export type LineaPedidoInput = {
  producto_id: string;
  cantidad: number;
};

export type PedidoLista = {
  id: string;
  folio: string;
  cliente: string;
  telefono: string | null;
  domicilio: string;
  estado: EstadoPedido;
  total: number;
  subtotalProductos: number;
  iva: number;
  comisionEntrega: number;
  repartidor: string | null;
  cuando: string;
  lineas: number;
  origen: OrigenPedido;
  inventarioSuficiente: boolean;
  pagadoConStripe: boolean;
};

export type LineaPedidoDetalle = {
  id: string;
  productoId: string;
  producto: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
};

export type HistorialPedido = {
  estado: EstadoPedido;
  cuando: string;
  usuarioId: string | null;
  usuarioNombre: string | null;
  motivo?: string | null;
  estadoDesde?: EstadoPedido | null;
};

export type PedidoDetalle = PedidoLista & {
  notas: string | null;
  ventaId: string | null;
  codigoEntrega: string | null;
  faltantesInventario: FaltanteInventario[];
  lineasDetalle: LineaPedidoDetalle[];
  historial: HistorialPedido[];
};

export { revisarInventarioParaLineas, type FaltanteInventario };

export type ProductoDomicilio = {
  id: string;
  nombre: string;
  codigo: string;
  precio: number;
  categoria: string;
  tipo: "directo" | "preparado" | "combo";
};

export type ProductoMenuCliente = ProductoDomicilio & {
  descripcion: string;
  imagenUrl: string | null;
};

function descripcionProducto(tipo: ProductoDomicilio["tipo"], categoria: string) {
  const base =
    tipo === "combo"
      ? "Combo"
      : tipo === "preparado"
        ? "Comida preparada"
        : "Producto de mostrador";
  return `${base} · ${categoria}`;
}

function normalizarPedidoLegacy(p: PedidoAlmacenado): PedidoAlmacenado {
  if (typeof p.subtotalProductos === "number") return p;
  const subtotalProductos = p.lineas.reduce((a, l) => a + l.subtotal, 0);
  const tot = calcularTotalesDomicilio(subtotalProductos);
  return {
    ...p,
    subtotalProductos: tot.subtotalProductos,
    iva: tot.iva,
    comisionEntrega: tot.comisionEntrega,
    total: p.total > 0 ? p.total : tot.total,
    origen: p.origen ?? "staff",
  };
}

function pedidosAlmacenados() {
  return leerPedidosAlmacenados().map(normalizarPedidoLegacy);
}

const SIN_SESION =
  "La sesión no autoriza la base. Entra de nuevo en /login con correo y contraseña.";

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

async function usuarioActual() {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { usuarioId: null as string | null, usuarioNombre: null as string | null };
  }
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  return {
    usuarioId: user?.id ?? null,
    usuarioNombre: user?.email ?? user?.user_metadata?.nombre ?? null,
  };
}

function mensajeLegible(mensaje: string) {
  if (mensaje.includes("<") || mensaje.length > 220) {
    return "No se pudo leer el catálogo. La base no respondió.";
  }
  return mensaje;
}

function aLista(p: PedidoAlmacenado): PedidoLista {
  return {
    id: p.id,
    folio: p.folio,
    cliente: p.cliente,
    telefono: p.telefono,
    domicilio: p.domicilio,
    estado: p.estado,
    total: p.total,
    subtotalProductos: p.subtotalProductos,
    iva: p.iva,
    comisionEntrega: p.comisionEntrega,
    repartidor: p.repartidor,
    cuando: p.creadoEn,
    lineas: p.lineas.length,
    origen: p.origen ?? "staff",
    inventarioSuficiente: p.inventarioSuficiente !== false,
    pagadoConStripe: Boolean(p.pagadoConStripe),
  };
}

function aDetalle(p: PedidoAlmacenado): PedidoDetalle {
  const base = aLista(p);
  return {
    ...base,
    notas: p.notas,
    ventaId: p.ventaId ?? null,
    codigoEntrega: p.codigoEntrega ?? null,
    faltantesInventario: p.faltantesInventario ?? [],
    lineasDetalle: p.lineas.map((l) => ({
      id: l.id,
      productoId: l.productoId,
      producto: l.productoNombre,
      cantidad: l.cantidad,
      precioUnitario: l.precioUnitario,
      subtotal: l.subtotal,
    })),
    historial: p.historial,
  };
}

export async function leerProductosDomicilio() {
  const { supabase, error: sesionError } = await exigirSesion();
  if (!supabase) {
    return { error: sesionError, productos: [] as ProductoDomicilio[] };
  }
  if (sesionError) {
    return { error: sesionError, productos: [] as ProductoDomicilio[] };
  }

  const [productosRes, categoriasRes] = await Promise.all([
    supabase
      .from("productos")
      .select("id, nombre, codigo, precio, categoria_id, tipo")
      .eq("activo", true)
      .in("tipo", ["preparado", "directo", "combo"]),
    supabase.from("categorias").select("id, nombre"),
  ]);

  if (productosRes.error || categoriasRes.error) {
    const msg =
      productosRes.error?.message ?? categoriasRes.error?.message ?? "Error";
    return { error: mensajeLegible(msg), productos: [] as ProductoDomicilio[] };
  }

  const categorias = new Map(
    (categoriasRes.data ?? []).map((c) => [c.id, c.nombre]),
  );

  const productos = (productosRes.data ?? []).map((p) => {
    const tipo =
      p.tipo === "combo" || p.tipo === "preparado" || p.tipo === "directo"
        ? p.tipo
        : "directo";
    return {
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo ?? "",
      precio: Number(p.precio ?? 0),
      categoria: p.categoria_id
        ? (categorias.get(p.categoria_id) ?? "Sin categoría")
        : "Sin categoría",
      tipo,
    };
  });

  productos.sort((a, b) => {
    if (a.tipo === "combo" && b.tipo !== "combo") return 1;
    if (b.tipo === "combo" && a.tipo !== "combo") return -1;
    return a.nombre.localeCompare(b.nombre, "es");
  });
  return { error: null, productos };
}

export async function leerPedidosDomicilio(filtroEstado?: EstadoPedido | "todos") {
  const { error: sesionError } = await exigirSesion();
  if (sesionError) {
    return { error: sesionError, pedidos: [] as PedidoLista[] };
  }

  let pedidos = pedidosAlmacenados().map(aLista);
  if (filtroEstado && filtroEstado !== "todos") {
    pedidos = pedidos.filter((p) => p.estado === filtroEstado);
  } else {
    pedidos = pedidos.filter(
      (p) => p.estado !== "entregado" && p.estado !== "cancelado",
    );
  }
  pedidos.sort(
    (a, b) => new Date(a.cuando).getTime() - new Date(b.cuando).getTime(),
  );
  return { error: null, pedidos };
}

export async function leerPedidoDomicilio(id: string) {
  const { error: sesionError } = await exigirSesion();
  if (sesionError) {
    return { error: sesionError, pedido: null };
  }

  const raw = pedidosAlmacenados().find((p) => p.id === id);
  if (!raw) {
    return { error: "Pedido no encontrado", pedido: null };
  }
  return { error: null, pedido: aDetalle(raw) };
}

async function construirLineas(
  lineas: LineaPedidoInput[],
  productos: ProductoDomicilio[],
): Promise<{
  error: string | null;
  lineas: LineaAlmacenada[];
  subtotalProductos: number;
}> {
  const porId = new Map(productos.map((p) => [p.id, p]));
  const armadas: LineaAlmacenada[] = [];

  for (const l of lineas) {
    const prod = porId.get(l.producto_id);
    if (!prod) {
      return {
        error: "Producto no encontrado en el catálogo",
        lineas: [],
        subtotalProductos: 0,
      };
    }
    const cantidad = Math.trunc(l.cantidad);
    if (!Number.isFinite(cantidad) || cantidad < 1) {
      return {
        error: "La cantidad debe ser un entero mayor a cero",
        lineas: [],
        subtotalProductos: 0,
      };
    }
    const subtotal =
      Math.round(cantidad * prod.precio * 100) / 100;
    armadas.push({
      id: crypto.randomUUID(),
      productoId: prod.id,
      productoNombre: prod.nombre,
      cantidad,
      precioUnitario: prod.precio,
      subtotal,
    });
  }

  const subtotalProductos = calcularTotalLineas(
    armadas.map((l) => ({
      cantidad: l.cantidad,
      precioUnitario: l.precioUnitario,
    })),
  );
  return { error: null, lineas: armadas, subtotalProductos };
}

async function cargarProductosVenta() {
  const { productos, error } = await leerProductosDomicilio();
  if (error) return { productos: [] as ProductoDomicilio[], error };
  return { productos, error: null };
}

async function cargarProductosPublicos() {
  const supabase = supabaseCatalogoPublico();
  if (!supabase) {
    return { error: "Faltan las variables de Supabase.", productos: [] as ProductoDomicilio[] };
  }

  const categoriasRes = await supabase
    .from("categorias")
    .select("id, nombre, orden");

  const productosConMeta = await supabase
    .from("productos")
    .select(PRODUCTOS_SELECT_CON_METADATA)
    .eq("activo", true)
    .in("tipo", ["preparado", "directo", "combo"]);

  const productosRes =
    productosConMeta.error &&
    faltaColumnasMetadataProductos(productosConMeta.error.message)
      ? await supabase
          .from("productos")
          .select(PRODUCTOS_SELECT_BASE)
          .eq("activo", true)
          .in("tipo", ["preparado", "directo", "combo"])
      : productosConMeta;

  if (productosRes.error || categoriasRes.error) {
    const msg =
      productosRes.error?.message ?? categoriasRes.error?.message ?? "Error";
    return { error: mensajeLegible(msg), productos: [] as ProductoDomicilio[] };
  }

  const categorias = new Map(
    (categoriasRes.data ?? []).map((c) => [c.id, { nombre: c.nombre, orden: c.orden }]),
  );

  const productos = (productosRes.data ?? []).map((p) => {
    const tipo =
      p.tipo === "combo" || p.tipo === "preparado" || p.tipo === "directo"
        ? p.tipo
        : "directo";
    const cat = p.categoria_id ? categorias.get(p.categoria_id) : undefined;
    return {
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo ?? "",
      precio: Number(p.precio ?? 0),
      categoria: cat?.nombre ?? "Sin categoría",
      tipo,
      descripcionDb:
        "descripcion" in p && p.descripcion ? String(p.descripcion) : "",
      imagenUrl:
        "imagen_url" in p && p.imagen_url
          ? String(p.imagen_url).trim() || null
          : null,
      ordenCategoria: cat?.orden ?? 999,
    };
  });

  productos.sort((a, b) => {
    if (a.ordenCategoria !== b.ordenCategoria) {
      return a.ordenCategoria - b.ordenCategoria;
    }
    return a.nombre.localeCompare(b.nombre, "es");
  });

  return {
    error: null,
    productos: productos.map(
      ({ ordenCategoria: _, descripcionDb, imagenUrl, ...rest }) => ({
        ...rest,
        descripcionDb,
        imagenUrl,
      }),
    ),
  };
}

export async function leerMenuCliente() {
  const { productos, error } = await cargarProductosPublicos();
  if (error) return { error, productos: [] as ProductoMenuCliente[] };

  const { error: invError, disponible } = await disponibilidadUnidadPorProducto(
    productos.map((p) => p.id),
    { sinSesion: true },
  );

  const menu: ProductoMenuCliente[] = productos
    .filter((p) => disponible.get(p.id))
    .map((p) => {
      const descripcionDb = (p as { descripcionDb?: string }).descripcionDb ?? "";
      const imagenUrl = (p as { imagenUrl?: string | null }).imagenUrl ?? null;
      return {
        id: p.id,
        nombre: p.nombre,
        codigo: p.codigo,
        precio: p.precio,
        categoria: p.categoria,
        tipo: p.tipo,
        descripcion:
          descripcionDb.trim() || descripcionProducto(p.tipo, p.categoria),
        imagenUrl,
      };
    });

  if (menu.length === 0 && productos.length > 0 && invError) {
    return { error: invError, productos: [] as ProductoMenuCliente[] };
  }

  return { error: null, productos: menu };
}

/** Revisa inventario para una línea del menú público (carrito cliente). */
export async function revisarInventarioLineaMenuCliente(
  productoId: string,
  cantidad: number,
  producto?: string,
) {
  return revisarInventarioParaLineas(
    [{ productoId, cantidad, producto }],
    { sinSesion: true },
  );
}

type CrearPedidoOpciones = {
  origen: OrigenPedido;
  exigirInventario: boolean;
  conUsuario: boolean;
};

export type InputPedidoDomicilioCliente = {
  cliente: string;
  domicilio: string;
  telefono?: string;
  notas?: string;
  lineas: LineaPedidoInput[];
};

/** Valida inventario y totales antes de crear el pedido o abrir Stripe Checkout. */
export async function prepararPedidoDomicilioCliente(input: InputPedidoDomicilioCliente) {
  if (!input.cliente.trim()) {
    return { error: "El nombre del cliente es obligatorio" as string | null };
  }
  if (!input.domicilio.trim()) {
    return { error: "El domicilio es obligatorio" as string | null };
  }
  if (!input.lineas.length) {
    return { error: "Agrega al menos un producto" as string | null };
  }

  const { productos, error: catError } = await cargarProductosPublicos();
  if (catError) return { error: catError };

  const { error: lineasError, lineas, subtotalProductos } = await construirLineas(
    input.lineas,
    productos,
  );
  if (lineasError) return { error: lineasError };

  const totales = calcularTotalesDomicilio(subtotalProductos);

  const revision = await revisarInventarioParaLineas(
    lineas.map((l) => ({
      productoId: l.productoId,
      cantidad: l.cantidad,
      producto: l.productoNombre,
    })),
    { sinSesion: true },
  );
  if (revision.error) return { error: revision.error };

  if (!revision.suficiente) {
    const lista = revision.faltantes
      .map((f) => `${f.nombre}: hay ${f.hay}, se necesitan ${f.necesita}`)
      .join("; ");
    return { error: `Inventario insuficiente. ${lista}` };
  }

  return {
    error: null as string | null,
    lineas,
    totales,
    revision,
    lineasCompact: input.lineas
      .map((l) => `${l.producto_id}:${Math.trunc(l.cantidad)}`)
      .join(","),
  };
}

export function pedidoPorStripeSession(sessionId: string) {
  return pedidosAlmacenados().find((p) => p.stripeSessionId === sessionId);
}

async function insertarPedidoDomicilio(
  input: {
    cliente: string;
    domicilio: string;
    telefono?: string;
    notas?: string;
    lineas: LineaPedidoInput[];
    stripeSessionId?: string;
    pagadoConStripe?: boolean;
  },
  opciones: CrearPedidoOpciones,
) {
  const preparado =
    opciones.origen === "cliente"
      ? await prepararPedidoDomicilioCliente(input)
      : null;

  if (opciones.origen === "cliente" && preparado) {
    if (preparado.error) {
      return { error: preparado.error, id: null as string | null, folio: null as string | null };
    }
  } else {
    if (!input.cliente.trim()) {
      return { error: "El nombre del cliente es obligatorio", id: null as string | null, folio: null as string | null };
    }
    if (!input.domicilio.trim()) {
      return { error: "El domicilio es obligatorio", id: null, folio: null };
    }
    if (!input.lineas.length) {
      return { error: "Agrega al menos un producto", id: null, folio: null };
    }
  }

  const { productos, error: catError } =
    opciones.origen === "cliente"
      ? await cargarProductosPublicos()
      : await cargarProductosVenta();
  if (catError) return { error: catError, id: null, folio: null };

  const { error: lineasError, lineas, subtotalProductos } = await construirLineas(
    input.lineas,
    productos,
  );
  if (lineasError) return { error: lineasError, id: null, folio: null };

  const totales = calcularTotalesDomicilio(subtotalProductos);

  const yaValidoEnCheckout =
    Boolean(input.stripeSessionId) && Boolean(input.pagadoConStripe);

  const revision = yaValidoEnCheckout
    ? { error: null as string | null, faltantes: [], suficiente: true }
    : await revisarInventarioParaLineas(
        lineas.map((l) => ({
          productoId: l.productoId,
          cantidad: l.cantidad,
          producto: l.productoNombre,
        })),
        opciones.origen === "cliente" ? { sinSesion: true } : undefined,
      );
  if (revision.error) return { error: revision.error, id: null, folio: null };

  if (opciones.exigirInventario && !revision.suficiente) {
    const lista = revision.faltantes
      .map((f) => `${f.nombre}: hay ${f.hay}, se necesitan ${f.necesita}`)
      .join("; ");
    return {
      error: `Inventario insuficiente. ${lista}`,
      id: null,
      folio: null,
    };
  }

  if (input.stripeSessionId) {
    const duplicado = pedidoPorStripeSession(input.stripeSessionId);
    if (duplicado) {
      return { error: null, id: duplicado.id, folio: duplicado.folio };
    }
  }

  const usuario = opciones.conUsuario ? await usuarioActual() : { usuarioId: null, usuarioNombre: null };
  const cuando = new Date().toISOString();
  const existentes = pedidosAlmacenados();
  const pedidoId = nuevoIdPedido();

  const inventarioYaDescontado =
    Boolean(input.stripeSessionId) && Boolean(input.pagadoConStripe);

  if (opciones.exigirInventario && !inventarioYaDescontado) {
    const clave = input.stripeSessionId
      ? `stripe-local:${input.stripeSessionId}`
      : `pedido:${pedidoId}`;
    const consumo = await consumirInventarioPedidoRpc(
      clave,
      input.lineas.map((l) => ({
        producto_id: l.producto_id,
        cantidad: Math.trunc(l.cantidad),
      })),
      `Pedido domicilio ${clave}`,
    );
    if (consumo.error) {
      return { error: consumo.error, id: null, folio: null };
    }
  }

  const pedido: PedidoAlmacenado = {
    id: pedidoId,
    folio: siguienteFolioDomicilio(existentes),
    cliente: input.cliente.trim(),
    telefono: input.telefono?.trim()
      ? normalizarTelefono(input.telefono.trim())
      : null,
    domicilio: input.domicilio.trim(),
    notas: input.notas?.trim() || null,
    estado: "recibido",
    subtotalProductos: totales.subtotalProductos,
    iva: totales.iva,
    comisionEntrega: totales.comisionEntrega,
    total: totales.total,
    repartidor: null,
    creadoEn: cuando,
    origen: opciones.origen,
    stripeSessionId: input.stripeSessionId ?? null,
    pagadoConStripe: Boolean(input.pagadoConStripe),
    inventarioSuficiente: revision.suficiente,
    faltantesInventario: revision.faltantes,
    lineas,
    historial: [
      {
        estado: "recibido",
        cuando,
        usuarioId: usuario.usuarioId,
        usuarioNombre:
          opciones.origen === "cliente"
            ? input.pagadoConStripe
              ? "Cliente en línea (tarjeta)"
              : "Cliente en línea"
            : usuario.usuarioNombre,
      },
    ],
  };

  const todos = [...existentes, pedido];
  guardarPedidosAlmacenados(todos);
  return { error: null, id: pedido.id, folio: pedido.folio };
}

export async function crearPedidoDomicilio(input: {
  cliente: string;
  domicilio: string;
  telefono?: string;
  notas?: string;
  lineas: LineaPedidoInput[];
}) {
  const { error: sesionError } = await exigirSesion();
  if (sesionError) return { error: sesionError, id: null as string | null };

  return insertarPedidoDomicilio(input, {
    origen: "staff",
    exigirInventario: true,
    conUsuario: true,
  });
}

export async function crearPedidoDomicilioCliente(input: {
  cliente: string;
  domicilio: string;
  telefono: string;
  notas?: string;
  lineas: LineaPedidoInput[];
}) {
  return insertarPedidoDomicilio(input, {
    origen: "cliente",
    exigirInventario: true,
    conUsuario: false,
  });
}

/** Tras Checkout exitoso: idempotente por stripeSessionId. */
export async function crearPedidoDomicilioClientePagado(
  input: InputPedidoDomicilioCliente & { stripeSessionId: string },
) {
  return insertarPedidoDomicilio(
    {
      ...input,
      pagadoConStripe: true,
    },
    {
      origen: "cliente",
      exigirInventario: true,
      conUsuario: false,
    },
  );
}

export async function consultarSeguimientoPedido(folio: string, telefono: string) {
  const f = folio.trim().toUpperCase();
  const pedido = pedidosAlmacenados().find(
    (p) => p.folio.toUpperCase() === f && telefonosCoinciden(p.telefono ?? "", telefono),
  );
  if (!pedido) {
    return {
      error: "No encontramos un pedido con ese folio y teléfono.",
      pedido: null,
    };
  }
  return { error: null, pedido: aDetalle(pedido) };
}

export async function avanzarPedidoDomicilio(
  pedidoId: string,
  datos?: { repartidor?: string; codigoConfirmacion?: string },
) {
  const { error: sesionError } = await exigirSesion();
  if (sesionError) return { error: sesionError };

  const todos = pedidosAlmacenados();
  const idx = todos.findIndex((p) => p.id === pedidoId);
  if (idx === -1) return { error: "Pedido no encontrado" };

  const pedido = todos[idx];
  if (pedido.estado === "cancelado") {
    return { error: "El pedido está cancelado." };
  }
  if (!esEstadoFlujo(pedido.estado)) {
    return { error: "El pedido ya no puede avanzar de estado" };
  }
  const siguiente = estadoSiguiente(pedido.estado);
  if (!siguiente || !transicionPermitida(pedido.estado, siguiente)) {
    return { error: "El pedido ya no puede avanzar de estado" };
  }

  if (requiereRepartidorPara(siguiente)) {
    if (!datos?.repartidor?.trim()) {
      return { error: "Indica quién recoge el pedido" };
    }
    pedido.repartidor = datos.repartidor.trim();
    if (!pedido.codigoEntrega) {
      pedido.codigoEntrega = generarCodigoEntrega4();
    }
  }

  if (siguiente === "entregado") {
    if (pedido.estado === "en_camino") {
      const codigo = datos?.codigoConfirmacion?.trim() ?? "";
      if (!codigo) {
        return {
          error:
            "Pide al cliente el código de 4 dígitos que aparece en su seguimiento.",
        };
      }
      if (!pedido.codigoEntrega) {
        return {
          error:
            "Este pedido no tiene código de entrega. Vuelve a entregarlo al repartidor.",
        };
      }
      if (!codigosEntregaCoinciden(pedido.codigoEntrega, codigo)) {
        return { error: "El código de entrega no coincide." };
      }
    }
    const revision = await revisarInventarioParaLineas(
      pedido.lineas.map((l) => ({
        productoId: l.productoId,
        cantidad: l.cantidad,
        producto: l.productoNombre,
      })),
    );
    if (revision.error) return { error: revision.error };
    if (!revision.suficiente) {
      const lista = revision.faltantes
        .map((f) => `${f.nombre}: hay ${f.hay}, se necesitan ${f.necesita}`)
        .join("; ");
      return { error: `No se puede entregar: inventario insuficiente. ${lista}` };
    }
    const venta = await registrarPedidoDomicilioComoVenta(pedido);
    if (venta.error) {
      return { error: venta.error };
    }
    pedido.ventaId = venta.ventaId;
  }

  pedido.estado = siguiente;
  const { usuarioId, usuarioNombre } = await usuarioActual();
  pedido.historial.push({
    estado: siguiente,
    cuando: new Date().toISOString(),
    usuarioId,
    usuarioNombre,
  });

  todos[idx] = pedido;
  guardarPedidosAlmacenados(todos);
  return { error: null };
}

export async function cancelarPedidoDomicilio(pedidoId: string, motivo: string) {
  const { error: sesionError } = await exigirSesion();
  if (sesionError) return { error: sesionError };

  const texto = motivo.trim();
  if (!texto) {
    return { error: "Escribe el motivo de la cancelación." };
  }

  const todos = pedidosAlmacenados();
  const idx = todos.findIndex((p) => p.id === pedidoId);
  if (idx === -1) return { error: "Pedido no encontrado" };

  const pedido = todos[idx];
  if (!pedidoSePuedeCancelar(pedido.estado)) {
    if (pedido.estado === "entregado") {
      return {
        error:
          "El pedido ya fue entregado. Cancela la venta en el módulo Ventas si aplica.",
      };
    }
    return { error: "Este pedido ya está cancelado." };
  }

  const estadoDesde = pedido.estado;
  const { usuarioId, usuarioNombre } = await usuarioActual();

  pedido.estado = "cancelado";
  pedido.historial.push({
    estado: "cancelado",
    cuando: new Date().toISOString(),
    usuarioId,
    usuarioNombre,
    motivo: texto,
    estadoDesde,
  });

  todos[idx] = pedido;
  guardarPedidosAlmacenados(todos);
  return { error: null };
}
