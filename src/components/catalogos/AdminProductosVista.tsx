"use client";

import { useEffect, useMemo, useState } from "react";
import {
  cambiarActivoProducto,
  guardarProductoAdmin,
  leerOpcionesCatalogo,
  listarProductosAdmin,
  usaExistencia,
  type DatosProductoForm,
  type ProductoAdmin,
} from "@/lib/productos-admin";
import {
  guardarProveedoresDeProducto,
  listarProveedores,
  type Proveedor,
} from "@/lib/proveedores";

const TIPOS = [
  { valor: "preparado", etiqueta: "Comida preparada" },
  { valor: "directo", etiqueta: "Producto empacado" },
  { valor: "insumo", etiqueta: "Insumo" },
  { valor: "combo", etiqueta: "Combo" },
] as const;

const FORM_VACIO: DatosProductoForm = {
  nombre: "",
  codigo: "",
  tipo: "preparado",
  categoriaId: "",
  unidadId: "",
  precio: 0,
  descripcion: "",
  imagenUrl: "",
  activo: true,
  existencia: 0,
};

function dinero(valor: number | null) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(valor ?? 0);
}

export function AdminProductosVista() {
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroActivo, setFiltroActivo] = useState<"todos" | "activos" | "inactivos">(
    "todos",
  );
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<DatosProductoForm>(FORM_VACIO);
  const [categorias, setCategorias] = useState<{ id: string; nombre: string }[]>(
    [],
  );
  const [unidades, setUnidades] = useState<{ id: string; nombre: string }[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [proveedorIds, setProveedorIds] = useState<string[]>([]);

  async function recargar() {
    const [lista, opciones, listaProv] = await Promise.all([
      listarProductosAdmin(),
      leerOpcionesCatalogo(),
      listarProveedores(),
    ]);
    setAviso(lista.error);
    setProductos(lista.productos);
    if (opciones.error && !lista.error) setAviso(opciones.error);
    if (listaProv.error && !lista.error && !opciones.error) {
      setAviso(listaProv.error);
    }
    setCategorias(opciones.categorias);
    setUnidades(opciones.unidades);
    setProveedores(listaProv.proveedores);
    setCargando(false);
  }

  useEffect(() => {
    recargar();
  }, []);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      if (filtroActivo === "activos" && !p.activo) return false;
      if (filtroActivo === "inactivos" && p.activo) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q)
      );
    });
  }, [productos, busqueda, filtroActivo]);

  function empezarEdicion(producto: ProductoAdmin) {
    setEditandoId(producto.id);
    setForm({
      nombre: producto.nombre,
      codigo: producto.codigo,
      tipo: producto.tipo,
      categoriaId: producto.categoriaId ?? "",
      unidadId: producto.unidadId ?? "",
      precio: producto.precio ?? 0,
      descripcion: producto.descripcion,
      imagenUrl: producto.imagenUrl,
      activo: producto.activo,
      existencia: producto.existencia ?? 0,
    });
    setProveedorIds([...producto.proveedorIds]);
    setMensaje(null);
  }

  function nuevoProducto() {
    setEditandoId("nuevo");
    setForm(FORM_VACIO);
    setProveedorIds([]);
    setMensaje(null);
  }

  async function toggleActivo(producto: ProductoAdmin) {
    setMensaje(null);
    const { error } = await cambiarActivoProducto(producto.id, !producto.activo);
    if (error) {
      setMensaje(error);
      return;
    }
    setMensaje(
      producto.activo
        ? `${producto.nombre} desactivado. Ya no sale en el menú.`
        : `${producto.nombre} activado de nuevo.`,
    );
    setCargando(true);
    await recargar();
  }

  async function enviarFormulario(evento: React.FormEvent) {
    evento.preventDefault();
    setGuardando(true);
    setMensaje(null);
    const id = editandoId === "nuevo" ? null : editandoId;
    const { error, id: guardadoId } = await guardarProductoAdmin(form, id);
    if (error) {
      setGuardando(false);
      setMensaje(error);
      return;
    }
    if (guardadoId) {
      const rel = await guardarProveedoresDeProducto(guardadoId, proveedorIds);
      if (rel.error) {
        setGuardando(false);
        setMensaje(rel.error);
        return;
      }
    }
    setGuardando(false);
    setMensaje(
      id ? "Producto actualizado." : `Producto creado (${guardadoId?.slice(0, 8)}…).`,
    );
    setEditandoId(null);
    setForm(FORM_VACIO);
    setProveedorIds([]);
    setCargando(true);
    await recargar();
  }

  if (cargando && productos.length === 0) {
    return (
      <p className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">
        Cargando catálogo…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {aviso ? (
        <p className="rounded-2xl border border-warn/30 bg-warn-soft px-5 py-4 text-sm text-warn">
          {aviso}
        </p>
      ) : null}

      <h2 className="text-lg font-semibold">Administrar productos</h2>
      <p className="text-sm leading-6 text-muted">
        Crea y edita lo que ves en el menú del cliente. Desactivar no borra el
        producto: solo deja de venderse.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={nuevoProducto}
          className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white"
        >
          Nuevo producto
        </button>
        {["todos", "activos", "inactivos"].map((opcion) => (
          <button
            key={opcion}
            type="button"
            onClick={() =>
              setFiltroActivo(opcion as "todos" | "activos" | "inactivos")
            }
            className={`rounded-full px-3 py-1.5 text-sm capitalize ${
              filtroActivo === opcion
                ? "bg-foreground text-background"
                : "bg-card text-muted ring-1 ring-line"
            }`}
          >
            {opcion}
          </button>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-sm font-medium">
        Buscar
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="rounded-xl border border-line bg-card px-3 py-2 text-base font-normal"
          placeholder="Nombre o código"
        />
      </label>

      {mensaje ? (
        <p role="status" className="text-sm text-muted">
          {mensaje}
        </p>
      ) : null}

      {editandoId ? (
        <form
          onSubmit={enviarFormulario}
          className="flex flex-col gap-4 rounded-2xl border border-accent/40 bg-card px-5 py-5"
        >
          <h3 className="font-semibold">
            {editandoId === "nuevo" ? "Nuevo producto" : "Editar producto"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Nombre
              <input
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Código
              <input
                value={form.codigo}
                onChange={(e) => setForm({ ...form, codigo: e.target.value })}
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Tipo
              <select
                value={form.tipo}
                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              >
                {TIPOS.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.etiqueta}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Categoría
              <select
                value={form.categoriaId}
                onChange={(e) =>
                  setForm({ ...form, categoriaId: e.target.value })
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              >
                <option value="">Sin categoría</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Unidad
              <select
                value={form.unidadId}
                onChange={(e) => setForm({ ...form, unidadId: e.target.value })}
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              >
                <option value="">Sin unidad</option>
                {unidades.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Precio (MXN)
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={form.precio}
                onChange={(e) =>
                  setForm({ ...form, precio: Number(e.target.value) })
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            {usaExistencia(form.tipo) ? (
              <label className="flex flex-col gap-1 text-sm font-medium">
                Existencia
                <input
                  type="number"
                  min={0}
                  step="0.001"
                  required
                  value={form.existencia}
                  onChange={(e) =>
                    setForm({ ...form, existencia: Number(e.target.value) })
                  }
                  className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
                />
                <span className="font-normal text-muted">
                  Cuántas unidades hay ahora. Si sube o baja, queda un
                  movimiento en Inventario.
                </span>
              </label>
            ) : (
              <p className="text-sm text-muted">
                Las comidas preparadas y los combos no tienen existencia propia:
                usan insumos.
              </p>
            )}
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Descripción
              <textarea
                rows={3}
                value={form.descripcion}
                onChange={(e) =>
                  setForm({ ...form, descripcion: e.target.value })
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Imagen (URL)
              <input
                value={form.imagenUrl}
                onChange={(e) =>
                  setForm({ ...form, imagenUrl: e.target.value })
                }
                placeholder="https://…"
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
              <input
                type="checkbox"
                checked={form.activo}
                onChange={(e) => setForm({ ...form, activo: e.target.checked })}
              />
              Producto activo en el menú
            </label>
            <fieldset className="flex flex-col gap-2 sm:col-span-2">
              <legend className="text-sm font-medium">Proveedores</legend>
              {proveedores.length === 0 ? (
                <p className="text-sm text-muted">
                  Aún no hay proveedores. Créalos en la pestaña Proveedores.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {proveedores.map((proveedor) => {
                    const marcado = proveedorIds.includes(proveedor.id);
                    return (
                      <label
                        key={proveedor.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 ${
                          marcado
                            ? "bg-accent-soft ring-accent"
                            : "bg-background ring-line"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="size-4 accent-accent"
                          checked={marcado}
                          onChange={() =>
                            setProveedorIds((prev) =>
                              prev.includes(proveedor.id)
                                ? prev.filter((id) => id !== proveedor.id)
                                : [...prev, proveedor.id],
                            )
                          }
                        />
                        {proveedor.nombre}
                      </label>
                    );
                  })}
                </div>
              )}
            </fieldset>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditandoId(null);
                setForm(FORM_VACIO);
                setProveedorIds([]);
              }}
              className="rounded-full border border-line px-4 py-2 text-sm font-medium"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      <ul className="flex flex-col gap-2">
        {visibles.map((producto) => (
          <li
            key={producto.id}
            className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="font-medium">
                {producto.nombre}
                {!producto.activo ? (
                  <span className="ml-2 text-xs font-semibold uppercase text-danger">
                    Inactivo
                  </span>
                ) : null}
              </p>
              <p className="text-sm text-muted">
                {producto.codigo || producto.tipo} · {producto.categoria} ·{" "}
                {dinero(producto.precio)}
                {producto.existencia !== null
                  ? ` · existencia ${producto.existencia}`
                  : ""}
              </p>
              <p className="text-xs text-muted">
                {producto.proveedorNombres.length > 0
                  ? producto.proveedorNombres.join(" · ")
                  : "Sin proveedor"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => empezarEdicion(producto)}
                className="rounded-full border border-line px-3 py-1.5 text-sm font-medium"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => toggleActivo(producto)}
                className="rounded-full border border-line px-3 py-1.5 text-sm font-medium"
              >
                {producto.activo ? "Desactivar" : "Activar"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}