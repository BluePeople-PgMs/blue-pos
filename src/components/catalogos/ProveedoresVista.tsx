"use client";

import { useEffect, useMemo, useState } from "react";
import { etiquetaTipo, normalizar } from "@/components/inventario/inventario-ui";
import {
  formularioProveedorVacio,
  guardarProveedor,
  listarProductosParaProveedor,
  listarProveedores,
  type DatosProveedorForm,
  type ProductoParaProveedor,
  type Proveedor,
} from "@/lib/proveedores";

export function ProveedoresVista() {
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [productos, setProductos] = useState<ProductoParaProveedor[]>([]);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<DatosProveedorForm>(formularioProveedorVacio());
  const [busquedaProducto, setBusquedaProducto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function recargar() {
    const [lista, catalogo] = await Promise.all([
      listarProveedores(),
      listarProductosParaProveedor(),
    ]);
    setAviso(lista.error ?? catalogo.error);
    setProveedores(lista.proveedores);
    setProductos(catalogo.productos);
    setCargando(false);
  }

  useEffect(() => {
    void recargar();
  }, []);

  const productosVisibles = useMemo(() => {
    const consulta = normalizar(busquedaProducto.trim());
    if (!consulta) return productos;
    return productos.filter(
      (p) =>
        normalizar(p.nombre).includes(consulta) ||
        normalizar(p.codigo).includes(consulta),
    );
  }, [productos, busquedaProducto]);

  function empezarEdicion(proveedor: Proveedor) {
    setEditandoId(proveedor.id);
    setForm({
      nombre: proveedor.nombre,
      contactoNombre: proveedor.contactoNombre,
      telefono: proveedor.telefono,
      correo: proveedor.correo,
      productoIds: [...proveedor.productoIds],
    });
    setBusquedaProducto("");
    setMensaje(null);
  }

  function nuevoProveedor() {
    setEditandoId("nuevo");
    setForm(formularioProveedorVacio());
    setBusquedaProducto("");
    setMensaje(null);
  }

  function cancelar() {
    setEditandoId(null);
    setForm(formularioProveedorVacio());
    setBusquedaProducto("");
  }

  function alternarProducto(productoId: string) {
    setForm((prev) => ({
      ...prev,
      productoIds: prev.productoIds.includes(productoId)
        ? prev.productoIds.filter((id) => id !== productoId)
        : [...prev.productoIds, productoId],
    }));
  }

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    setGuardando(true);
    setMensaje(null);
    const id = editandoId === "nuevo" ? null : editandoId;
    const { error } = await guardarProveedor(form, id);
    setGuardando(false);
    if (error) {
      setMensaje(error);
      return;
    }
    setMensaje(id ? "Proveedor actualizado." : "Proveedor creado.");
    cancelar();
    setCargando(true);
    await recargar();
  }

  if (cargando && proveedores.length === 0 && !editandoId) {
    return (
      <p
        role="status"
        className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted"
      >
        Cargando proveedores…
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

      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Proveedores</h1>
        <p className="max-w-2xl text-base leading-7 text-muted">
          Quién te vende insumos y empacados. Un producto puede tener más de un
          proveedor.
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {proveedores.length}{" "}
          {proveedores.length === 1 ? "proveedor" : "proveedores"}
        </p>
        {!editandoId ? (
          <button
            type="button"
            onClick={nuevoProveedor}
            className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white"
          >
            Nuevo proveedor
          </button>
        ) : null}
      </div>

      {mensaje && !editandoId ? (
        <p role="status" className="text-sm text-muted">
          {mensaje}
        </p>
      ) : null}

      {editandoId ? (
        <form
          onSubmit={enviar}
          className="flex flex-col gap-5 rounded-2xl border border-accent/40 bg-card px-5 py-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {editandoId === "nuevo" ? "Nuevo proveedor" : "Editar proveedor"}
            </h2>
            <button
              type="button"
              onClick={cancelar}
              className="text-sm font-medium text-muted"
            >
              Cancelar
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Nombre
              <input
                required
                value={form.nombre}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, nombre: e.target.value }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
                placeholder="Ej. Lácteos del Norte"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Persona de contacto
              <input
                value={form.contactoNombre}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    contactoNombre: e.target.value,
                  }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Teléfono
              <input
                type="tel"
                value={form.telefono}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, telefono: e.target.value }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Correo
              <input
                type="email"
                value={form.correo}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, correo: e.target.value }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
          </div>

          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-semibold">
              Productos que surte ({form.productoIds.length})
            </legend>
            <p className="text-sm text-muted">
              Insumos y empacados primero. Puedes dejarlo vacío y ligarlos
              después.
            </p>
            <input
              value={busquedaProducto}
              onChange={(e) => setBusquedaProducto(e.target.value)}
              placeholder="Buscar producto"
              className="rounded-xl border border-line bg-background px-3 py-2 text-sm"
            />
            <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-xl border border-line bg-background p-3">
              {productosVisibles.map((producto) => {
                const marcado = form.productoIds.includes(producto.id);
                return (
                  <li key={producto.id}>
                    <label className="flex cursor-pointer items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4 accent-accent"
                        checked={marcado}
                        onChange={() => alternarProducto(producto.id)}
                      />
                      <span>
                        <span className="font-medium">{producto.nombre}</span>
                        <span className="block text-xs text-muted">
                          {etiquetaTipo(producto.tipo)}
                          {producto.codigo ? ` · ${producto.codigo}` : ""}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            {mensaje ? (
              <p role="status" className="text-sm text-warn">
                {mensaje}
              </p>
            ) : null}
          </div>
        </form>
      ) : null}

      {proveedores.length === 0 ? (
        <p className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">
          Todavía no hay proveedores. Crea uno o ejecuta: node
          scripts/aplicar-migracion-proveedores.mjs
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {proveedores.map((proveedor) => (
            <li
              key={proveedor.id}
              className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-4 py-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium">{proveedor.nombre}</p>
                <p className="text-sm text-muted">
                  {proveedor.contactoNombre || "Sin persona de contacto"}
                  {proveedor.telefono ? ` · ${proveedor.telefono}` : ""}
                  {proveedor.correo ? ` · ${proveedor.correo}` : ""}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {proveedor.productoNombres.length > 0
                    ? proveedor.productoNombres.slice(0, 8).join(" · ") +
                      (proveedor.productoNombres.length > 8
                        ? ` · +${proveedor.productoNombres.length - 8}`
                        : "")
                    : "Aún sin productos ligados."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => empezarEdicion(proveedor)}
                className="shrink-0 rounded-full border border-line px-3 py-1.5 text-sm font-medium"
              >
                Editar
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}