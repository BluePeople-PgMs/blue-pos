"use client";

import { useEffect, useState } from "react";
import {
  leerInventario,
  registrarEntrada,
  registrarSalida,
  type CajaInventario,
  type MovimientoReciente,
  type ProductoInventario,
} from "@/lib/inventario";
import {
  etiquetaMovimiento,
  etiquetaTipo,
  textoCantidad,
} from "@/components/inventario/inventario-ui";

export function InventarioMovimientosVista() {
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [puedeCapturar, setPuedeCapturar] = useState(false);
  const [productos, setProductos] = useState<ProductoInventario[]>([]);
  const [cajas, setCajas] = useState<CajaInventario[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoReciente[]>([]);
  const [productoId, setProductoId] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [nota, setNota] = useState("");
  const [cajaId, setCajaId] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);
  const [modoMovimiento, setModoMovimiento] = useState<"entrada" | "salida">(
    "entrada",
  );

  async function cargar() {
    const datos = await leerInventario();
    setAviso(datos.error);
    setPuedeCapturar(datos.sesion);
    setProductos(datos.productos);
    setCajas(datos.cajas);
    setMovimientos(datos.movimientos);
    setCargando(false);
  }

  useEffect(() => {
    let activo = true;
    leerInventario().then((datos) => {
      if (!activo) return;
      setAviso(datos.error);
      setPuedeCapturar(datos.sesion);
      setProductos(datos.productos);
      setCajas(datos.cajas);
      setMovimientos(datos.movimientos);
      setCargando(false);
    });
    return () => {
      activo = false;
    };
  }, []);

  const seleccionado = productos.find((producto) => producto.id === productoId);

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    setResultado(null);
    const numero = Number(cantidad);
    if (!productoId) {
      setResultado("Elige un producto del catálogo.");
      return;
    }
    if (!(numero > 0)) {
      setResultado("La cantidad tiene que ser mayor a cero.");
      return;
    }

    setEnviando(true);
    const { error } =
      modoMovimiento === "entrada"
        ? await registrarEntrada({
            productoId,
            cantidad: numero,
            nota,
            cajaId: cajaId || null,
          })
        : await registrarSalida({
            productoId,
            cantidad: numero,
            nota,
            cajaId: cajaId || null,
          });
    setEnviando(false);
    if (error) {
      setResultado(error);
      return;
    }
    setCantidad("");
    setNota("");
    setResultado(
      modoMovimiento === "entrada"
        ? "Entrada registrada. La existencia ya sumó esa cantidad."
        : "Salida registrada. La existencia ya restó esa cantidad.",
    );
    setCargando(true);
    await cargar();
  }

  if (cargando && productos.length === 0) {
    return (
      <p
        role="status"
        className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted"
      >
        Cargando movimientos…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {aviso ? (
        <p
          role="status"
          className="rounded-2xl border border-warn/30 bg-warn-soft px-5 py-4 text-sm text-warn"
        >
          {aviso}
        </p>
      ) : null}

      <form
        onSubmit={guardar}
        className="flex flex-col gap-4 rounded-2xl border border-line bg-card px-5 py-5"
      >
        <div>
          <h2 className="text-lg font-semibold">Registrar movimiento</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            La entrada suma existencia; la salida manual resta (sin dejar saldos
            negativos).
          </p>
          <div
            className="mt-3 flex flex-wrap gap-2"
            role="group"
            aria-label="Tipo de movimiento"
          >
            {(
              [
                { id: "entrada", label: "Entrada" },
                { id: "salida", label: "Salida" },
              ] as const
            ).map((opcion) => (
              <button
                key={opcion.id}
                type="button"
                onClick={() => setModoMovimiento(opcion.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                  modoMovimiento === opcion.id
                    ? "bg-accent text-white"
                    : "bg-background text-muted ring-1 ring-line"
                }`}
              >
                {opcion.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
            Producto
            <select
              value={productoId}
              onChange={(evento) => setProductoId(evento.target.value)}
              className="rounded-xl border border-line bg-background px-3 py-2 text-base font-normal"
            >
              <option value="">Elige del catálogo</option>
              {productos.map((producto) => (
                <option key={producto.id} value={producto.id}>
                  {producto.nombre}
                  {producto.codigo ? ` · ${producto.codigo}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Cantidad
            <input
              value={cantidad}
              onChange={(evento) => setCantidad(evento.target.value)}
              inputMode="decimal"
              placeholder="0"
              className="rounded-xl border border-line bg-background px-3 py-2 text-base font-normal"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Caja
            <select
              value={cajaId}
              onChange={(evento) => setCajaId(evento.target.value)}
              className="rounded-xl border border-line bg-background px-3 py-2 text-base font-normal"
            >
              <option value="">Sin caja</option>
              {cajas.map((caja) => (
                <option key={caja.id} value={caja.id}>
                  {caja.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
            Nota
            <input
              value={nota}
              onChange={(evento) => setNota(evento.target.value)}
              placeholder="Opcional"
              className="rounded-xl border border-line bg-background px-3 py-2 text-base font-normal"
            />
          </label>
        </div>
        {seleccionado ? (
          <p className="text-sm text-muted">
            {etiquetaTipo(seleccionado.tipo)} · {seleccionado.categoria}
            {seleccionado.unidad ? ` · ${seleccionado.unidad}` : ""}
            {seleccionado.existencia === null
              ? ""
              : ` · existencia ${textoCantidad(seleccionado.existencia)}`}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!puedeCapturar || enviando}
            className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {enviando
              ? "Guardando…"
              : modoMovimiento === "entrada"
                ? "Registrar entrada"
                : "Registrar salida"}
          </button>
          {resultado ? (
            <p role="status" className="text-sm text-muted">
              {resultado}
            </p>
          ) : null}
        </div>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Movimientos recientes</h2>
        <p className="text-sm text-muted">
          Entradas suman existencia; cobros restan; cancelaciones devuelven.
        </p>
        {movimientos.length === 0 ? (
          <p className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">
            Aún no hay movimientos registrados.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {movimientos.map((movimiento) => {
              const { texto, signo, icono } = etiquetaMovimiento(movimiento.tipo);
              return (
                <li
                  key={movimiento.id}
                  className="flex items-baseline justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-sm"
                >
                  <span className="min-w-0">
                    <span
                      className="mr-1.5 inline-flex size-6 items-center justify-center rounded-full bg-background font-semibold text-accent ring-1 ring-line"
                      aria-hidden
                    >
                      {icono}
                    </span>
                    <span className="font-medium text-foreground">{texto}</span>
                    <span className="text-muted"> · {movimiento.producto}</span>
                    {movimiento.folioVenta ? (
                      <span className="text-muted">
                        {" "}
                        · folio {movimiento.folioVenta}
                      </span>
                    ) : null}
                    {movimiento.folioPedido ? (
                      <span className="text-muted">
                        {" "}
                        · pedido {movimiento.folioPedido}
                      </span>
                    ) : null}
                    {movimiento.nota ? (
                      <span className="text-muted"> · {movimiento.nota}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {signo}
                    {textoCantidad(movimiento.cantidad)}
                    {movimiento.unidad ? ` ${movimiento.unidad}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}