import { productos as productosSemilla } from "@/data/catalogo-italiano";
import { detallePlatilloCliente } from "@/data/menu-cliente";
import {
  ETIQUETA_ESTADO,
  ORDEN_ESTADOS,
  dinero,
  textoPagoPedido,
  type EstadoPedido,
  type PedidoDomicilio,
} from "@/lib/domicilio";
import {
  calcularSalidasDesdeLineas,
  porcionesDisponibles,
  validarStockSuficiente,
} from "@/lib/salidas-inventario";
import { getSupabaseBrowser } from "@/lib/supabase";
import type { SupabaseClient } from "@supabase/supabase-js";

export {
  dinero,
  ETIQUETA_ESTADO,
  ORDEN_ESTADOS,
  textoPagoPedido,
  type EstadoPedido,
};

export type MetodoPagoCliente = "efectivo" | "tarjeta" | "transferencia";

export type PagoCliente = {
  metodo: MetodoPagoCliente;
  estado: "simulado" | "contra_entrega";
  referencia: string | null;
};

const METODOS_PAGO: MetodoPagoCliente[] = [
  "efectivo",
  "tarjeta",
  "transferencia",
];

export type ProductoMenuCliente = {
  id: string;
  codigo: string;
  nombre: string;
  categoria: string;
  precio: number;
  descripcion: string;
  imagenUrl: string;
  tipo: string;
  porcionesDisponibles: number | null;
  agotado: boolean;
  extras: { id: string; nombre: string; precio: number }[];
};

export type LineaPedidoCliente = {
  productoId: string;
  cantidad: number;
  nombreLinea: string;
  precioUnitario: number;
};

export type DatosEnvioCliente = {
  nombre: string;
  telefono: string;
  domicilio: string;
  instrucciones: string;
};

const CLAVE_MOCK = "blue-pos-pedidos-mock";

type PedidoMock = PedidoDomicilio & {
  telefono: string | null;
  instrucciones: string | null;
  origen: "mock";
};

function idMockDesdeCodigo(codigo: string) {
  return `mock-${codigo.toLowerCase()}`;
}

function codigoDesdeIdMock(productoId: string) {
  if (!productoId.startsWith("mock-")) return null;
  return productoId.slice("mock-".length).toUpperCase();
}

function mensajeErrorConexion(mensaje: string) {
  const texto = mensaje.toLowerCase();
  if (
    texto.includes("permission") ||
    texto.includes("row-level") ||
    texto.includes("policy")
  ) {
    return "La base no permite guardar pedidos de cliente. Aplica la migración supabase/migrations/20261202143000_cliente_pedidos_domicilio.sql en tu proyecto Supabase.";
  }
  if (
    texto.includes("cliente_telefono") ||
    texto.includes("instrucciones") ||
    texto.includes("metodo_pago") ||
    texto.includes("pago_estado") ||
    texto.includes("pago_referencia") ||
    texto.includes("column")
  ) {
    return "Falta actualizar la tabla pedidos_domicilio (teléfono e instrucciones). Aplica la migración 20261202143000_cliente_pedidos_domicilio.sql.";
  }
  if (mensaje.length > 160) {
    return "No se pudo enviar el pedido al restaurante.";
  }
  return mensaje;
}

async function resolverIdsEnLineas(
  supabase: SupabaseClient,
  lineas: LineaPedidoCliente[],
) {
  const codigos = new Set<string>();
  for (const linea of lineas) {
    const codigo = codigoDesdeIdMock(linea.productoId);
    if (codigo) codigos.add(codigo);
  }
  if (codigos.size === 0) return lineas;

  const { data, error } = await supabase
    .from("productos")
    .select("id, codigo")
    .in(
      "codigo",
      [...codigos].flatMap((c) => [c, c.toLowerCase()]),
    );

  if (error || !data?.length) return lineas;

  const porCodigo = new Map(
    data.map((fila) => [fila.codigo?.toUpperCase() ?? "", fila.id]),
  );

  return lineas.map((linea) => {
    const codigo = codigoDesdeIdMock(linea.productoId);
    if (!codigo) return linea;
    const id = porCodigo.get(codigo);
    if (!id) return linea;
    return { ...linea, productoId: id };
  });
}

function idProductoParaInsert(productoId: string) {
  if (productoId.startsWith("mock-")) return null;
  return productoId;
}

function menuDesdeSemilla(): ProductoMenuCliente[] {
  return productosSemilla
    .filter((p) => p.tipo === "preparado")
    .map((p) => {
      const detalle = detallePlatilloCliente(p.codigo);
      return {
        id: idMockDesdeCodigo(p.codigo),
        codigo: p.codigo,
        nombre: p.nombre,
        categoria: p.categoria,
        precio: p.precio,
        descripcion: detalle.descripcion,
        imagenUrl: "",
        tipo: "preparado",
        porcionesDisponibles: null,
        agotado: false,
        extras: detalle.extras,
      };
    })
    .sort((a, b) =>
      a.categoria.localeCompare(b.categoria, "es") ||
      a.nombre.localeCompare(b.nombre, "es"),
    );
}

function esEstado(valor: string): valor is EstadoPedido {
  return (ORDEN_ESTADOS as string[]).includes(valor);
}

export async function cargarMenuCliente(): Promise<{
  productos: ProductoMenuCliente[];
  error: string | null;
  fuente: "supabase" | "mock";
}> {
  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return {
      productos: menuDesdeSemilla(),
      error: null,
      fuente: "mock",
    };
  }

  const productosRes = await supabase
    .from("productos")
    .select(
      "id, nombre, codigo, precio, categoria_id, tipo, descripcion, imagen_url",
    )
    .eq("activo", true)
    .in("tipo", ["preparado", "combo", "directo"]);

  if (productosRes.error || !productosRes.data?.length) {
    return {
      productos: menuDesdeSemilla(),
      error: productosRes.error
        ? "No pudimos leer el menú en línea. Mostramos datos de prueba."
        : null,
      fuente: "mock",
    };
  }

  const categoriasRes = await supabase.from("categorias").select("id, nombre");
  const categorias = new Map(
    (categoriasRes.data ?? []).map((c) => [c.id, c.nombre]),
  );
  const semillaPorCodigo = new Map(
    productosSemilla.map((p) => [p.codigo, p]),
  );

  const productosBrutos = productosRes.data.map((p) => {
    const codigo = p.codigo ?? "";
    const detalle = detallePlatilloCliente(codigo);
    const cat =
      (p.categoria_id && categorias.get(p.categoria_id)) ||
      semillaPorCodigo.get(codigo)?.categoria ||
      "Menú";
    return {
      id: p.id,
      codigo,
      nombre: p.nombre,
      categoria: cat,
      precio: Number(p.precio),
      descripcion: (p.descripcion?.trim() || detalle.descripcion) ?? "",
      imagenUrl: p.imagen_url ?? "",
      tipo: p.tipo,
      extras: detalle.extras,
    };
  });

  const productos: ProductoMenuCliente[] = [];
  for (const p of productosBrutos) {
    const porciones = await porcionesDisponibles(supabase, p.id, p.tipo);
    const agotado =
      porciones !== null && porciones < 1 && p.tipo !== "combo";
    productos.push({
      ...p,
      porcionesDisponibles: porciones,
      agotado,
    });
  }

  productos.sort(
    (a, b) =>
      a.categoria.localeCompare(b.categoria, "es") ||
      a.nombre.localeCompare(b.nombre, "es"),
  );

  return { productos, error: null, fuente: "supabase" };
}

function leerPedidosMock(): PedidoMock[] {
  if (typeof window === "undefined") return [];
  try {
    const crudo = localStorage.getItem(CLAVE_MOCK);
    if (!crudo) return [];
    const lista = JSON.parse(crudo) as PedidoMock[];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function guardarPedidosMock(pedidos: PedidoMock[]) {
  localStorage.setItem(CLAVE_MOCK, JSON.stringify(pedidos));
}

function pagoValido(pago: PagoCliente | null | undefined): pago is PagoCliente {
  if (!pago) return false;
  if (!METODOS_PAGO.includes(pago.metodo)) return false;
  if (pago.estado !== "simulado" && pago.estado !== "contra_entrega") return false;
  if (pago.metodo === "efectivo" && pago.estado !== "contra_entrega") return false;
  if (pago.metodo !== "efectivo" && pago.estado !== "simulado") return false;
  return true;
}

/** Solo últimos 4 o un folio corto. Rechaza un número de tarjeta completo. */
function referenciaSegura(valor: string | null) {
  if (!valor) return null;
  const limpio = valor.trim().slice(0, 40);
  const digitos = limpio.replace(/\D/g, "");
  if (digitos.length >= 13) return null;
  return limpio || null;
}

export function telefonoClienteValido(valor: string) {
  const digitos = valor.replace(/\D/g, "");
  return digitos.length >= 8 && digitos.length <= 15;
}

function crearPedidoMock(datos: {
  envio: DatosEnvioCliente;
  lineas: LineaPedidoCliente[];
  pago: PagoCliente;
}): { id: string; folio: string } | { id: null; error: string } {
  const nombre = datos.envio.nombre.trim();
  const domicilio = datos.envio.domicilio.trim();
  if (!nombre) return { id: null, error: "Escribe tu nombre." };
  if (!datos.envio.telefono.trim()) return { id: null, error: "Escribe tu teléfono." };
  if (!domicilio) return { id: null, error: "Escribe tu domicilio." };
  if (datos.lineas.length === 0) {
    return { id: null, error: "Tu carrito está vacío." };
  }

  const total = datos.lineas.reduce(
    (s, l) => s + l.cantidad * l.precioUnitario,
    0,
  );
  const id = crypto.randomUUID();
  const folio = `M-${Date.now().toString(36).toUpperCase().slice(-8)}`;
  const pedido: PedidoMock = {
    id,
    folio,
    cliente: nombre,
    domicilio,
    estado: "recibido",
    total,
    repartidor: null,
    creadoEn: new Date().toISOString(),
    telefono: datos.envio.telefono.trim(),
    instrucciones: datos.envio.instrucciones.trim() || null,
    metodoPago: datos.pago.metodo,
    pagoEstado: datos.pago.estado,
    pagoReferencia: referenciaSegura(datos.pago.referencia),
    origen: "mock",
    lineas: datos.lineas.map((l, i) => ({
      id: `${id}-linea-${i}`,
      nombre: l.nombreLinea,
      cantidad: l.cantidad,
      precioUnitario: l.precioUnitario,
    })),
  };

  const actuales = leerPedidosMock();
  guardarPedidosMock([pedido, ...actuales]);
  return { id, folio };
}

export async function crearPedidoCliente(datos: {
  envio: DatosEnvioCliente;
  lineas: LineaPedidoCliente[];
  pago: PagoCliente;
}): Promise<
  | { ok: true; id: string; folio: string; modo: "supabase" | "mock" }
  | { ok: false; error: string }
> {
  const nombre = datos.envio.nombre.trim();
  const domicilio = datos.envio.domicilio.trim();
  const telefono = datos.envio.telefono.trim();
  const instrucciones = datos.envio.instrucciones.trim();

  if (!nombre) return { ok: false, error: "Escribe tu nombre." };
  if (!telefonoClienteValido(telefono)) {
    return { ok: false, error: "Escribe un teléfono de 8 a 15 dígitos." };
  }
  if (!domicilio) return { ok: false, error: "Escribe tu domicilio." };
  if (datos.lineas.length === 0) {
    return { ok: false, error: "Tu carrito está vacío." };
  }
  if (!pagoValido(datos.pago)) {
    return { ok: false, error: "Confirma el pago simulado antes de enviar." };
  }

  const supabase = getSupabaseBrowser();
  if (!supabase) {
    const mock = crearPedidoMock(datos);
    if ("error" in mock) return { ok: false, error: mock.error };
    return { ok: true, id: mock.id, folio: mock.folio, modo: "mock" };
  }

  const lineas = await resolverIdsEnLineas(supabase, datos.lineas);

  const lineasStock = lineas
    .filter((l) => !l.productoId.startsWith("mock-"))
    .map((l) => ({ productoId: l.productoId, cantidad: l.cantidad }));

  const { error: errorSalidas, salidas } = await calcularSalidasDesdeLineas(
    supabase,
    lineasStock,
  );
  if (errorSalidas) {
    return { ok: false, error: errorSalidas };
  }
  const errorStock = await validarStockSuficiente(supabase, salidas);
  if (errorStock) {
    return { ok: false, error: errorStock };
  }

  const total = lineas.reduce(
    (s, l) => s + l.cantidad * l.precioUnitario,
    0,
  );
  const folio = `C-${Date.now().toString(36).toUpperCase().slice(-8)}`;

  const { data: pedido, error } = await supabase
    .from("pedidos_domicilio")
    .insert({
      folio,
      cliente_nombre: nombre,
      domicilio,
      cliente_telefono: telefono,
      instrucciones: instrucciones || null,
      metodo_pago: datos.pago.metodo,
      pago_estado: datos.pago.estado,
      pago_referencia: referenciaSegura(datos.pago.referencia),
      estado: "recibido",
      total,
    })
    .select("id")
    .single();

  if (error || !pedido) {
    return {
      ok: false,
      error: mensajeErrorConexion(error?.message ?? "No se pudo guardar el pedido."),
    };
  }

  const { error: lineasError } = await supabase.from("pedido_lineas").insert(
    lineas.map((linea) => ({
      pedido_id: pedido.id,
      producto_id: idProductoParaInsert(linea.productoId),
      nombre: linea.nombreLinea,
      cantidad: linea.cantidad,
      precio_unitario: linea.precioUnitario,
    })),
  );

  if (lineasError) {
    await supabase.from("pedidos_domicilio").delete().eq("id", pedido.id);
    return {
      ok: false,
      error: mensajeErrorConexion(lineasError.message),
    };
  }

  const { data: errorInventario, error: rpcError } = await supabase.rpc(
    "descontar_inventario_pedido",
    { p_pedido_id: pedido.id },
  );

  const mensajeRpc =
    typeof errorInventario === "string" ? errorInventario : null;
  if (rpcError || mensajeRpc) {
    await supabase.from("pedido_lineas").delete().eq("pedido_id", pedido.id);
    await supabase.from("pedidos_domicilio").delete().eq("id", pedido.id);
    const texto =
      mensajeRpc ??
      (rpcError?.message.includes("descontar_inventario_pedido")
        ? "Falta aplicar la migración 20261209163000_productos_inventario_cliente.sql en Supabase."
        : rpcError?.message ?? "No se pudo descontar el inventario.");
    return { ok: false, error: mensajeErrorConexion(texto) };
  }

  return { ok: true, id: pedido.id, folio, modo: "supabase" };
}

export type PedidoSeguimiento = PedidoDomicilio & {
  telefono: string | null;
  instrucciones: string | null;
  modo: "supabase" | "mock";
};

export async function seguirPedidoCliente(
  id: string,
): Promise<{ pedido: PedidoSeguimiento | null; error: string | null }> {
  const mock = leerPedidosMock().find((p) => p.id === id);
  if (mock) {
    return {
      pedido: {
        id: mock.id,
        folio: mock.folio,
        cliente: mock.cliente,
        domicilio: mock.domicilio,
        estado: mock.estado,
        total: mock.total,
        repartidor: mock.repartidor,
        creadoEn: mock.creadoEn,
        lineas: mock.lineas,
        telefono: mock.telefono,
        instrucciones: mock.instrucciones,
        metodoPago: mock.metodoPago ?? null,
        pagoEstado: mock.pagoEstado ?? null,
        pagoReferencia: mock.pagoReferencia ?? null,
        modo: "mock",
      },
      error: null,
    };
  }

  const supabase = getSupabaseBrowser();
  if (!supabase) {
    return { pedido: null, error: "Pedido no encontrado." };
  }

  const { data, error } = await supabase
    .from("pedidos_domicilio")
    .select(
      "id, folio, cliente_nombre, domicilio, cliente_telefono, instrucciones, metodo_pago, pago_estado, pago_referencia, estado, total, repartidor_nombre, created_at, pedido_lineas(id, nombre, cantidad, precio_unitario)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return { pedido: null, error: mensajeErrorConexion(error.message) };
  }
  if (!data) {
    return { pedido: null, error: "Pedido no encontrado." };
  }
  if (!esEstado(data.estado)) {
    return { pedido: null, error: "Estado de pedido no válido." };
  }

  const lineas = (data.pedido_lineas ?? []).map((l) => ({
    id: l.id,
    nombre: l.nombre,
    cantidad: Number(l.cantidad),
    precioUnitario: Number(l.precio_unitario),
  }));

  return {
    pedido: {
      id: data.id,
      folio: data.folio,
      cliente: data.cliente_nombre,
      domicilio: data.domicilio,
      estado: data.estado,
      total: Number(data.total),
      repartidor: data.repartidor_nombre,
      creadoEn: data.created_at,
      lineas,
      telefono: data.cliente_telefono,
      instrucciones: data.instrucciones,
      metodoPago: data.metodo_pago ?? null,
      pagoEstado: data.pago_estado ?? null,
      pagoReferencia: data.pago_referencia ?? null,
      modo: "supabase",
    },
    error: null,
  };
}

/** Avanza un pedido guardado solo en este navegador, para ver el stepper sin el POS. */
export function avanzarEstadoMock(id: string) {
  const pedidos = leerPedidosMock();
  const indice = pedidos.findIndex((pedido) => pedido.id === id);
  if (indice < 0) return false;
  const actual = pedidos[indice];
  const paso = ORDEN_ESTADOS.indexOf(actual.estado);
  if (paso < 0 || paso >= ORDEN_ESTADOS.length - 1) return false;
  const estado = ORDEN_ESTADOS[paso + 1];
  pedidos[indice] = {
    ...actual,
    estado,
    repartidor:
      estado === "en_camino" || estado === "entregado"
        ? (actual.repartidor ?? "Demo local")
        : actual.repartidor,
  };
  guardarPedidosMock(pedidos);
  return true;
}