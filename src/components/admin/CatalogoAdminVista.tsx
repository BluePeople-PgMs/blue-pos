"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  desactivarProductoAdmin,
  guardarProductoAdmin,
  listarCatalogoAdmin,
  type GuardarProductoInput,
  type ProductoAdmin,
} from "@/lib/admin-catalogo";

const TIPOS = ["preparado", "directo", "combo", "insumo"] as const;

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

const vacio: GuardarProductoInput = {
  nombre: "",
  codigo: "",
  tipo: "preparado",
  precio: 0,
  activo: true,
  descripcion: "",
  imagenUrl: "",
  categoriaId: null,
  unidadId: null,
};

export function CatalogoAdminVista() {
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [categorias, setCategorias] = useState<
    { id: string; nombre: string }[]
  >([]);
  const [unidades, setUnidades] = useState<{ id: string; nombre: string }[]>(
    [],
  );
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<GuardarProductoInput>(vacio);
  const [busqueda, setBusqueda] = useState("");
  const [soloActivos, setSoloActivos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [avisoMetadata, setAvisoMetadata] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const r = await listarCatalogoAdmin();
    if (r.error) setError(r.error);
    else {
      setError(null);
      setAvisoMetadata(r.avisoMetadata ?? null);
      setProductos(r.productos);
      setCategorias(r.categorias);
      setUnidades(r.unidades);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      if (soloActivos && !p.activo) return false;
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.codigo.toLowerCase().includes(q)
      );
    });
  }, [productos, busqueda, soloActivos]);

  function editar(p: ProductoAdmin) {
    setForm({
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo,
      tipo: p.tipo as GuardarProductoInput["tipo"],
      precio: p.precio,
      activo: p.activo,
      descripcion: p.descripcion,
      imagenUrl: p.imagenUrl,
      categoriaId: p.categoriaId,
      unidadId: p.unidadId,
    });
  }

  async function guardar() {
    setGuardando(true);
    const r = await guardarProductoAdmin(form);
    setGuardando(false);
    if (r.error) {
      setError(r.error);
      return;
    }
    setError(null);
    setForm(vacio);
    await cargar();
  }

  async function desactivar(id: string) {
    if (!confirm("¿Desactivar este producto? No se borrará del historial.")) {
      return;
    }
    const r = await desactivarProductoAdmin(id);
    if (r.error) setError(r.error);
    else await cargar();
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <section className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-sm">
            Buscar
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="rounded-xl border border-line bg-card px-3 py-2"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={soloActivos}
              onChange={(e) => setSoloActivos(e.target.checked)}
            />
            Solo activos
          </label>
        </div>
        {avisoMetadata ? (
          <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn" role="status">
            {avisoMetadata}
          </p>
        ) : null}
        {error ? (
          <p className="text-sm text-red-800" role="alert">
            {error}
          </p>
        ) : null}
        <ul className="max-h-[28rem] space-y-2 overflow-y-auto rounded-2xl border border-line bg-card p-2">
          {visibles.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => editar(p)}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-line/20"
              >
                <span>
                  <span className="font-medium">{p.nombre}</span>{" "}
                  <span className="text-muted">({p.tipo})</span>
                  {!p.activo ? (
                    <span className="ml-2 text-xs text-warn">Inactivo</span>
                  ) : null}
                </span>
                <span className="shrink-0">{dinero(p.precio)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="w-full max-w-md space-y-3 rounded-2xl border border-line bg-card p-4">
        <h2 className="text-lg font-semibold">
          {form.id ? "Editar producto" : "Nuevo producto"}
        </h2>
        <Campo
          label="Nombre"
          value={form.nombre}
          onChange={(v) => setForm((f) => ({ ...f, nombre: v }))}
        />
        <Campo
          label="Código"
          value={form.codigo}
          onChange={(v) => setForm((f) => ({ ...f, codigo: v }))}
        />
        <label className="flex flex-col gap-1 text-sm">
          Tipo
          <select
            value={form.tipo}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                tipo: e.target.value as GuardarProductoInput["tipo"],
              }))
            }
            className="rounded-xl border border-line px-3 py-2"
          >
            {TIPOS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <Campo
          label="Precio (MXN)"
          type="number"
          value={String(form.precio)}
          onChange={(v) =>
            setForm((f) => ({ ...f, precio: Number(v) || 0 }))
          }
        />
        <label className="flex flex-col gap-1 text-sm">
          Categoría
          <select
            value={form.categoriaId ?? ""}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                categoriaId: e.target.value || null,
              }))
            }
            className="rounded-xl border border-line px-3 py-2"
          >
            <option value="">Sin categoría</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Unidad
          <select
            value={form.unidadId ?? ""}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                unidadId: e.target.value || null,
              }))
            }
            className="rounded-xl border border-line px-3 py-2"
          >
            <option value="">Sin unidad</option>
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Descripción
          <textarea
            value={form.descripcion}
            onChange={(e) =>
              setForm((f) => ({ ...f, descripcion: e.target.value }))
            }
            rows={3}
            className="rounded-xl border border-line px-3 py-2"
          />
        </label>
        <Campo
          label="URL de imagen"
          value={form.imagenUrl}
          onChange={(v) => setForm((f) => ({ ...f, imagenUrl: v }))}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.activo}
            onChange={(e) =>
              setForm((f) => ({ ...f, activo: e.target.checked }))
            }
          />
          Activo en catálogo
        </label>
        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            disabled={guardando}
            onClick={() => void guardar()}
            className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
          {form.id ? (
            <button
              type="button"
              onClick={() => void desactivar(form.id!)}
              className="rounded-full border border-line px-4 py-2 text-sm"
            >
              Desactivar
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setForm(vacio)}
            className="rounded-full border border-line px-4 py-2 text-sm"
          >
            Limpiar
          </button>
        </div>
      </section>
    </div>
  );
}

function Campo({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-line px-3 py-2"
      />
    </label>
  );
}