"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  avanzarPedidoDomicilio,
  cancelarPedidoDomicilio,
  crearPedidoDomicilio,
  datosPedidoPrueba,
  etiquetaEstadoPedido,
  pedidoSePuedeCancelar,
  leerPedidoDomicilio,
  leerPedidosDomicilio,
  leerProductosDomicilio,
  revisarInventarioParaLineas,
  type EstadoPedido,
  type FaltanteInventario,
  type PedidoDetalle,
  type PedidoLista,
  type ProductoDomicilio,
} from "@/lib/domicilio";
import { revisarInventarioLinea } from "@/lib/inventario-pedido";
import { ESTADOS_PEDIDO_FILTRO } from "@/lib/domicilio-estados";
import { EVENTO_PEDIDOS_DOM } from "@/lib/domicilio-local";

type Seccion = "pedidos" | "cocina" | "listos" | "camino";
type FiltroLista = "todos" | EstadoPedido;

type LineaForm = {
  productoId: string;
  cantidad: number;
};

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

function textoCantidad(n: number) {
  return String(Math.max(1, Math.trunc(n)));
}

function cantidadEntera(valor: string | number) {
  const n = typeof valor === "number" ? valor : Number(valor);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.trunc(n));
}

export function DomicilioVista() {
  const [seccion, setSeccion] = useState<Seccion>("pedidos");
  const [filtroLista, setFiltroLista] = useState<FiltroLista>("todos");
  const [pedidos, setPedidos] = useState<PedidoLista[]>([]);
  const [productos, setProductos] = useState<ProductoDomicilio[]>([]);
  const [pedidoId, setPedidoId] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<PedidoDetalle | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const [cliente, setCliente] = useState("");
  const [domicilio, setDomicilio] = useState("");
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  const [lineasForm, setLineasForm] = useState<LineaForm[]>([]);
  const [productoNuevo, setProductoNuevo] = useState("");

  const [repartidor, setRepartidor] = useState<Record<string, string>>({});
  const [codigoEntrega, setCodigoEntrega] = useState<Record<string, string>>({});
  const [confirmarEntrega, setConfirmarEntrega] = useState<string | null>(null);
  const [confirmarCancelacion, setConfirmarCancelacion] = useState<string | null>(
    null,
  );
  const [motivoCancelacion, setMotivoCancelacion] = useState("");
  const [faltantesForma, setFaltantesForma] = useState<FaltanteInventario[]>([]);
  const [inventarioFormaOk, setInventarioFormaOk] = useState(true);
  const [lineasSinStock, setLineasSinStock] = useState<Set<string>>(new Set());

  const recargar = useCallback(async () => {
    const filtro =
      seccion === "pedidos" ? filtroLista : ("todos" as const);
    const pRes = await leerPedidosDomicilio(
      filtro === "todos" ? "todos" : filtro,
    );
    if (pRes.error) setError(pRes.error);
    else {
      setError(null);
      setPedidos(pRes.pedidos);
    }
  }, [filtroLista, seccion]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  useEffect(() => {
    const onStorage = () => void recargar();
    window.addEventListener(EVENTO_PEDIDOS_DOM, onStorage);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENTO_PEDIDOS_DOM, onStorage);
      window.removeEventListener("storage", onStorage);
    };
  }, [recargar]);

  useEffect(() => {
    void leerProductosDomicilio().then((r) => {
      if (!r.error && r.productos.length) setProductos(r.productos);
    });
  }, []);

  useEffect(() => {
    if (!lineasForm.length) {
      setFaltantesForma([]);
      setInventarioFormaOk(true);
      setLineasSinStock(new Set());
      return;
    }
    const lineas = lineasForm.map((l) => {
      const prod = productos.find((p) => p.id === l.productoId);
      return {
        productoId: l.productoId,
        cantidad: l.cantidad,
        producto: prod?.nombre,
      };
    });
    void revisarInventarioParaLineas(lineas).then((r) => {
      if (r.error) {
        setInventarioFormaOk(false);
        setFaltantesForma([]);
        return;
      }
      setFaltantesForma(r.faltantes);
      setInventarioFormaOk(r.suficiente);
    });
    void Promise.all(
      lineasForm.map(async (l) => {
        const prod = productos.find((p) => p.id === l.productoId);
        const rev = await revisarInventarioLinea(
          l.productoId,
          l.cantidad,
          prod?.nombre,
        );
        return { id: l.productoId, sinStock: !rev.suficiente };
      }),
    ).then((rows) => {
      setLineasSinStock(
        new Set(rows.filter((x) => x.sinStock).map((x) => x.id)),
      );
    });
  }, [lineasForm, productos]);

  useEffect(() => {
    if (!pedidoId) {
      setDetalle(null);
      return;
    }
    void leerPedidoDomicilio(pedidoId).then((r) => {
      if (r.error) setError(r.error);
      else setDetalle(r.pedido);
    });
  }, [pedidoId, pedidos]);

  const pedidosCocina = useMemo(
    () =>
      pedidos
        .filter((p) =>
          (["recibido", "en_preparacion"] as EstadoPedido[]).includes(p.estado),
        )
        .sort(
          (a, b) => new Date(a.cuando).getTime() - new Date(b.cuando).getTime(),
        ),
    [pedidos],
  );

  const pedidosListos = useMemo(
    () => pedidos.filter((p) => p.estado === "listo_para_recoger"),
    [pedidos],
  );

  const pedidosCamino = useMemo(
    () => pedidos.filter((p) => p.estado === "en_camino"),
    [pedidos],
  );

  const pedidosVisibles = useMemo(() => {
    if (seccion === "cocina") return pedidosCocina;
    if (seccion === "listos") return pedidosListos;
    if (seccion === "camino") return pedidosCamino;
    return filtroLista === "todos"
      ? [...pedidos].sort(
          (a, b) => new Date(b.cuando).getTime() - new Date(a.cuando).getTime(),
        )
      : pedidos;
  }, [seccion, pedidos, pedidosCocina, pedidosListos, pedidosCamino, filtroLista]);

  async function onCrear() {
    setEnviando(true);
    setMensaje(null);
    setError(null);
    const r = await crearPedidoDomicilio({
      cliente,
      domicilio,
      telefono,
      notas,
      lineas: lineasForm.map((l) => ({
        producto_id: l.productoId,
        cantidad: l.cantidad,
      })),
    });
    setEnviando(false);
    if (r.error) {
      setError(r.error);
      return;
    }
    setMensaje("Pedido creado como recibido.");
    setCliente("");
    setDomicilio("");
    setTelefono("");
    setNotas("");
    setLineasForm([]);
    await recargar();
    if (r.id) setPedidoId(r.id);
  }

  async function onPedidoPrueba() {
    const datos = datosPedidoPrueba(productos);
    if (!datos) {
      setError("No hay productos en el catálogo para la prueba.");
      return;
    }
    setCliente(datos.cliente);
    setDomicilio(datos.domicilio);
    setTelefono(datos.telefono);
    setNotas(datos.notas);
    setLineasForm(
      datos.lineas.map((l) => ({ productoId: l.producto_id, cantidad: l.cantidad })),
    );
    setEnviando(true);
    const r = await crearPedidoDomicilio({ ...datos, esPrueba: true });
    setEnviando(false);
    if (r.error) setError(r.error);
    else {
      setMensaje("Pedido de prueba guardado.");
      await recargar();
      if (r.id) setPedidoId(r.id);
    }
  }

  async function onAvanzar(
    id: string,
    opts?: { repartidor?: string; codigoConfirmacion?: string },
  ) {
    const pedidoPrevio = pedidos.find((p) => p.id === id);
    const antes = pedidoPrevio?.estado;
    setEnviando(true);
    setError(null);
    const r = await avanzarPedidoDomicilio(id, opts);
    setEnviando(false);
    if (r.error) setError(r.error);
    else {
      setMensaje(
        antes === "en_camino"
          ? pedidoPrevio?.esPrueba
            ? "Entregado (prueba). No se registró venta ni movió inventario."
            : "Entregado. Venta cobrada e inventario actualizado."
          : "Estado actualizado.",
      );
      setConfirmarEntrega(null);
      setCodigoEntrega((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await recargar();
    }
  }

  async function onCancelarPedido(id: string) {
    setEnviando(true);
    setError(null);
    const r = await cancelarPedidoDomicilio(id, motivoCancelacion);
    setEnviando(false);
    if (r.error) setError(r.error);
    else {
      setMensaje("Pedido cancelado.");
      setConfirmarCancelacion(null);
      setMotivoCancelacion("");
      if (pedidoId === id) setPedidoId(null);
      await recargar();
    }
  }

  function limpiarCamposPedido() {
    setCliente("");
    setDomicilio("");
    setTelefono("");
    setNotas("");
    setLineasForm([]);
    setProductoNuevo("");
    setMensaje(null);
    setError(null);
  }

  function agregarProducto() {
    if (!productoNuevo) return;
    const ya = lineasForm.find((l) => l.productoId === productoNuevo);
    if (ya) {
      setLineasForm(
        lineasForm.map((l) =>
          l.productoId === productoNuevo
            ? { ...l, cantidad: l.cantidad + 1 }
            : l,
        ),
      );
    } else {
      setLineasForm([...lineasForm, { productoId: productoNuevo, cantidad: 1 }]);
    }
    setProductoNuevo("");
  }

  function textoBotonAvance(estado: EstadoPedido) {
    switch (estado) {
      case "recibido":
        return "Empezar preparación";
      case "en_preparacion":
        return "Marca listo";
      case "listo_para_recoger":
        return "Entregar a repartidor";
      case "en_camino":
        return "Confirmar entrega";
      case "entregado":
      case "cancelado":
        return "";
    }
  }

  return (
    <div className="grid min-h-[min(720px,calc(100vh-11rem))] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
      <div className="flex flex-col gap-3">
        <nav
          className="flex flex-wrap gap-1 rounded-xl border border-line bg-card p-1"
          aria-label="Secciones domicilio"
        >
          {(
            [
              ["pedidos", "Pedidos"],
              ["cocina", "Cocina"],
              ["listos", "Listos"],
              ["camino", "En camino"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSeccion(id);
                setPedidoId(null);
              }}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                seccion === id
                  ? "bg-accent text-white"
                  : "text-muted hover:bg-line/50"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {mensaje ? (
          <p className="rounded-lg border border-olive/30 bg-olive/10 px-3 py-2 text-sm text-olive" role="status">
            {mensaje}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {error}
          </p>
        ) : null}

        {seccion === "pedidos" ? (
          <section className="rounded-2xl border border-line bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Nuevo pedido a domicilio</h2>
              <button
                type="button"
                disabled={enviando}
                onClick={limpiarCamposPedido}
                className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-muted hover:bg-line/40 hover:text-foreground disabled:opacity-50"
              >
                Limpiar campos
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Cliente *</span>
                <input
                  className="rounded-lg border border-line px-3 py-2"
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                  autoComplete="name"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Teléfono</span>
                <input
                  className="rounded-lg border border-line px-3 py-2"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  autoComplete="tel"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span className="font-medium">Domicilio *</span>
                <input
                  className="rounded-lg border border-line px-3 py-2"
                  value={domicilio}
                  onChange={(e) => setDomicilio(e.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                <span className="font-medium">Notas</span>
                <textarea
                  className="rounded-lg border border-line px-3 py-2"
                  rows={2}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-2">
              <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-sm">
                <span className="font-medium">Producto</span>
                <select
                  className="rounded-lg border border-line px-3 py-2"
                  value={productoNuevo}
                  onChange={(e) => setProductoNuevo(e.target.value)}
                >
                  <option value="">Elegir…</option>
                  <optgroup label="Comidas y productos">
                    {productos
                      .filter((p) => p.tipo !== "combo")
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} — {dinero(p.precio)}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Combos">
                    {productos
                      .filter((p) => p.tipo === "combo")
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} — {dinero(p.precio)}
                        </option>
                      ))}
                  </optgroup>
                </select>
              </label>
              <button
                type="button"
                onClick={agregarProducto}
                disabled={!productoNuevo}
                className="rounded-lg border border-line bg-background px-4 py-2 text-sm font-semibold hover:bg-line/40 disabled:opacity-50"
              >
                Agregar
              </button>
            </div>
            {faltantesForma.length > 0 ? (
              <div
                className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950"
                role="alert"
              >
                <p className="font-semibold">Inventario insuficiente</p>
                <ul className="mt-1 list-inside list-disc text-xs">
                  {faltantesForma.map((f) => (
                    <li key={f.productoId}>
                      {f.nombre}: hay {f.hay}, se necesitan {f.necesita}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-muted">
                  No podrás guardar un pedido real hasta tener existencia. El
                  pedido de prueba no afecta ventas ni inventario.
                </p>
              </div>
            ) : null}
            {lineasForm.length > 0 ? (
              <ul className="mt-3 space-y-1 text-sm">
                {lineasForm.map((l) => {
                  const prod = productos.find((p) => p.id === l.productoId);
                  const sinStock = lineasSinStock.has(l.productoId);
                  return (
                    <li
                      key={l.productoId}
                      className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1 ${
                        sinStock
                          ? "border border-red-200 bg-red-50"
                          : "bg-line/20"
                      }`}
                    >
                      <span>
                        {prod?.nombre ?? "Producto"}
                        {sinStock ? (
                          <span className="ml-1 text-xs font-semibold text-red-700">
                            · Sin inventario
                          </span>
                        ) : null}
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          inputMode="numeric"
                          className="w-16 rounded border border-line px-1 py-0.5 text-right"
                          value={l.cantidad}
                          onChange={(e) => {
                            const v = cantidadEntera(e.target.value);
                            setLineasForm(
                              lineasForm.map((x) =>
                                x.productoId === l.productoId
                                  ? { ...x, cantidad: v }
                                  : x,
                              ),
                            );
                          }}
                        />
                        <button
                          type="button"
                          className="text-muted hover:text-red-600"
                          onClick={() =>
                            setLineasForm(
                              lineasForm.filter((x) => x.productoId !== l.productoId),
                            )
                          }
                          aria-label="Quitar"
                        >
                          ✕
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={
                  enviando ||
                  lineasForm.length < 1 ||
                  !inventarioFormaOk
                }
                onClick={() => void onCrear()}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                Guardar pedido
              </button>
              <button
                type="button"
                disabled={enviando}
                onClick={() => void onPedidoPrueba()}
                className="rounded-xl border border-dashed border-accent px-4 py-2 text-sm font-semibold text-accent hover:bg-accent-soft disabled:opacity-50"
              >
                Pedido de prueba
              </button>
            </div>
          </section>
        ) : null}

        <section className="flex flex-1 flex-col gap-2 overflow-hidden rounded-2xl border border-line bg-card p-3 shadow-sm">
          {seccion === "pedidos" ? (
            <FiltroEstados
              filtro={filtroLista}
              setFiltro={setFiltroLista}
            />
          ) : (
            <p className="text-sm text-muted">
              {seccion === "cocina"
                ? "Recibidos y en preparación, más antiguo primero."
                : seccion === "listos"
                  ? "Indica quién recoge antes de enviar."
                  : "Confirma la entrega al cliente."}
            </p>
          )}
          <ul className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto lg:max-h-none lg:flex-1">
            {pedidosVisibles.length === 0 ? (
              <li className="py-8 text-center text-sm text-muted">
                No hay pedidos en esta vista.
              </li>
            ) : (
              pedidosVisibles.map((p) => (
                <li key={p.id}>
                  <TarjetaPedido
                    pedido={p}
                    seleccionado={pedidoId === p.id}
                    detalle={pedidoId === p.id ? detalle : null}
                    onSeleccionar={() => setPedidoId(p.id)}
                    seccion={seccion}
                    enviando={enviando}
                    repartidor={repartidor[p.id] ?? ""}
                    setRepartidor={(v) =>
                      setRepartidor({ ...repartidor, [p.id]: v })
                    }
                    codigoEntrega={codigoEntrega[p.id] ?? ""}
                    setCodigoEntrega={(v) =>
                      setCodigoEntrega({ ...codigoEntrega, [p.id]: v })
                    }
                    confirmarEntrega={confirmarEntrega === p.id}
                    onPedirConfirmar={() => setConfirmarEntrega(p.id)}
                    onCancelarConfirmar={() => setConfirmarEntrega(null)}
                    onAvanzar={(opts) => void onAvanzar(p.id, opts)}
                    textoBoton={textoBotonAvance(p.estado)}
                    puedeCancelar={pedidoSePuedeCancelar(p.estado)}
                    onIniciarCancelacion={() => {
                      setPedidoId(p.id);
                      setConfirmarCancelacion(p.id);
                      setMotivoCancelacion("");
                    }}
                  />
                </li>
              ))
            )}
          </ul>
        </section>
      </div>

      <aside className="rounded-2xl border border-line bg-card p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Detalle</h2>
        {!detalle ? (
          <p className="mt-4 text-sm text-muted">
            Elige un pedido para ver cliente, productos, total, repartidor e
            historial.
          </p>
        ) : (
          <DetallePedido
            detalle={detalle}
            dinero={dinero}
            textoCantidad={textoCantidad}
            enviando={enviando}
            confirmarCancelacion={confirmarCancelacion === detalle.id}
            motivoCancelacion={motivoCancelacion}
            setMotivoCancelacion={setMotivoCancelacion}
            onIniciarCancelacion={() => {
              setConfirmarCancelacion(detalle.id);
              setMotivoCancelacion("");
              setError(null);
            }}
            onAbortarCancelacion={() => {
              setConfirmarCancelacion(null);
              setMotivoCancelacion("");
            }}
            onConfirmarCancelacion={() => void onCancelarPedido(detalle.id)}
          />
        )}
      </aside>
    </div>
  );
}

function FiltroEstados({
  filtro,
  setFiltro,
}: {
  filtro: FiltroLista;
  setFiltro: (f: FiltroLista) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por estado">
      <BotonFiltro activo={filtro === "todos"} onClick={() => setFiltro("todos")}>
        Todos
      </BotonFiltro>
      {ESTADOS_PEDIDO_FILTRO.map((e) => (
        <BotonFiltro key={e} activo={filtro === e} onClick={() => setFiltro(e)}>
          {etiquetaEstadoPedido(e)}
        </BotonFiltro>
      ))}
    </div>
  );
}

function BotonFiltro({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
        activo ? "bg-foreground text-background" : "bg-line/30 text-muted"
      }`}
    >
      {children}
    </button>
  );
}

function TarjetaPedido({
  pedido,
  seleccionado,
  detalle,
  onSeleccionar,
  seccion,
  enviando,
  repartidor,
  setRepartidor,
  codigoEntrega,
  setCodigoEntrega,
  confirmarEntrega,
  onPedirConfirmar,
  onCancelarConfirmar,
  onAvanzar,
  textoBoton,
  puedeCancelar,
  onIniciarCancelacion,
}: {
  pedido: PedidoLista;
  seleccionado: boolean;
  detalle: PedidoDetalle | null;
  onSeleccionar: () => void;
  seccion: Seccion;
  enviando: boolean;
  repartidor: string;
  setRepartidor: (v: string) => void;
  codigoEntrega: string;
  setCodigoEntrega: (v: string) => void;
  confirmarEntrega: boolean;
  onPedirConfirmar: () => void;
  onCancelarConfirmar: () => void;
  onAvanzar: (opts?: {
    repartidor?: string;
    codigoConfirmacion?: string;
  }) => void;
  textoBoton: string;
  puedeCancelar: boolean;
  onIniciarCancelacion: () => void;
}) {
  const muestraAccion =
    seccion === "cocina"
      ? pedido.estado === "recibido" || pedido.estado === "en_preparacion"
      : seccion === "listos"
        ? pedido.estado === "listo_para_recoger"
        : seccion === "camino"
          ? pedido.estado === "en_camino"
          : false;

  return (
    <article
      className={`rounded-xl border p-3 transition-colors ${
        seleccionado ? "border-accent bg-accent-soft/40" : "border-line hover:border-accent/30"
      }`}
    >
      <button
        type="button"
        className="w-full text-left"
        onClick={onSeleccionar}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold">{pedido.folio}</p>
            <p className="text-sm text-muted">{pedido.cliente}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <InsigniaEstado estado={pedido.estado} />
            {pedido.origen === "cliente" ? (
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-900">
                Cliente
              </span>
            ) : null}
            {pedido.pagadoConStripe ? (
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-900">
                Pagado (Stripe)
              </span>
            ) : null}
            {pedido.esPrueba ? (
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium">
                Prueba
              </span>
            ) : null}
            {!pedido.inventarioSuficiente ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                Sin inventario
              </span>
            ) : null}
          </div>
        </div>
        <p className="mt-1 text-xs text-muted line-clamp-1">{pedido.domicilio}</p>
        <p className="mt-1 text-sm font-medium">{dinero(pedido.total)}</p>
      </button>

      {seleccionado && detalle && seccion === "cocina" ? (
        <div className="mt-2 border-t border-line pt-2 text-sm">
          {detalle.notas ? (
            <p className="mb-2 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-950">
              <span className="font-semibold">Indicaciones: </span>
              {detalle.notas}
            </p>
          ) : null}
          <ul>
            {detalle.lineasDetalle.map((l) => (
              <li key={l.id} className="flex justify-between gap-2">
                <span>
                  {l.producto} × {textoCantidad(l.cantidad)}
                </span>
                <span className="text-muted">{dinero(l.subtotal)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {muestraAccion && textoBoton ? (
        <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
          {pedido.estado === "listo_para_recoger" ? (
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-medium">Quién recoge *</span>
              <input
                className="rounded-lg border border-line px-2 py-1.5 text-sm"
                value={repartidor}
                onChange={(e) => setRepartidor(e.target.value)}
                placeholder="Nombre del repartidor (cajero)"
              />
            </label>
          ) : null}
          {pedido.estado === "en_camino" && confirmarEntrega ? (
            <>
              <p className="text-xs text-muted">
                Pide al cliente el código de 4 dígitos de su seguimiento y
                confirma la entrega.
              </p>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium">Código del cliente *</span>
                <input
                  className="rounded-lg border border-line px-2 py-1.5 font-mono text-sm tracking-widest"
                  value={codigoEntrega}
                  onChange={(e) =>
                    setCodigoEntrega(
                      e.target.value.replace(/\D/g, "").slice(0, 4),
                    )
                  }
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="0000"
                />
              </label>
            </>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {pedido.estado === "en_camino" && !confirmarEntrega ? (
              <button
                type="button"
                disabled={enviando}
                onClick={onPedirConfirmar}
                className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {textoBoton}
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  enviando ||
                  (pedido.estado === "listo_para_recoger" && !repartidor.trim()) ||
                  (pedido.estado === "en_camino" &&
                    confirmarEntrega &&
                    codigoEntrega.length !== 4)
                }
                onClick={() => {
                  if (pedido.estado === "en_camino" && confirmarEntrega) {
                    onAvanzar({ codigoConfirmacion: codigoEntrega });
                  } else if (pedido.estado === "listo_para_recoger") {
                    onAvanzar({ repartidor });
                  } else {
                    onAvanzar();
                  }
                }}
                className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {pedido.estado === "en_camino" && confirmarEntrega
                  ? "Sí, entregado"
                  : textoBoton}
              </button>
            )}
            {pedido.estado === "en_camino" && confirmarEntrega ? (
              <button
                type="button"
                className="rounded-lg border border-line px-3 py-1.5 text-sm"
                onClick={onCancelarConfirmar}
              >
                Cancelar
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {puedeCancelar ? (
        <button
          type="button"
          disabled={enviando}
          onClick={(e) => {
            e.stopPropagation();
            onIniciarCancelacion();
          }}
          className="mt-2 w-full rounded-lg border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Cancelar pedido
        </button>
      ) : null}
    </article>
  );
}

function InsigniaEstado({ estado }: { estado: EstadoPedido }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        estado === "cancelado"
          ? "bg-red-100 text-red-800"
          : "bg-line/50"
      }`}
    >
      {etiquetaEstadoPedido(estado)}
    </span>
  );
}

function DetallePedido({
  detalle,
  dinero,
  textoCantidad,
  enviando,
  confirmarCancelacion,
  motivoCancelacion,
  setMotivoCancelacion,
  onIniciarCancelacion,
  onAbortarCancelacion,
  onConfirmarCancelacion,
}: {
  detalle: PedidoDetalle;
  dinero: (n: number) => string;
  textoCantidad: (n: number) => string;
  enviando: boolean;
  confirmarCancelacion: boolean;
  motivoCancelacion: string;
  setMotivoCancelacion: (v: string) => void;
  onIniciarCancelacion: () => void;
  onAbortarCancelacion: () => void;
  onConfirmarCancelacion: () => void;
}) {
  const cancelable = pedidoSePuedeCancelar(detalle.estado);

  return (
    <div className="mt-3 space-y-4 text-sm">
      <div>
        <p className="font-semibold">{detalle.folio}</p>
        <div className="mt-1 flex flex-wrap gap-1">
          <InsigniaEstado estado={detalle.estado} />
          {detalle.origen === "cliente" ? (
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-900">
              Pedido en línea
            </span>
          ) : null}
          {detalle.pagadoConStripe ? (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-900">
              Pagado con tarjeta (Stripe)
            </span>
          ) : null}
          {detalle.esPrueba ? (
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium">
              Prueba (sin venta)
            </span>
          ) : null}
          {!detalle.inventarioSuficiente ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
              Sin inventario al crear
            </span>
          ) : null}
        </div>
      </div>
      {detalle.faltantesInventario.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-2 text-xs">
          <p className="font-semibold text-amber-950">Faltantes de inventario</p>
          <ul className="mt-1 list-inside list-disc">
            {detalle.faltantesInventario.map((f) => (
              <li key={f.productoId}>
                {f.nombre}: hay {f.hay}, se necesitan {f.necesita}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {cancelable ? (
        <div className="rounded-lg border border-line bg-line/10 p-3">
          {!confirmarCancelacion ? (
            <button
              type="button"
              disabled={enviando}
              onClick={onIniciarCancelacion}
              className="text-sm font-semibold text-red-700 hover:underline disabled:opacity-50"
            >
              Cancelar pedido…
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-foreground">
                ¿Confirmas la cancelación del pedido?
              </p>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium">Motivo *</span>
                <textarea
                  className="rounded-lg border border-line px-2 py-1.5 text-sm"
                  rows={3}
                  value={motivoCancelacion}
                  onChange={(e) => setMotivoCancelacion(e.target.value)}
                  placeholder="Ej. cliente no contesta, dirección incorrecta"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={enviando || !motivoCancelacion.trim()}
                  onClick={onConfirmarCancelacion}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Sí, cancelar pedido
                </button>
                <button
                  type="button"
                  disabled={enviando}
                  onClick={onAbortarCancelacion}
                  className="rounded-lg border border-line px-3 py-1.5 text-sm"
                >
                  No, volver
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
      <dl className="space-y-1">
        <div className="flex justify-between gap-2">
          <dt className="text-muted">Cliente</dt>
          <dd className="text-right font-medium">{detalle.cliente}</dd>
        </div>
        {detalle.telefono ? (
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Teléfono</dt>
            <dd>{detalle.telefono}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-2">
          <dt className="text-muted">Domicilio</dt>
          <dd className="text-right">{detalle.domicilio}</dd>
        </div>
        {detalle.notas ? (
          <div className="flex flex-col gap-1">
            <dt className="text-muted">Indicaciones</dt>
            <dd className="text-right">{detalle.notas}</dd>
          </div>
        ) : null}
        {detalle.repartidor ? (
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Repartidor</dt>
            <dd>{detalle.repartidor}</dd>
          </div>
        ) : null}
        {detalle.estado === "entregado" && detalle.ventaId ? (
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Venta</dt>
            <dd>
              <Link
                href="/ventas"
                className="font-medium text-accent hover:underline"
              >
                Cobrada ({detalle.folio})
              </Link>
            </dd>
          </div>
        ) : null}
      </dl>
      <div>
        <h3 className="font-medium">Productos</h3>
        <ul className="mt-1 space-y-1">
          {detalle.lineasDetalle.map((l) => (
            <li key={l.id} className="flex justify-between gap-2">
              <span>
                {l.producto} × {textoCantidad(l.cantidad)}
              </span>
              <span>{dinero(l.subtotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Subtotal productos</dt>
            <dd>{dinero(detalle.subtotalProductos)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">IVA (16 %)</dt>
            <dd>{dinero(detalle.iva)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Entrega</dt>
            <dd>{dinero(detalle.comisionEntrega)}</dd>
          </div>
          <div className="flex justify-between gap-2 text-base font-semibold">
            <dt>Total</dt>
            <dd>{dinero(detalle.total)}</dd>
          </div>
        </dl>
      </div>
      <div>
        <h3 className="font-medium">Historial</h3>
        <ol className="mt-2 space-y-2">
          {detalle.historial.map((h, i) => (
            <li
              key={`${h.cuando}-${i}`}
              className={`border-l-2 pl-2 ${
                h.estado === "cancelado" ? "border-red-500" : "border-accent"
              }`}
            >
              <p className="font-medium">
                {etiquetaEstadoPedido(h.estado)}
                {h.estado === "cancelado" && h.estadoDesde
                  ? ` (desde ${etiquetaEstadoPedido(h.estadoDesde)})`
                  : ""}
              </p>
              {h.motivo ? (
                <p className="text-xs text-red-800/90">Motivo: {h.motivo}</p>
              ) : null}
              <p className="text-xs text-muted">
                {new Date(h.cuando).toLocaleString("es-MX")}
                {h.usuarioNombre ? ` · ${h.usuarioNombre}` : ""}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}