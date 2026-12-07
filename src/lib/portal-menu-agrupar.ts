/** Orden de rubros dentro de «Ver todo» del portal. */

const ORDEN_COMIDAS: string[] = [
  "Entradas",
  "Ensaladas",
  "Sopas",
  "Pastas",
  "Risottos",
  "Pizzas",
  "Platos fuertes",
  "Guarniciones",
  "Postres",
  "Bebidas de la casa",
];

const ORDEN_TERMINADOS: string[] = [
  "Pizzas empacadas",
  "Bebidas empacadas",
  "Despensa",
  "Aceites y vinagres",
  "Salsas y conservas",
  "Pasta seca",
  "Harinas y masas",
  "Quesos",
  "Embutidos",
  "Dulces empacados",
];

const ORDEN_COMBOS: string[] = ["Combos"];

function indiceOrden(nombre: string, orden: string[]): number {
  const i = orden.findIndex(
    (c) => c.toLowerCase() === nombre.toLowerCase(),
  );
  return i >= 0 ? i : 900 + nombre.localeCompare("");
}

export type GrupoCategoria<T> = {
  categoria: string;
  items: T[];
};

export function agruparPorCategoriaMenu<
  T extends { categoria: string; nombre: string },
>(items: T[], tipoVista: "preparado" | "directo" | "combo"): GrupoCategoria<T>[] {
  const orden =
    tipoVista === "preparado"
      ? ORDEN_COMIDAS
      : tipoVista === "directo"
        ? ORDEN_TERMINADOS
        : ORDEN_COMBOS;

  const map = new Map<string, T[]>();
  for (const item of items) {
    const cat = item.categoria?.trim() || "Menú";
    const lista = map.get(cat) ?? [];
    lista.push(item);
    map.set(cat, lista);
  }

  const grupos = [...map.entries()].map(([categoria, lista]) => ({
    categoria,
    items: lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
  }));

  grupos.sort(
    (a, b) =>
      indiceOrden(a.categoria, orden) - indiceOrden(b.categoria, orden),
  );

  return grupos;
}