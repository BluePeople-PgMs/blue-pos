"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  useCarritoCliente,
  type ExtraSeleccionado,
} from "@/components/cliente/CarritoClienteContext";
import { cargarMenuCliente, dinero, type ProductoMenuCliente } from "@/lib/cliente";

export function CatalogoClienteVista() {
  const { agregarLinea } = useCarritoCliente();
  const [productos, setProductos] = useState<ProductoMenuCliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [fuente, setFuente] = useState<"supabase" | "mock">("mock");
  const [categoria, setCategoria] = useState<string>("Todas");
  const [detalle, setDetalle] = useState<ProductoMenuCliente | null>(null);
  const [extrasSel, setExtrasSel] = useState<Set<string>>(new Set());
  const [cantidad, setCantidad] = useState(1);
  const [confirmacion, setConfirmacion] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    cargarMenuCliente().then((dato) => {
      if (!activo) return;
      setProductos(dato.productos);
      setAviso(dato.error);
      setFuente(dato.fuente);
      setCargando(false);
    });
    return () => {
      activo = false;
    };
  }, []);

  const categorias = useMemo(() => {
    const set = new Set(productos.map((p) => p.categoria));
    return ["Todas", ...[...set].sort((a, b) => a.localeCompare(b, "es"))];
  }, [productos]);

  const visibles = useMemo(() => {
    if (categoria === "Todas") return productos;
    return productos.filter((p) => p.categoria === categoria);
  }, [categoria, productos]);

  const agrupados = useMemo(() => {
    const map = new Map<string, ProductoMenuCliente[]>();
    for (const p of visibles) {
      const lista = map.get(p.categoria) ?? [];
      lista.push(p);
      map.set(p.categoria, lista);
    }
    return [...map.entries()];
  }, [visibles]);

  function abrirDetalle(producto: ProductoMenuCliente) {
    setDetalle(producto);
    setExtrasSel(new Set());
    setCantidad(1);
    setConfirmacion(null);
  }

  function cerrarDetalle() {
    setDetalle(null);
    setExtrasSel(new Set());
    setCantidad(1);
  }

  useEffect(() => {
    if (!detalle) return;
    function alTeclado(evento: KeyboardEvent) {
      if (evento.key === "Escape") cerrarDetalle();
    }
    window.addEventListener("keydown", alTeclado);
    return () => window.removeEventListener("keydown", alTeclado);
  }, [detalle]);

  function alternarExtra(id: string) {
    setExtrasSel((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function agregarAlCarrito() {
    if (!detalle) return;
    if (detalle.agotado) return;
    const max =
      detalle.porcionesDisponibles === null
        ? 20
        : Math.min(20, detalle.porcionesDisponibles);
    if (cantidad > max) {
      setConfirmacion(
        max < 1
          ? "Este platillo está agotado por ahora."
          : `Solo quedan ${max} porciones disponibles.`,
      );
      return;
    }
    const extras: ExtraSeleccionado[] = detalle.extras.filter((e) =>
      extrasSel.has(e.id),
    );
    agregarLinea({
      productoId: detalle.id,
      nombre: detalle.nombre,
      precioBase: detalle.precio,
      extras,
      cantidad,
    });
    setConfirmacion(`${detalle.nombre} agregado al carrito`);
    setTimeout(() => {
      cerrarDetalle();
    }, 600);
  }

  const precioUnitarioDetalle = detalle
    ? detalle.precio +
      detalle.extras
        .filter((e) => extrasSel.has(e.id))
        .reduce((s, e) => s + e.precio, 0)
    : 0;
  const precioDetalle = precioUnitarioDetalle * cantidad;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold">Nuestro menú</h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Elige platillos, personaliza con extras y arma tu pedido.
          {cargando
            ? " Cargando precios del restaurante."
            : fuente === "mock"
              ? " Estás viendo datos de prueba locales."
              : " Precios en vivo desde el POS."}
        </p>
      </div>

      {aviso ? (
        <p
          className="rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn"
          role="status"
        >
          {aviso}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
        {categorias.map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={categoria === cat}
            onClick={() => setCategoria(cat)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              categoria === cat
                ? "bg-foreground text-background"
                : "bg-card text-muted ring-1 ring-line"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {cargando ? (
        <p className="text-sm text-muted" role="status">
          Cargando menú…
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {agrupados.map(([nombreCat, items]) => (
            <section key={nombreCat} aria-labelledby={`cat-${nombreCat}`}>
              <h3 id={`cat-${nombreCat}`} className="text-lg font-semibold text-olive">
                {nombreCat}
              </h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {items.map((producto) => (
                  <li key={producto.id}>
                    <button
                      type="button"
                      onClick={() => !producto.agotado && abrirDetalle(producto)}
                      disabled={producto.agotado}
                      className={`flex h-full w-full flex-col gap-2 rounded-2xl border px-4 py-4 text-left transition ${
                        producto.agotado
                          ? "cursor-not-allowed border-line bg-muted/20 opacity-70"
                          : "border-line bg-card hover:border-accent/40 hover:shadow-sm"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="font-semibold leading-snug">{producto.nombre}</span>
                        <span className="shrink-0 text-sm font-bold tabular-nums">
                          {producto.agotado ? "Agotado" : dinero(producto.precio)}
                        </span>
                      </div>
                      <p className="line-clamp-2 text-sm leading-relaxed text-muted">
                        {producto.descripcion}
                      </p>
                      {producto.extras.length > 0 ? (
                        <span className="text-xs font-semibold text-accent">
                          + extras opcionales
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <div className="flex justify-end">
        <Link
          href="/pedir/carrito"
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white"
        >
          Ver carrito →
        </Link>
      </div>

      {detalle ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-platillo"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) cerrarDetalle();
          }}
        >
          <div className="flex w-full max-w-lg flex-col gap-4 rounded-2xl border border-line bg-card p-5 shadow-xl">
            <span id="modal-platillo" className="text-xl font-semibold">
              {detalle.nombre}
            </span>
            <p className="text-sm leading-relaxed text-muted">{detalle.descripcion}</p>
            {detalle.agotado ? (
              <p className="text-sm font-semibold text-danger">Agotado</p>
            ) : detalle.porcionesDisponibles !== null ? (
              <p className="text-sm text-muted">
                Disponibles: {detalle.porcionesDisponibles}
              </p>
            ) : null}
            <p className="text-lg font-bold tabular-nums">{dinero(detalle.precio)}</p>

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">Cantidad</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Quitar uno"
                  onClick={() => setCantidad((n) => Math.max(1, n - 1))}
                  className="size-9 rounded-full bg-background text-lg font-semibold ring-1 ring-line"
                >
                  −
                </button>
                <span className="min-w-8 text-center font-semibold tabular-nums">
                  {cantidad}
                </span>
                <button
                  type="button"
                  aria-label="Agregar uno"
                  onClick={() => {
                    const max =
                      detalle.porcionesDisponibles === null
                        ? 20
                        : Math.min(20, detalle.porcionesDisponibles);
                    setCantidad((n) => Math.min(max, n + 1));
                  }}
                  className="size-9 rounded-full bg-background text-lg font-semibold ring-1 ring-line"
                >
                  +
                </button>
              </div>
            </div>

            {detalle.extras.length > 0 ? (
              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-semibold">Extras opcionales</legend>
                <ul className="flex flex-col gap-2">
                  {detalle.extras.map((extra) => (
                    <li key={extra.id}>
                      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-background px-3 py-2 text-sm">
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={extrasSel.has(extra.id)}
                            onChange={() => alternarExtra(extra.id)}
                            className="size-4 accent-[var(--accent)]"
                          />
                          {extra.nombre}
                        </span>
                        <span className="font-semibold tabular-nums">
                          +{dinero(extra.precio)}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            ) : null}

            <p className="flex justify-between border-t border-line pt-3 text-sm">
              <span className="text-muted">
                {cantidad > 1 ? `Total (${cantidad})` : "Total por unidad"}
              </span>
              <span className="text-lg font-bold tabular-nums">{dinero(precioDetalle)}</span>
            </p>

            {confirmacion ? (
              <p className="text-sm font-semibold text-olive" role="status">
                {confirmacion}
              </p>
            ) : null}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={cerrarDetalle}
                className="flex-1 rounded-full bg-background px-4 py-2.5 text-sm font-semibold ring-1 ring-line"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={agregarAlCarrito}
                disabled={detalle.agotado}
                className="flex-1 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {detalle.agotado ? "Agotado" : "Agregar al carrito"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}