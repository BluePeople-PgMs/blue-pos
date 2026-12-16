"use client";

import { useEffect, useMemo, useState } from "react";
import { leerInventario, type ProductoInventario } from "@/lib/inventario";
import {
  etiquetaTipo,
  normalizar,
  textoCantidad,
} from "@/components/inventario/inventario-ui";

export function InventarioCatalogoVista() {
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [productos, setProductos] = useState<ProductoInventario[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("Todas");
  const [origen, setOrigen] = useState("Todos");

  useEffect(() => {
    let activo = true;
    leerInventario().then((datos) => {
      if (!activo) return;
      setAviso(datos.error);
      setProductos(datos.productos);
      setCargando(false);
    });
    return () => {
      activo = false;
    };
  }, []);

  const categorias = useMemo(() => {
    const orden = new Map<string, number>();
    for (const producto of productos) {
      if (!orden.has(producto.categoria)) {
        orden.set(producto.categoria, producto.orden);
      }
    }
    return [...orden.entries()]
      .sort((a, b) => a[1] - b[1])
      .map(([nombre]) => nombre);
  }, [productos]);

  const visibles = useMemo(() => {
    const consulta = normalizar(busqueda.trim());
    return productos.filter((producto) => {
      if (origen === "Insumos" && producto.tipo !== "insumo") return false;
      if (origen === "Empacados" && producto.tipo !== "directo") return false;
      if (categoria !== "Todas" && producto.categoria !== categoria) return false;
      if (!consulta) return true;
      return (
        normalizar(producto.nombre).includes(consulta) ||
        normalizar(producto.codigo).includes(consulta)
      );
    });
  }, [productos, busqueda, categoria, origen]);

  if (cargando && productos.length === 0) {
    return (
      <p
        role="status"
        className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted"
      >
        Cargando el catálogo…
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <EncabezadoCatalogo />
      {aviso ? (
        <p
          role="status"
          className="rounded-2xl border border-warn/30 bg-warn-soft px-5 py-4 text-sm text-warn"
        >
          {aviso}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Buscar
          <input
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Nombre o código"
            className="rounded-xl border border-line bg-card px-3 py-2 text-base font-normal outline-none focus:border-accent"
          />
        </label>
        <p className="text-sm text-muted">
          {visibles.length} de {productos.length}
        </p>
      </div>

      <FiltrosCatalogo
        origen={origen}
        setOrigen={setOrigen}
        categoria={categoria}
        setCategoria={setCategoria}
        categorias={categorias}
      />

      {visibles.length === 0 ? (
        <p className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">
          Ningún producto coincide con los filtros.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibles.map((producto) => (
            <li
              key={producto.id}
              className="flex items-start justify-between gap-4 rounded-2xl border border-line bg-card px-4 py-4"
            >
              <span className="min-w-0">
                <span className="block font-medium leading-6">{producto.nombre}</span>
                <span className="mt-1 block text-xs text-muted">
                  {etiquetaTipo(producto.tipo)} · {producto.categoria}
                </span>
                <span className="mt-0.5 block font-mono text-xs text-muted">
                  {producto.codigo || "—"}
                  {producto.unidad ? ` · ${producto.unidad}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-semibold">
                  {producto.existencia === null
                    ? "—"
                    : textoCantidad(producto.existencia)}
                </span>
                <span className="text-xs text-muted">Existencia</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EncabezadoCatalogo() {
  return (
    <div>
      <h2 className="text-lg font-semibold">Catálogo de inventario</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        Insumos de cocina, bebidas empacadas y todo lo que aparece en el
        inventario. Solo consulta; para mover existencias usa Movimientos.
      </p>
    </div>
  );
}

function FiltrosCatalogo({
  origen,
  setOrigen,
  categoria,
  setCategoria,
  categorias,
}: {
  origen: string;
  setOrigen: (v: string) => void;
  categoria: string;
  setCategoria: (v: string) => void;
  categorias: string[];
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Origen">
        {["Todos", "Insumos", "Empacados"].map((nombre) => (
          <button
            key={nombre}
            type="button"
            aria-pressed={origen === nombre}
            onClick={() => setOrigen(nombre)}
            className={`rounded-full px-3 py-1.5 text-sm ${
              origen === nombre
                ? "bg-accent text-white"
                : "bg-card text-muted ring-1 ring-line"
            }`}
          >
            {nombre}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Categorías">
        {["Todas", ...categorias].map((nombre) => (
          <button
            key={nombre}
            type="button"
            aria-pressed={categoria === nombre}
            onClick={() => setCategoria(nombre)}
            className={`rounded-full px-3 py-1.5 text-sm ${
              categoria === nombre
                ? "bg-foreground text-background"
                : "bg-card text-muted ring-1 ring-line"
            }`}
          >
            {nombre}
          </button>
        ))}
      </div>
    </>
  );
}