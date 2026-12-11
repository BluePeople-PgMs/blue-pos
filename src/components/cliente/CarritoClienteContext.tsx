"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { DatosEnvioCliente } from "@/lib/cliente";

export type ExtraSeleccionado = {
  id: string;
  nombre: string;
  precio: number;
};

export type LineaCarrito = {
  key: string;
  productoId: string;
  nombre: string;
  precioBase: number;
  cantidad: number;
  extras: ExtraSeleccionado[];
};

export type DatosEnvio = DatosEnvioCliente;

type CarritoContexto = {
  lineas: LineaCarrito[];
  envio: DatosEnvio;
  agregarLinea: (entrada: {
    productoId: string;
    nombre: string;
    precioBase: number;
    extras: ExtraSeleccionado[];
    cantidad?: number;
  }) => void;
  actualizarCantidad: (key: string, cantidad: number) => void;
  quitarLinea: (key: string) => void;
  limpiarCarrito: () => void;
  setEnvio: (parcial: Partial<DatosEnvio>) => void;
  total: number;
  cantidadArticulos: number;
};

const CLAVE_STORAGE = "blue-pos-carrito-cliente";

const ENVIO_VACIO: DatosEnvio = {
  nombre: "",
  telefono: "",
  domicilio: "",
  instrucciones: "",
};

const Contexto = createContext<CarritoContexto | null>(null);

function claveLinea(productoId: string, extras: ExtraSeleccionado[]) {
  const ids = [...extras.map((e) => e.id)].sort().join(",");
  return `${productoId}::${ids}`;
}

function precioUnitario(linea: LineaCarrito) {
  const sumaExtras = linea.extras.reduce((s, e) => s + e.precio, 0);
  return linea.precioBase + sumaExtras;
}

type EstadoGuardado = { lineas: LineaCarrito[]; envio: DatosEnvio };

const VACIO: EstadoGuardado = { lineas: [], envio: ENVIO_VACIO };
const EVENTO_CARRITO = "blue-pos-carrito-cambio";

let memoria: { firma: string; estado: EstadoGuardado } = {
  firma: "servidor",
  estado: VACIO,
};

function normalizar(crudo: string | null): EstadoGuardado {
  if (!crudo) return VACIO;
  try {
    const dato = JSON.parse(crudo) as EstadoGuardado;
    if (!Array.isArray(dato.lineas) || !dato.envio) return VACIO;
    return {
      lineas: dato.lineas,
      envio: { ...ENVIO_VACIO, ...dato.envio },
    };
  } catch {
    return VACIO;
  }
}

function leerCliente(): EstadoGuardado {
  const crudo = sessionStorage.getItem(CLAVE_STORAGE) ?? "";
  if (memoria.firma === crudo) return memoria.estado;
  const estado = normalizar(crudo || null);
  memoria = { firma: crudo, estado };
  return estado;
}

function leerServidor(): EstadoGuardado {
  return VACIO;
}

function suscribirCarrito(aviso: () => void) {
  window.addEventListener(EVENTO_CARRITO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(EVENTO_CARRITO, aviso);
    window.removeEventListener("storage", aviso);
  };
}

function publicar(estado: EstadoGuardado) {
  const crudo = JSON.stringify(estado);
  sessionStorage.setItem(CLAVE_STORAGE, crudo);
  memoria = { firma: crudo, estado };
  window.dispatchEvent(new Event(EVENTO_CARRITO));
}

function publicarVacio() {
  sessionStorage.removeItem(CLAVE_STORAGE);
  memoria = { firma: "", estado: VACIO };
  window.dispatchEvent(new Event(EVENTO_CARRITO));
}

export function CarritoClienteProvider({ children }: { children: ReactNode }) {
  const { lineas, envio } = useSyncExternalStore(
    suscribirCarrito,
    leerCliente,
    leerServidor,
  );

  const agregarLinea = useCallback(
    (entrada: {
      productoId: string;
      nombre: string;
      precioBase: number;
      extras: ExtraSeleccionado[];
      cantidad?: number;
    }) => {
      const key = claveLinea(entrada.productoId, entrada.extras);
      const sumar = entrada.cantidad ?? 1;
      const actuales = leerCliente().lineas;
      const existente = actuales.find((l) => l.key === key);
      const siguientes = existente
        ? actuales.map((l) =>
            l.key === key ? { ...l, cantidad: l.cantidad + sumar } : l,
          )
        : [
            ...actuales,
            {
              key,
              productoId: entrada.productoId,
              nombre: entrada.nombre,
              precioBase: entrada.precioBase,
              cantidad: sumar,
              extras: entrada.extras,
            },
          ];
      publicar({ lineas: siguientes, envio: leerCliente().envio });
    },
    [],
  );

  const actualizarCantidad = useCallback((key: string, cantidad: number) => {
    const actuales = leerCliente().lineas;
    const siguientes =
      cantidad <= 0
        ? actuales.filter((l) => l.key !== key)
        : actuales.map((l) => (l.key === key ? { ...l, cantidad } : l));
    publicar({ lineas: siguientes, envio: leerCliente().envio });
  }, []);

  const quitarLinea = useCallback((key: string) => {
    publicar({
      lineas: leerCliente().lineas.filter((l) => l.key !== key),
      envio: leerCliente().envio,
    });
  }, []);

  const limpiarCarrito = useCallback(() => {
    publicarVacio();
  }, []);

  const setEnvio = useCallback((parcial: Partial<DatosEnvio>) => {
    const actual = leerCliente();
    publicar({
      lineas: actual.lineas,
      envio: { ...actual.envio, ...parcial },
    });
  }, []);

  const { total, cantidadArticulos } = useMemo(() => {
    let totalCalc = 0;
    let count = 0;
    for (const linea of lineas) {
      const pu = precioUnitario(linea);
      totalCalc += pu * linea.cantidad;
      count += linea.cantidad;
    }
    return { total: totalCalc, cantidadArticulos: count };
  }, [lineas]);

  const valor = useMemo(
    () => ({
      lineas,
      envio,
      agregarLinea,
      actualizarCantidad,
      quitarLinea,
      limpiarCarrito,
      setEnvio,
      total,
      cantidadArticulos,
    }),
    [
      lineas,
      envio,
      agregarLinea,
      actualizarCantidad,
      quitarLinea,
      limpiarCarrito,
      setEnvio,
      total,
      cantidadArticulos,
    ],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCarritoCliente() {
  const ctx = useContext(Contexto);
  if (!ctx) {
    throw new Error("useCarritoCliente debe usarse dentro de CarritoClienteProvider");
  }
  return ctx;
}

export function nombreLineaCarrito(linea: LineaCarrito) {
  if (linea.extras.length === 0) return linea.nombre;
  const extras = linea.extras.map((e) => e.nombre).join(", ");
  return `${linea.nombre} (${extras})`;
}

export function precioLineaCarrito(linea: LineaCarrito) {
  return precioUnitario(linea);
}