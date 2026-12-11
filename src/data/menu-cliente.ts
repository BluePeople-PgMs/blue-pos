/** Textos y extras del menú para la app del cliente (complementa el catálogo POS). */

export type ExtraCliente = {
  id: string;
  nombre: string;
  precio: number;
};

export type PlatilloClienteMock = {
  codigo: string;
  descripcion: string;
  extras: ExtraCliente[];
};

const EXTRAS_PIZZA: ExtraCliente[] = [
  { id: "extra-queso", nombre: "Extra queso", precio: 25 },
  { id: "extra-pepperoni", nombre: "Pepperoni", precio: 35 },
  { id: "extra-albahaca", nombre: "Albahaca fresca", precio: 15 },
];

const EXTRAS_PASTA: ExtraCliente[] = [
  { id: "extra-parmesano", nombre: "Parmesano rallado", precio: 20 },
  { id: "extra-pan", nombre: "Pan de ajo", precio: 35 },
  { id: "extra-proteina", nombre: "Pollo a la plancha", precio: 55 },
];

const EXTRAS_BEBIDA: ExtraCliente[] = [
  { id: "extra-leche", nombre: "Leche de almendra", precio: 10 },
  { id: "extra-doble", nombre: "Doble espresso", precio: 15 },
];

const POR_CODIGO: Record<string, PlatilloClienteMock> = {
  "COM-078": {
    codigo: "COM-078",
    descripcion: "Salsa de tomate San Marzano, mozzarella fior di latte y albahaca.",
    extras: EXTRAS_PIZZA,
  },
  "COM-080": {
    codigo: "COM-080",
    descripcion: "Salame picante, mozzarella y aceite de chile.",
    extras: EXTRAS_PIZZA,
  },
  "COM-031": {
    codigo: "COM-031",
    descripcion: "Spaghetti con salsa pomodoro de la casa.",
    extras: EXTRAS_PASTA,
  },
  "COM-034": {
    codigo: "COM-034",
    descripcion: "Guanciale, yema, pecorino y pimienta negra.",
    extras: EXTRAS_PASTA,
  },
  "COM-040": {
    codigo: "COM-040",
    descripcion: "Capas de pasta fresca, ragù bolognese y bechamel.",
    extras: EXTRAS_PASTA,
  },
  "COM-105": {
    codigo: "COM-105",
    descripcion: "Espresso italiano de tueste medio.",
    extras: EXTRAS_BEBIDA,
  },
  "COM-107": {
    codigo: "COM-107",
    descripcion: "Espresso con espuma de leche vaporizada.",
    extras: EXTRAS_BEBIDA,
  },
};

const DESCRIPCION_DEFECTO =
  "Platillo de la casa, preparado al momento con ingredientes frescos.";

const EXTRAS_DEFECTO: ExtraCliente[] = [
  { id: "extra-ensalada", nombre: "Ensalada pequeña", precio: 45 },
  { id: "extra-postre", nombre: "Postre del día", precio: 55 },
  { id: "extra-bebida", nombre: "Agua mineral", precio: 30 },
];

export function detallePlatilloCliente(codigo: string): PlatilloClienteMock {
  return (
    POR_CODIGO[codigo] ?? {
      codigo,
      descripcion: DESCRIPCION_DEFECTO,
      extras: EXTRAS_DEFECTO,
    }
  );
}

export const NOMBRE_RESTAURANTE = "Trattoria Blue";
export const SLOGAN_RESTAURANTE = "Cucina italiana a domicilio";