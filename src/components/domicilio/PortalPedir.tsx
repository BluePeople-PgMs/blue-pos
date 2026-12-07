"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  PortalBottomNav,
  type PortalTab,
} from "@/components/domicilio/portal/PortalBottomNav";
import { leerConfigTienda } from "@/lib/geo";
import { etiquetaPedido } from "@/lib/pedido-display";
import { usePortalAuth } from "@/components/domicilio/portal/PortalAuthProvider";
import { RUTA_PORTAL_CLIENTE } from "@/lib/roles";

const MapaEntregas = dynamic(
  () =>
    import("@/components/domicilio/MapaEntregas").then((m) => m.MapaEntregas),
  {
    ssr: false,
    loading: () => (
      <div className="h-40 animate-pulse rounded-2xl bg-line/40" />
    ),
  },
);

type Producto = {
  id: string;
  nombre: string;
  codigo: string;
  precio: number;
  categoria: string;
  enStock?: boolean;
};

type CarritoLinea = { productoId: string; cantidad: number };

type Modalidad = "domicilio" | "recoger";

function dinero(n: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(n);
}

function emojiCategoria(cat: string): string {
  const c = cat.toLowerCase();
  if (c.includes("pizza")) return "🍕";
  if (c.includes("pasta")) return "🍝";
  if (c.includes("postre")) return "🍰";
  if (c.includes("bebida")) return "🥤";
  return "🍽️";
}

export function PortalPedir() {
  const { accessToken, perfil, estado: estadoAuth } = usePortalAuth();
  const config = leerConfigTienda();
  const [tab, setTab] = useState<PortalTab>("menu");
  const [productos, setProductos] = useState<Producto[]>([]);
  const [carrito, setCarrito] = useState<CarritoLinea[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState<string | null>(null);

  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccion, setDireccion] = useState("");
  const [notas, setNotas] = useState("");
  const [modalidad, setModalidad] = useState<Modalidad>("domicilio");
  const [lat, setLat] = useState(config?.tienda.lat ?? 25.6866);
  const [lng, setLng] = useState(config?.tienda.lng ?? -100.3161);
  const [busquedaDir, setBusquedaDir] = useState("");

  const [pagoDomicilio, setPagoDomicilio] = useState<
    "contra_entrega" | "anticipado"
  >("anticipado");
  const [tarjetaNum, setTarjetaNum] = useState("");
  const [tarjetaNombre, setTarjetaNombre] = useState("");
  const [tarjetaVence, setTarjetaVence] = useState("");
  const [tarjetaCvv, setTarjetaCvv] = useState("");

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [folioOk, setFolioOk] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/pedidos/catalogo")
      .then((r) => r.json())
      .then((j) => setProductos(j.productos ?? []))
      .catch(() => setError("No se pudo cargar el menú."));
  }, []);

  useEffect(() => {
    if (estadoAuth !== "sesion") return;
    if (perfil.nombre && !nombre) setNombre(perfil.nombre);
    if (perfil.telefono && !telefono) setTelefono(perfil.telefono);
  }, [estadoAuth, perfil.nombre, perfil.telefono, nombre, telefono]);

  const categorias = useMemo(() => {
    const set = new Set(productos.map((p) => p.categoria));
    return [...set].sort();
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    let lista = productos;
    if (categoriaActiva) {
      lista = lista.filter((p) => p.categoria === categoriaActiva);
    }
  const q = busqueda.trim().toLowerCase();
    if (q) {
      lista = lista.filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.codigo.toLowerCase().includes(q),
      );
    }
    return lista;
  }, [productos, categoriaActiva, busqueda]);

  const mapaProductos = useMemo(
    () => new Map(productos.map((p) => [p.id, p])),
    [productos],
  );

  const conteoCarrito = useMemo(
    () => carrito.reduce((s, l) => s + l.cantidad, 0),
    [carrito],
  );

  const total = useMemo(
    () =>
      carrito.reduce(
        (s, l) => s + (mapaProductos.get(l.productoId)?.precio ?? 0) * l.cantidad,
        0,
      ),
    [carrito, mapaProductos],
  );

  const agregar = (id: string) => {
    const prod = mapaProductos.get(id);
    if (prod && prod.enStock === false) return;
    setCarrito((prev) => {
      const i = prev.findIndex((l) => l.productoId === id);
      if (i >= 0) {
        const copy = [...prev];
        copy[i] = { ...copy[i], cantidad: copy[i].cantidad + 1 };
        return copy;
      }
      return [...prev, { productoId: id, cantidad: 1 }];
    });
  };

  const quitar = (id: string) => {
    setCarrito((prev) => {
      const i = prev.findIndex((l) => l.productoId === id);
      if (i < 0) return prev;
      const qty = prev[i].cantidad - 1;
      if (qty <= 0) return prev.filter((l) => l.productoId !== id);
      const copy = [...prev];
      copy[i] = { ...copy[i], cantidad: qty };
      return copy;
    });
  };

  const cantidadEnCarrito = (id: string) =>
    carrito.find((l) => l.productoId === id)?.cantidad ?? 0;

  const geocodificar = useCallback(async () => {
    if (!busquedaDir.trim()) return;
    setError(null);
    try {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", busquedaDir);
      url.searchParams.set("format", "json");
      url.searchParams.set("limit", "1");
      const res = await fetch(url.toString(), {
        headers: { Accept: "application/json" },
      });
      const data = (await res.json()) as {
        lat: string;
        lon: string;
        display_name: string;
      }[];
      if (!data[0]) {
        setError("No encontramos esa dirección.");
        return;
      }
      setLat(Number(data[0].lat));
      setLng(Number(data[0].lon));
      setDireccion(data[0].display_name);
    } catch {
      setError("Error al buscar dirección.");
    }
  }, [busquedaDir]);

  useEffect(() => {
    if (modalidad === "recoger" && config) {
      setLat(config.tienda.lat);
      setLng(config.tienda.lng);
      setDireccion("Recoger en Trattoria Blue");
    }
  }, [modalidad, config]);

  const pagoTarjetaListo =
    pagoDomicilio === "contra_entrega" ||
    (tarjetaNum.replace(/\s/g, "").length >= 12 &&
      tarjetaNombre.trim().length >= 2 &&
      tarjetaVence.trim().length >= 4 &&
      tarjetaCvv.trim().length >= 3);

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const res = await fetch("/api/pedidos/domicilio", {
        method: "POST",
        headers,
        body: JSON.stringify({
          clienteNombre: nombre,
          clienteTelefono: telefono,
          direccion,
          notas,
          lat,
          lng,
          lineas: carrito,
          pagoDomicilio,
          modalidadEntrega: modalidad,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = String(data.error ?? "No se pudo enviar.");
        setError(
          msg.toLowerCase().includes("existencia") ||
            msg.toLowerCase().includes("alcanza")
            ? "Algunos productos están agotados. Revisa tu pedido."
            : msg,
        );
        return;
      }
      setFolioOk(data.folio);
      try {
        sessionStorage.setItem("portal_ultimo_folio", data.folio);
      } catch {
        /* ignore */
      }
    } catch {
      setError("Error de red.");
    } finally {
      setEnviando(false);
    }
  };

  if (folioOk) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-5 py-8 text-center">
          <div className="relative h-24 w-24 overflow-hidden rounded-full border-4 border-olive/30 bg-olive-soft shadow-lg">
            <Image
              src="/portal/chef-trattoria.png"
              alt=""
              fill
              className="object-cover"
            />
          </div>
          <h1 className="font-display text-2xl font-semibold text-olive">
            ¡Pedido en cocina!
          </h1>
          <p className="text-3xl font-bold tracking-tight text-foreground">
            {etiquetaPedido(folioOk)}
          </p>
          <p className="max-w-xs text-sm text-muted">
            Tu orden ya está en la plataforma del restaurante. Sigue el estado en
            tiempo real.
          </p>
          <Link
            href={`${RUTA_PORTAL_CLIENTE}/seguimiento/${encodeURIComponent(folioOk)}`}
            className="mt-2 w-full max-w-xs rounded-2xl bg-foreground py-3.5 text-center text-sm font-semibold text-card shadow-md"
          >
            Ver pedido en progreso
          </Link>
        </div>
      </div>
    );
  }

  const marcador = [
    {
      id: "dest",
      destino: { lat, lng },
      estadoEntrega: "recibido",
      progresoRuta: 0,
    },
  ];

  const pedidoListo =
    carrito.length > 0 &&
    nombre.trim() &&
    telefono.trim() &&
    (modalidad === "recoger" || direccion.trim());

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 pt-3">
        {tab === "menu" ? (
          <section className="space-y-4">
            {motionHero()}
            <label className="block">
              <span className="sr-only">Buscar platillo</span>
              <span className="flex items-center gap-2 rounded-2xl border border-line/80 bg-card px-3 py-2.5 shadow-sm">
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
                  placeholder="Buscar en el menú…"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </span>
            </label>

            <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setCategoriaActiva(null)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  !categoriaActiva
                    ? "bg-foreground text-card"
                    : "bg-card text-muted ring-1 ring-line"
                }`}
              >
                Todo
              </button>
              {categorias.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoriaActiva(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    categoriaActiva === cat
                      ? "bg-olive text-white"
                      : "bg-card text-muted ring-1 ring-line"
                  }`}
                >
                  {emojiCategoria(cat)} {cat}
                </button>
              ))}
            </div>

            <h2 className="text-base font-bold text-foreground">Explorar menú</h2>
            <ul className="space-y-3 pb-2">
              {productosFiltrados.map((p) => {
                const qty = cantidadEnCarrito(p.id);
                const agotado = p.enStock === false;
                return (
                  <li
                    key={p.id}
                    className={`overflow-hidden rounded-2xl border bg-card shadow-sm ${
                      agotado ? "border-danger/25 opacity-90" : "border-line/70"
                    }`}
                  >
                    <div className="flex gap-3 p-3">
                      <div
                        className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-xl text-3xl ${
                          agotado
                            ? "bg-danger-soft/60"
                            : "bg-gradient-to-br from-olive-soft to-accent-soft"
                        }`}
                      >
                        {emojiCategoria(p.categoria)}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <p className="font-semibold leading-tight">{p.nombre}</p>
                          <p className="mt-0.5 text-xs text-muted">{p.categoria}</p>
                          <p className="mt-1 text-sm font-bold text-olive">
                            {dinero(p.precio)}
                          </p>
                        </div>
                        {agotado ? (
                          <span className="mt-2 inline-flex w-fit rounded-lg bg-danger-soft px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-danger">
                            Agotado
                          </span>
                        ) : (
                          <div className="mt-2 flex items-center justify-end gap-2">
                            {qty > 0 ? (
                              <>
                                <button
                                  type="button"
                                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-line/80 text-lg font-bold"
                                  onClick={() => quitar(p.id)}
                                >
                                  −
                                </button>
                                <span className="min-w-[1.25rem] text-center text-sm font-bold">
                                  {qty}
                                </span>
                              </>
                            ) : null}
                            <button
                              type="button"
                              className="flex h-9 min-w-[2.25rem] items-center justify-center rounded-xl bg-foreground px-3 text-sm font-bold text-card"
                              onClick={() => agregar(p.id)}
                            >
                              {qty > 0 ? "+" : "Agregar"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {tab === "pedido" ? (
          <section className="space-y-4 pb-2">
            <h2 className="text-base font-bold">Tu pedido</h2>
            {carrito.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line bg-card/80 p-6 text-center text-sm text-muted">
                Aún no hay platillos. Ve al menú y agrega algo delicioso.
              </p>
            ) : (
              <ul className="space-y-2">
                {carrito.map((l) => {
                  const p = mapaProductos.get(l.productoId);
                  if (!p) return null;
                  return (
                    <li
                      key={l.productoId}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-line/80 bg-card px-3 py-2.5 text-sm"
                    >
                      <span className="min-w-0 font-medium">
                        {p.nombre}
                        <span className="ml-2 text-muted">×{l.cantidad}</span>
                      </span>
                      <span className="shrink-0 font-semibold text-olive">
                        {dinero(p.precio * l.cantidad)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="text-right text-lg font-bold">
              Total {dinero(total)}
            </p>

            <h3 className="text-sm font-bold text-muted">¿Cómo lo recibes?</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setModalidad("domicilio")}
                className={`rounded-2xl border px-3 py-3 text-left text-sm ${
                  modalidad === "domicilio"
                    ? "border-olive bg-olive-soft"
                    : "border-line bg-card"
                }`}
              >
                <span className="block text-lg">🛵</span>
                <span className="font-semibold">Domicilio</span>
              </button>
              <button
                type="button"
                onClick={() => setModalidad("recoger")}
                className={`rounded-2xl border px-3 py-3 text-left text-sm ${
                  modalidad === "recoger"
                    ? "border-olive bg-olive-soft"
                    : "border-line bg-card"
                }`}
              >
                <span className="block text-lg">🥡</span>
                <span className="font-semibold">Recoger</span>
              </button>
            </div>

            {motionContacto({
              nombre,
              telefono,
              setNombre,
              setTelefono,
            })}

            {modalidad === "domicilio" ? (
              motionDireccion({
                busquedaDir,
                setBusquedaDir,
                direccion,
                setDireccion,
                geocodificar,
                marcador,
                radioKm: config?.radioKm ?? 8,
              })
            ) : (
              <p className="rounded-2xl bg-olive-soft/80 px-4 py-3 text-sm text-olive">
                Recoge en mostrador cuando el pedido esté listo. Te avisamos por
                teléfono.
              </p>
            )}

            <label className="block text-sm">
              Notas
              <textarea
                className="mt-1 w-full rounded-2xl border border-line bg-card px-3 py-2 text-sm"
                rows={2}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Sin cebolla, timbre rojo…"
              />
            </label>

            {pedidoListo ? (
              <button
                type="button"
                className="w-full rounded-2xl bg-olive py-3 text-sm font-semibold text-white"
                onClick={() => setTab("pago")}
              >
                Continuar al pago
              </button>
            ) : null}
          </section>
        ) : null}

        {tab === "pago" ? (
          <section className="space-y-4 pb-2">
            <h2 className="text-base font-bold">Pago</h2>
            <p className="text-sm text-muted">
              Total a pagar:{" "}
              <strong className="text-foreground">{dinero(total)}</strong>
            </p>

            <div className="space-y-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-card p-3 text-sm has-[:checked]:border-olive has-[:checked]:bg-olive-soft/50">
                <input
                  type="radio"
                  name="pago"
                  className="mt-1"
                  checked={pagoDomicilio === "anticipado"}
                  onChange={() => setPagoDomicilio("anticipado")}
                />
                <span>
                  <span className="font-semibold">Tarjeta (demo)</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Cualquier número válido; se registra como ingreso en caja.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-card p-3 text-sm has-[:checked]:border-olive has-[:checked]:bg-olive-soft/50">
                <input
                  type="radio"
                  name="pago"
                  className="mt-1"
                  checked={pagoDomicilio === "contra_entrega"}
                  onChange={() => setPagoDomicilio("contra_entrega")}
                />
                <span>
                  <span className="font-semibold">Al recibir</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Efectivo o tarjeta con el repartidor.
                  </span>
                </span>
              </label>
            </div>

            {pagoDomicilio === "anticipado" ? (
              <div className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Datos de prueba
                </p>
                <input
                  className="w-full rounded-xl border border-line px-3 py-2.5 text-sm tracking-widest"
                  placeholder="Número de tarjeta"
                  inputMode="numeric"
                  value={tarjetaNum}
                  onChange={(e) =>
                    setTarjetaNum(
                      e.target.value.replace(/[^\d\s]/g, "").slice(0, 19),
                    )
                  }
                />
                <input
                  className="w-full rounded-xl border border-line px-3 py-2.5 text-sm"
                  placeholder="Nombre en la tarjeta"
                  value={tarjetaNombre}
                  onChange={(e) => setTarjetaNombre(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="rounded-xl border border-line px-3 py-2.5 text-sm"
                    placeholder="MM/AA"
                    value={tarjetaVence}
                    onChange={(e) => setTarjetaVence(e.target.value)}
                  />
                  <input
                    className="rounded-xl border border-line px-3 py-2.5 text-sm"
                    placeholder="CVV"
                    inputMode="numeric"
                    value={tarjetaCvv}
                    onChange={(e) =>
                      setTarjetaCvv(e.target.value.replace(/\D/g, "").slice(0, 4))
                    }
                  />
                </div>
              </div>
            ) : null}

            {error ? (
              <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="button"
              disabled={
                enviando ||
                !pedidoListo ||
                !pagoTarjetaListo
              }
              onClick={() => void enviar()}
              className="w-full rounded-2xl bg-foreground py-3.5 text-sm font-semibold text-card shadow-lg disabled:opacity-45"
            >
              {enviando ? "Procesando…" : "Confirmar y pagar"}
            </button>
          </section>
        ) : null}
      </div>

      <PortalBottomNav
        activa={tab}
        onCambiar={(t) => {
          setError(null);
          setTab(t);
        }}
        conteoCarrito={conteoCarrito}
      />
    </div>
  );
}

function motionHero() {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-sm ring-1 ring-line/60">
      <p className="font-display text-xl font-semibold leading-snug">
        Arma tu comida{" "}
        <span className="text-muted">italiana favorita</span>
      </p>
      <p className="mt-2 text-xs text-muted">
        Platos frescos de la cocina Trattoria — mismo menú que en el local.
      </p>
    </div>
  );
}

function motionContacto({
  nombre,
  telefono,
  setNombre,
  setTelefono,
}: {
  nombre: string;
  telefono: string;
  setNombre: (v: string) => void;
  setTelefono: (v: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2">
      <label className="text-sm">
        Nombre
        <input
          className="mt-1 w-full rounded-2xl border border-line bg-card px-3 py-2.5"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </label>
      <label className="text-sm">
        Teléfono
        <input
          className="mt-1 w-full rounded-2xl border border-line bg-card px-3 py-2.5"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          inputMode="tel"
        />
      </label>
    </div>
  );
}

function motionDireccion({
  busquedaDir,
  setBusquedaDir,
  direccion,
  setDireccion,
  geocodificar,
  marcador,
  radioKm,
}: {
  busquedaDir: string;
  setBusquedaDir: (v: string) => void;
  direccion: string;
  setDireccion: (v: string) => void;
  geocodificar: () => void;
  marcador: {
    id: string;
    destino: { lat: number; lng: number };
    estadoEntrega: string;
    progresoRuta: number;
  }[];
  radioKm: number;
}) {
  return (
    <div className="space-y-2">
      <span className="flex gap-2">
        <input
          className="min-w-0 flex-1 rounded-2xl border border-line bg-card px-3 py-2.5 text-sm"
          value={busquedaDir}
          onChange={(e) => setBusquedaDir(e.target.value)}
          placeholder="Buscar dirección"
        />
        <button
          type="button"
          className="shrink-0 rounded-2xl bg-accent px-4 py-2 text-sm font-semibold text-white"
          onClick={() => void geocodificar()}
        >
          Buscar
        </button>
      </span>
      <textarea
        className="w-full rounded-2xl border border-line bg-card px-3 py-2 text-sm"
        rows={2}
        value={direccion}
        onChange={(e) => setDireccion(e.target.value)}
        placeholder="Dirección de entrega"
      />
      <MapaEntregas entregas={marcador} altoPx={160} soloLectura />
      <p className="text-[11px] text-muted">
        Entregamos dentro de {radioKm} km desde la tienda.
      </p>
    </div>
  );
}