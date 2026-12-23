"use client";

import { useEffect, useMemo, useState } from "react";
import {
  leerInventarioPorSucursal,
  type ProductoEnSucursal,
} from "@/lib/inventario-sucursal";
import type { Sucursal } from "@/lib/sucursales";
import {
  etiquetaTipo,
  normalizar,
  textoCantidad,
} from "@/components/inventario/inventario-ui";

export function InventarioPorSucursalVista() {
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [productos, setProductos] = useState<ProductoEnSucursal[]>([]);
  const [sucursalId, setSucursalId] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [origen, setOrigen] = useState("Todos");

  useEffect(() => {
    let activo = true;
    leerInventarioPorSucursal().then((datos) => {
      if (!activo) return;
      setAviso(datos.error);
      setSucursales(datos.sucursales);
      setProductos(datos.productos);
      setSucursalId((actual) => actual || datos.sucursales[0]?.id || "");
      setCargando(false);
    });
    return () => {
      activo = false;
    };
  }, []);

  const deEstaSucursal = useMemo(
    () => productos.filter((p) => p.sucursalId === sucursalId),
    [productos, sucursalId],
  );

  const visibles = useMemo(() => {
    const consulta = normalizar(busqueda.trim());
    return deEstaSucursal.filter((producto) => {
      if (origen === "Insumos" && producto.tipo !== "insumo") return false;
      if (origen === "Empacados" && producto.tipo !== "directo") return false;
      if (!consulta) return true;
      return (
        normalizar(producto.nombre).includes(consulta) ||
        normalizar(producto.codigo).includes(consulta)
      );
    });
  }, [deEstaSucursal, busqueda, origen]);

  const resumen = useMemo(
    () =>
      sucursales.map((sucursal) => {
        const filas = productos.filter((p) => p.sucursalId === sucursal.id);
        const conStock = filas.filter((p) => (p.existencia ?? 0) > 0).length;
        return { sucursal, total: filas.length, conStock };
      }),
    [sucursales, productos],
  );

  if (cargando && productos.length === 0 && sucursales.length === 0) {
    return (
      <p
        role="status"
        className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted"
      >
        Cargando existencias por sucursal…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold">Existencia por sucursal</h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Elige un local y verás cuánto hay de cada insumo o empacado en ese
          anaquel. Todas las sucursales parten con el mismo catálogo y stock
          positivo.
        </p>
      </div>

      {aviso ? (
        <p
          role="status"
          className="rounded-2xl border border-warn/30 bg-warn-soft px-5 py-4 text-sm text-warn"
        >
          {aviso}
        </p>
      ) : null}

      {resumen.length > 0 ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {resumen.map(({ sucursal, total, conStock }) => (
            <li key={sucursal.id}>
              <button
                type="button"
                onClick={() => setSucursalId(sucursal.id)}
                className={`w-full rounded-2xl border px-4 py-3 text-left text-sm ${
                  sucursalId === sucursal.id
                    ? "border-accent bg-accent-soft"
                    : "border-line bg-card"
                }`}
              >
                <span className="font-medium">{sucursal.nombre}</span>
                <span className="block text-muted">
                  {conStock} de {total} con existencia
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Sucursal
          <select
            value={sucursalId}
            onChange={(evento) => setSucursalId(evento.target.value)}
            className="rounded-xl border border-line bg-card px-3 py-2 text-base font-normal"
          >
            {sucursales.length === 0 ? (
              <option value="">Sin sucursales</option>
            ) : null}
            {sucursales.map((sucursal) => (
              <option key={sucursal.id} value={sucursal.id}>
                {sucursal.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Buscar
          <input
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Nombre o código"
            className="rounded-xl border border-line bg-card px-3 py-2 text-base font-normal"
          />
        </label>
      </div>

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

      <p className="text-sm text-muted">
        {visibles.length} de {deEstaSucursal.length} en esta sucursal
      </p>

      {visibles.length === 0 ? (
        <p className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">
          {sucursales.length === 0
            ? "Todavía no hay sucursales."
            : productos.length === 0
              ? "Esta sucursal no tiene anaquel. Ejecuta node scripts/aplicar-migracion-existencias-sucursal.mjs"
              : "Ningún producto coincide con los filtros."}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {visibles.map((producto) => (
            <li
              key={`${producto.sucursalId}-${producto.id}`}
              className="flex items-start justify-between gap-4 rounded-2xl border border-line bg-card px-4 py-4"
            >
              <span className="min-w-0">
                <span className="block font-medium leading-6">
                  {producto.nombre}
                </span>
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
                <span className="text-xs text-muted">En esta sucursal</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}