/** Vista tipo delivery app: tile visual por producto (sin fotos en BD). */

const TILES = {
  pizza: "/portal/tiles/pizza.svg",
  pasta: "/portal/tiles/pasta.svg",
  postre: "/portal/tiles/postre.svg",
  bebida: "/portal/tiles/bebida.svg",
  despensa: "/portal/tiles/despensa.svg",
  combo: "/portal/tiles/combo.svg",
  plato: "/portal/tiles/plato.svg",
} as const;

export function imagenProductoPortal(producto: {
  nombre: string;
  categoria: string;
  tipo: string;
}): string {
  const n = producto.nombre.toLowerCase();
  const c = producto.categoria.toLowerCase();
  if (producto.tipo === "combo") return TILES.combo;
  if (n.includes("pizza") || c.includes("pizza")) return TILES.pizza;
  if (n.includes("pasta") || c.includes("pasta")) return TILES.pasta;
  if (c.includes("postre") || n.includes("tiramis")) return TILES.postre;
  if (c.includes("bebida") || n.includes("acqua") || n.includes("vino"))
    return TILES.bebida;
  if (producto.tipo === "directo" || c.includes("despensa") || c.includes("aceite"))
    return TILES.despensa;
  if (producto.tipo === "preparado") return TILES.plato;
  return TILES.plato;
}

export function colorFondoTile(producto: {
  categoria: string;
  tipo: string;
}): string {
  const c = producto.categoria.toLowerCase();
  if (c.includes("pizza")) return "bg-[#ffe8d6]";
  if (c.includes("pasta")) return "bg-[#fff3cd]";
  if (c.includes("bebida")) return "bg-[#e3f2fd]";
  if (producto.tipo === "combo") return "bg-[#f3e8ff]";
  if (producto.tipo === "directo") return "bg-[#e8f5e9]";
  return "bg-[#fff8f0]";
}