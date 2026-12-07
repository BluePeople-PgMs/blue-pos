"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  colorFondoTile,
  imagenProductoPortal,
} from "@/lib/portal-imagen-producto";

export type ProductoMenu = {
  id: string;
  nombre: string;
  codigo: string;
  precio: number;
  categoria: string;
  tipo: "preparado" | "directo" | "combo" | string;
  enStock?: boolean;
};

type TipoVista = "preparado" | "directo" | "combo";

const SECCIONES: { id: TipoVista; titulo: string }[] = [
  { id: "preparado", titulo: "Comidas" },
  { id: "directo", titulo: "Productos terminados" },
  { id: "combo", titulo: "Combos" },
];

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

type Props = {
  productos: ProductoMenu[];
  busqueda: string;
  onBusqueda: (v: string) => void;
  cantidadEnCarrito: (id: string) => number;
  onAgregar: (id: string) => void;
  onQuitar: (id: string) => void;
  /** Vista expandida controlada por el flujo padre. */
  vista: "inicio" | TipoVista;
  onVista: (v: "inicio" | TipoVista) => void;
};

export function PortalMenuExplorar({
  productos,
  busqueda,
  onBusqueda,
  cantidadEnCarrito,
  onAgregar,
  onQuitar,
  vista,
  onVista,
}: Props) {
  const porTipo = useMemo(() => {
    const map: Record<TipoVista, ProductoMenu[]> = {
      preparado: [],
      directo: [],
      combo: [],
    };
    for (const p of productos) {
      if (p.tipo === "preparado") map.preparado.push(p);
      else if (p.tipo === "directo") map.directo.push(p);
      else if (p.tipo === "combo") map.combo.push(p);
    }
    return map;
  }, [productos]);

  const masPedidos = useMemo(() => {
    return [...productos]
      .filter((p) => p.enStock !== false)
      .sort((a, b) => {
        const ta = a.tipo === "preparado" ? 0 : 1;
        const tb = b.tipo === "preparado" ? 0 : 1;
        return ta - tb;
      })
      .slice(0, 10);
  }, [productos]);

  const listaExpandida = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    let lista = porTipo[vista === "inicio" ? "preparado" : vista];
    if (vista !== "inicio") {
      lista = porTipo[vista];
    } else return [];
    if (q) {
      lista = lista.filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.codigo.toLowerCase().includes(q),
      );
    }
    return lista;
  }, [vista, porTipo, busqueda]);

  if (vista !== "inicio") {
    const titulo =
      SECCIONES.find((s) => s.id === vista)?.titulo ?? "Menú";
    return (
      <div className="flex flex-col gap-3">
        <CabezaLista
          titulo={titulo}
          onVolver={() => {
            onBusqueda("");
            onVista("inicio");
          }}
        />
        <label className="block">
          <span className="flex items-center gap-2 rounded-2xl border border-line bg-card px-3 py-2 shadow-sm">
            <svg
              className="h-4 w-4 text-muted"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3-3" strokeLinecap="round" />
            </svg>
            <input
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              placeholder="Buscar…"
              value={busqueda}
              onChange={(e) => onBusqueda(e.target.value)}
            />
          </span>
        </label>
        <ul className="max-h-[min(56vh,460px)] space-y-2 overflow-y-auto overscroll-contain">
          {listaExpandida.map((p) => (
            <FilaProducto
              key={p.id}
              producto={p}
              qty={cantidadEnCarrito(p.id)}
              onAgregar={onAgregar}
              onQuitar={onQuitar}
            />
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-2">
      <label className="block">
        <span className="flex items-center gap-2 rounded-2xl border border-line bg-card px-3 py-2.5 shadow-sm">
          <svg
            className="h-5 w-5 text-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3-3" strokeLinecap="round" />
          </svg>
          <input
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            placeholder="Platillos y productos…"
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
          />
        </span>
      </label>

      <section>
        <EncabezadoSeccion titulo="Lo que más pides" />
        <div className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {masPedidos.map((p) => (
            <TarjetaCuadrada
              key={p.id}
              producto={p}
              qty={cantidadEnCarrito(p.id)}
              onTap={() => onAgregar(p.id)}
            />
          ))}
        </div>
      </section>

      {SECCIONES.map((sec) => {
        const items = porTipo[sec.id].filter((p) => p.enStock !== false);
        const muestra = items.slice(0, 8);
        return (
          <section key={sec.id}>
            <EncabezadoSeccion
              titulo={sec.titulo}
              linkVerTodo={() => onVista(sec.id)}
            />
            <div className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {muestra.length === 0 ? (
                <p className="text-xs text-muted">Nada disponible ahora.</p>
              ) : (
                muestra.map((p) => (
                  <TarjetaCuadrada
                    key={p.id}
                    producto={p}
                    qty={cantidadEnCarrito(p.id)}
                    onTap={() => onVista(sec.id)}
                  />
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function EncabezadoSeccion({
  titulo,
  linkVerTodo,
}: {
  titulo: string;
  linkVerTodo?: () => void;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="text-sm font-bold text-foreground">{titulo}</h2>
      {linkVerTodo ? (
        <button
          type="button"
          onClick={linkVerTodo}
          className="text-xs font-semibold text-olive"
        >
          Ver todo ›
        </button>
      ) : null}
    </div>
  );
}

function CabezaLista({
  titulo,
  onVolver,
}: {
  titulo: string;
  onVolver: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onVolver}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-lg shadow-sm ring-1 ring-line"
        aria-label="Volver"
      >
        ←
      </button>
      <h2 className="text-base font-bold">{titulo}</h2>
    </div>
  );
}

function TarjetaCuadrada({
  producto: p,
  qty,
  onTap,
}: {
  producto: ProductoMenu;
  qty: number;
  onTap: () => void;
}) {
  const agotado = p.enStock === false;
  const src = imagenProductoPortal(p);
  return (
    <button
      type="button"
      disabled={agotado}
      onClick={onTap}
      className="w-[5.5rem] shrink-0 text-left disabled:opacity-50"
    >
      <div
        className={`relative aspect-square w-[5.5rem] overflow-hidden rounded-2xl ${colorFondoTile(p)} shadow-sm ring-1 ring-black/5`}
      >
        <Image src={src} alt="" fill className="object-cover p-2" sizes="88px" />
        {qty > 0 ? (
          <span className="absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-bold text-card">
            {qty}
          </span>
        ) : null}
        {agotado ? (
          <span className="absolute inset-x-1 bottom-1 rounded-md bg-black/55 py-0.5 text-center text-[8px] font-bold text-white">
            Agotado
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 line-clamp-2 text-[11px] font-medium leading-tight text-foreground">
        {p.nombre}
      </p>
      <p className="text-[10px] font-semibold text-muted">{dinero(p.precio)}</p>
    </button>
  );
}

function FilaProducto({
  producto: p,
  qty,
  onAgregar,
  onQuitar,
}: {
  producto: ProductoMenu;
  qty: number;
  onAgregar: (id: string) => void;
  onQuitar: (id: string) => void;
}) {
  const agotado = p.enStock === false;
  const src = imagenProductoPortal(p);
  return (
    <li className="flex gap-3 rounded-2xl border border-line/80 bg-card p-2.5 shadow-sm">
      <div
        className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl ${colorFondoTile(p)}`}
      >
        <Image src={src} alt="" fill className="object-cover p-1.5" sizes="64px" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <p className="text-sm font-semibold leading-tight">{p.nombre}</p>
          <p className="text-xs font-bold text-olive">{dinero(p.precio)}</p>
        </div>
        {agotado ? (
          <span className="text-[10px] font-bold uppercase text-danger">
            Agotado
          </span>
        ) : (
          <div className="flex justify-end gap-2">
            {qty > 0 ? (
              <>
                <button
                  type="button"
                  className="h-8 w-8 rounded-lg bg-line font-bold"
                  onClick={() => onQuitar(p.id)}
                >
                  −
                </button>
                <span className="flex w-6 items-center justify-center text-sm font-bold">
                  {qty}
                </span>
              </>
            ) : null}
            <button
              type="button"
              className="rounded-lg bg-foreground px-3 py-1 text-xs font-bold text-card"
              onClick={() => onAgregar(p.id)}
            >
              {qty > 0 ? "+" : "Agregar"}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}