"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  leerMenuCliente,
  revisarInventarioLineaMenuCliente,
  type ProductoMenuCliente,
} from "@/lib/domicilio";
import {
  validarDatosEntrega,
  type ErroresEntrega,
} from "@/lib/domicilio-cliente-validacion";
import { calcularTotalesDomicilio } from "@/lib/domicilio-totales";
import { urlImagenCatalogo } from "@/lib/imagen-catalogo";
import { IndicadorPasosPedir } from "@/components/cliente/IndicadorPasosPedir";

type Paso = "menu" | "entrega" | "confirmar" | "exito";

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

type BorradorPedir = {
  cliente: string;
  telefono: string;
  domicilio: string;
  notas?: string;
  lineas: { producto_id: string; cantidad: number }[];
};

export function PedirClienteVista() {
  const searchParams = useSearchParams();
  const [paso, setPaso] = useState<Paso>("menu");
  const [productos, setProductos] = useState<ProductoMenuCliente[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [carrito, setCarrito] = useState<Map<string, number>>(new Map());
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [domicilio, setDomicilio] = useState("");
  const [indicaciones, setIndicaciones] = useState("");
  const [erroresEntrega, setErroresEntrega] = useState<ErroresEntrega>({});
  const [enviando, setEnviando] = useState(false);
  const [folio, setFolio] = useState<string | null>(null);
  const [cargandoMenu, setCargandoMenu] = useState(true);

  const recargarMenu = useCallback(() => {
    setCargandoMenu(true);
    void leerMenuCliente().then((r) => {
      setCargandoMenu(false);
      if (r.error) setError(r.error);
      else {
        setError(null);
        setProductos(r.productos);
      }
    });
  }, []);

  useEffect(() => {
    recargarMenu();
  }, [recargarMenu]);

  useEffect(() => {
    if (searchParams.get("pago") !== "cancelado") return;
    const raw = sessionStorage.getItem("pedir_borrador");
    if (!raw) {
      setError("El pago se canceló. Puedes intentar de nuevo cuando quieras.");
      return;
    }
    try {
      const b = JSON.parse(raw) as BorradorPedir;
      setNombre(b.cliente);
      setTelefono(b.telefono);
      setDomicilio(b.domicilio);
      setIndicaciones(b.notas ?? "");
      setCarrito(
        new Map(b.lineas.map((l) => [l.producto_id, l.cantidad] as const)),
      );
      setPaso("confirmar");
      setError("El pago se canceló. Revisa tu pedido y vuelve a pagar.");
    } catch {
      setError("El pago se canceló. Puedes armar tu pedido de nuevo.");
    }
  }, [searchParams]);

  function reiniciarPedido() {
    setPaso("menu");
    setCarrito(new Map());
    setNombre("");
    setTelefono("");
    setDomicilio("");
    setIndicaciones("");
    setErroresEntrega({});
    setFolio(null);
    setError(null);
    setEnviando(false);
    recargarMenu();
  }

  const porCategoria = useMemo(() => {
    const map = new Map<string, ProductoMenuCliente[]>();
    for (const p of productos) {
      const lista = map.get(p.categoria) ?? [];
      lista.push(p);
      map.set(p.categoria, lista);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [productos]);

  const lineasCarrito = useMemo(() => {
    return [...carrito.entries()]
      .map(([id, cantidad]) => {
        const p = productos.find((x) => x.id === id);
        if (!p) return null;
        return { producto: p, cantidad };
      })
      .filter(Boolean) as { producto: ProductoMenuCliente; cantidad: number }[];
  }, [carrito, productos]);

  const subtotalProductos = useMemo(
    () =>
      lineasCarrito.reduce(
        (acc, l) => acc + l.cantidad * l.producto.precio,
        0,
      ),
    [lineasCarrito],
  );

  const totales = useMemo(
    () => calcularTotalesDomicilio(subtotalProductos),
    [subtotalProductos],
  );

  async function cambiarCantidad(id: string, delta: number) {
    const actual = carrito.get(id) ?? 0;
    const nuevo = actual + delta;
    if (delta > 0) {
      const prod = productos.find((x) => x.id === id);
      const r = await revisarInventarioLineaMenuCliente(
        id,
        nuevo,
        prod?.nombre,
      );
      if (r.error) {
        setError(r.error);
        return;
      }
      if (!r.suficiente) {
        const detalle = r.faltantes
          .map((f) => `${f.nombre}: hay ${f.hay}, se necesitan ${f.necesita}`)
          .join("; ");
        setError(
          detalle
            ? `No hay inventario suficiente para ${nuevo} unidad(es). ${detalle}`
            : "No hay inventario suficiente para esa cantidad.",
        );
        return;
      }
      setError(null);
    }

    setCarrito((prev) => {
      const next = new Map(prev);
      if (nuevo < 1) next.delete(id);
      else next.set(id, nuevo);
      return next;
    });
  }

  function irAEntrega() {
    if (lineasCarrito.length === 0) {
      setError("Agrega al menos un producto al carrito.");
      return;
    }
    setError(null);
    setPaso("entrega");
  }

  function validarYConfirmar() {
    const { valido, errores } = validarDatosEntrega({
      nombre,
      telefono,
      domicilio,
    });
    setErroresEntrega(errores);
    if (!valido) return;
    setPaso("confirmar");
  }

  async function pagarConTarjeta() {
    if (enviando) return;
    setEnviando(true);
    setError(null);

    const payload = {
      cliente: nombre,
      telefono,
      domicilio,
      notas: indicaciones,
      lineas: lineasCarrito.map((l) => ({
        producto_id: l.producto.id,
        cantidad: l.cantidad,
      })),
    };

    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string; url?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "No se pudo iniciar el pago con tarjeta.");
        setEnviando(false);
        return;
      }
      sessionStorage.setItem("pedir_borrador", JSON.stringify(payload));
      window.location.href = data.url;
    } catch {
      setError("No se pudo conectar con el servicio de pago.");
      setEnviando(false);
    }
  }

  if (paso === "exito" && folio) {
    return (
      <div className="flex flex-col gap-5 px-4 py-8 text-center">
        <p
          className="text-5xl"
          aria-hidden
        >
          ✅
        </p>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive">
          Pedido confirmado
        </p>
        <h1 className="font-display text-2xl font-semibold">¡Gracias!</h1>
        <div className="rounded-2xl border border-line bg-card px-4 py-5 shadow-sm">
          <p className="text-sm text-muted">Tu folio</p>
          <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-accent">
            {folio}
          </p>
        </div>
        <p className="text-sm leading-relaxed text-muted">
          Guárdalo para rastrear. El restaurante ya lo ve como{" "}
          <span className="font-medium text-foreground">Recibido</span>.
        </p>
        <Link
          href={`/seguimiento?folio=${encodeURIComponent(folio)}&tel=${encodeURIComponent(telefono)}`}
          className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent text-base font-semibold text-white active:opacity-90"
        >
          Ver seguimiento
        </Link>
        <button
          type="button"
          onClick={reiniciarPedido}
          className="min-h-11 w-full text-sm font-medium text-muted active:text-foreground"
        >
          Hacer otro pedido
        </button>
      </div>
    );
  }

  return (
    <div
      className={`flex w-full flex-col gap-4 px-4 py-4 ${
        paso === "menu" ? "pb-36" : "pb-4"
      }`}
    >
      <header className="space-y-3">
        <div>
          <h1 className="font-display text-2xl font-semibold leading-tight">
            Pedir a domicilio
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {paso === "menu"
              ? "Platillos con stock hoy"
              : paso === "entrega"
                ? "¿A dónde lo llevamos?"
                : "Revisa antes de enviar"}
          </p>
        </div>
        <IndicadorPasosPedir
          paso={paso as "menu" | "entrega" | "confirmar"}
        />
      </header>

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      ) : null}

      {paso === "menu" ? (
        <>
          {cargandoMenu ? (
            <p className="text-center text-sm text-muted" role="status">
              Revisando inventario del menú…
            </p>
          ) : null}
          {!cargandoMenu && productos.length === 0 && !error ? (
            <p className="rounded-xl border border-line bg-card px-4 py-6 text-center text-sm text-muted">
              Por ahora no hay platillos con inventario suficiente. Vuelve más
              tarde o llama al restaurante.
            </p>
          ) : null}
          <CatalogoPorCategoria
            porCategoria={porCategoria}
            carrito={carrito}
            cambiarCantidad={(id, delta) => void cambiarCantidad(id, delta)}
          />
          <CarritoFijo
            lineas={lineasCarrito}
            totales={totales}
            onContinuar={irAEntrega}
            dinero={dinero}
          />
        </>
      ) : null}

      {paso === "entrega" ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Nombre *</span>
            <input
              className={`rounded-2xl border bg-background px-4 py-3.5 text-base ${erroresEntrega.nombre ? "border-red-400" : "border-line"}`}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
            {erroresEntrega.nombre ? (
              <span className="text-xs text-red-700">{erroresEntrega.nombre}</span>
            ) : null}
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Teléfono *</span>
            <input
              className={`rounded-2xl border bg-background px-4 py-3.5 text-base ${erroresEntrega.telefono ? "border-red-400" : "border-line"}`}
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              inputMode="tel"
            />
            {erroresEntrega.telefono ? (
              <span className="text-xs text-red-700">{erroresEntrega.telefono}</span>
            ) : null}
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Domicilio *</span>
            <input
              className={`rounded-2xl border bg-background px-4 py-3.5 text-base ${erroresEntrega.domicilio ? "border-red-400" : "border-line"}`}
              value={domicilio}
              onChange={(e) => setDomicilio(e.target.value)}
            />
            {erroresEntrega.domicilio ? (
              <span className="text-xs text-red-700">{erroresEntrega.domicilio}</span>
            ) : null}
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Indicaciones (opcional)</span>
            <textarea
              className="rounded-2xl border border-line bg-background px-4 py-3 text-base"
              rows={3}
              value={indicaciones}
              onChange={(e) => setIndicaciones(e.target.value)}
              placeholder="Ej. timbre dañado, dejar con portero"
            />
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="min-h-12 flex-1 rounded-2xl border border-line text-base font-semibold active:bg-line/20"
              onClick={() => setPaso("menu")}
            >
              Volver al menú
            </button>
            <button
              type="button"
              className="min-h-12 flex-1 rounded-2xl bg-accent text-base font-semibold text-white active:opacity-90"
              onClick={validarYConfirmar}
            >
              Continuar
            </button>
          </div>
        </section>
      ) : null}

      {paso === "confirmar" ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Resumen</h2>
          <ul className="space-y-1 text-sm">
            {lineasCarrito.map((l) => (
              <li key={l.producto.id} className="flex justify-between gap-2">
                <span>
                  {l.producto.nombre} × {l.cantidad}
                </span>
                <span>{dinero(l.cantidad * l.producto.precio)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-line pt-2 text-sm">
            <ResumenRow label="Subtotal" value={dinero(totales.subtotalProductos)} />
            <ResumenRow label="IVA (16 %)" value={dinero(totales.iva)} />
            <ResumenRow
              label="Entrega (50 + 5 %)"
              value={dinero(totales.comisionEntrega)}
            />
            <ResumenRow label="Total" value={dinero(totales.total)} bold />
          </dl>
          <dl className="space-y-1 text-sm text-muted">
            <div>
              <span className="font-medium text-foreground">Cliente: </span>
              {nombre}
            </div>
            <div>
              <span className="font-medium text-foreground">Tel: </span>
              {telefono}
            </div>
            <div>
              <span className="font-medium text-foreground">Domicilio: </span>
              {domicilio}
            </div>
            {indicaciones ? (
              <div>
                <span className="font-medium text-foreground">Indicaciones: </span>
                {indicaciones}
              </div>
            ) : null}
          </dl>
          <p className="rounded-xl bg-line/15 px-3 py-2 text-xs leading-relaxed text-muted">
            Pagarás con tarjeta en Stripe (entorno seguro). El pedido se crea
            cuando el pago sea aprobado.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={enviando}
              onClick={() => void pagarConTarjeta()}
              className="min-h-12 w-full rounded-2xl bg-accent text-base font-semibold text-white disabled:opacity-50 active:opacity-90"
            >
              {enviando ? "Redirigiendo a Stripe…" : "Pagar con tarjeta"}
            </button>
            <button
              type="button"
              className="min-h-11 w-full rounded-2xl border border-line text-sm font-semibold active:bg-line/20"
              onClick={() => setPaso("entrega")}
            >
              Editar datos
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function CatalogoPorCategoria({
  porCategoria,
  carrito,
  cambiarCantidad,
}: {
  porCategoria: [string, ProductoMenuCliente[]][];
  carrito: Map<string, number>;
  cambiarCantidad: (id: string, delta: number) => void | Promise<void>;
}) {
  return (
    <>
      {porCategoria.map(([cat, items]) => (
        <section key={cat} className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-semibold text-foreground">
            {cat}
          </h2>
          <ul className="flex flex-col gap-3">
            {items.map((p) => {
              const qty = carrito.get(p.id) ?? 0;
              const activo = qty > 0;
              return (
                <li
                  key={p.id}
                  className={`flex gap-3 rounded-2xl border p-3 shadow-sm ${
                    activo
                      ? "border-accent/40 bg-accent-soft/30"
                      : "border-line bg-card"
                  }`}
                >
                  <Image
                    src={
                      p.imagenUrl ??
                      urlImagenCatalogo({
                        codigo: p.codigo,
                        nombre: p.nombre,
                        categoria: p.categoria,
                      })
                    }
                    alt=""
                    width={72}
                    height={72}
                    className="size-[4.5rem] shrink-0 rounded-xl object-cover"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="font-semibold leading-snug">{p.nombre}</p>
                    <p className="line-clamp-2 text-xs text-muted">{p.descripcion}</p>
                    <p className="text-base font-semibold text-accent">
                      {new Intl.NumberFormat("es-MX", {
                        style: "currency",
                        currency: "MXN",
                      }).format(p.precio)}
                    </p>
                    <div className="mt-1 flex items-center justify-end gap-3">
                      <button
                        type="button"
                        aria-label="Menos"
                        disabled={qty < 1}
                        className="flex size-11 items-center justify-center rounded-xl border border-line bg-background text-xl disabled:opacity-30 active:bg-line/30"
                        onClick={() => void cambiarCantidad(p.id, -1)}
                      >
                        −
                      </button>
                      <span className="min-w-[2rem] text-center text-lg font-semibold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label="Más"
                        className="flex size-11 items-center justify-center rounded-xl bg-accent text-xl font-semibold text-white active:opacity-90"
                        onClick={() => void cambiarCantidad(p.id, 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

function CarritoFijo({
  lineas,
  totales,
  onContinuar,
  dinero,
}: {
  lineas: { producto: ProductoMenuCliente; cantidad: number }[];
  totales: ReturnType<typeof calcularTotalesDomicilio>;
  onContinuar: () => void;
  dinero: (n: number) => string;
}) {
  const vacio = lineas.length === 0;
  return (
    <div
      className="fixed left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 rounded-t-3xl border border-b-0 border-line bg-card/98 p-4 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur-md"
      style={{
        bottom: "calc(3.75rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Total
          </p>
          <p className="text-xl font-bold text-accent tabular-nums">
            {dinero(totales.total)}
          </p>
          <p className="text-xs text-muted">
            {vacio ? "Carrito vacío" : `${lineas.length} en el carrito`}
          </p>
        </div>
        <button
          type="button"
          disabled={vacio}
          onClick={onContinuar}
          className="min-h-12 min-w-[8.5rem] rounded-2xl bg-accent px-5 text-base font-semibold text-white disabled:opacity-40 active:opacity-90"
        >
          Continuar
        </button>
      </div>
    </div>
  );
}

function ResumenRow({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className="flex justify-between gap-2">
      <dt className={bold ? "font-semibold" : "text-muted"}>{label}</dt>
      <dd className={bold ? "font-semibold" : ""}>{value}</dd>
    </div>
  );
}