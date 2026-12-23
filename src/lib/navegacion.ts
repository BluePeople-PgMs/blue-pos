import type { RolSistema } from "@/lib/roles";

export type ItemMenu = {
  nombre: string;
  href: string;
  resumen: string;
  tablas: string[];
  /** Inventario, ventas, pagos y cancelaciones exigen sesión. */
  requiereSesion: boolean;
  /** Sin lista = visible para todos los roles con sesión. */
  roles?: RolSistema[];
};

export type GrupoMenu = {
  titulo: string;
  items: ItemMenu[];
};

const catalogos: ItemMenu = {
  nombre: "Catálogos",
  href: "/catalogos",
  resumen: "Comidas preparadas y productos empacados de Pizza Loka.",
  tablas: ["categorias", "unidades", "productos", "cajas", "proveedores", "producto_proveedores"],
  requiereSesion: true,
  roles: ["cajero", "administrador"],
};

const inventario: ItemMenu = {
  nombre: "Inventario",
  href: "/inventario",
  resumen: "Captura de entradas. Las salidas llegan desde las ventas.",
  tablas: ["existencias", "movimientos_inventario"],
  requiereSesion: true,
  roles: ["administrador"],
};

const recetas: ItemMenu = {
  nombre: "Recetas",
  href: "/recetas",
  resumen: "Qué insumos lleva un producto preparado.",
  tablas: ["recetas", "receta_insumos"],
  requiereSesion: true,
  roles: ["administrador"],
};

const ventas: ItemMenu = {
  nombre: "Ventas",
  href: "/ventas",
  resumen: "Abrir ventas, agregar productos y cobrar.",
  tablas: ["ventas", "venta_lineas"],
  requiereSesion: true,
  roles: ["cajero", "administrador"],
};

const combos: ItemMenu = {
  nombre: "Combos",
  href: "/combos",
  resumen: "Combos con entrada, bebida y plato fuerte desde los catálogos.",
  tablas: ["productos", "combo_componentes"],
  requiereSesion: false,
  roles: ["administrador"],
};

const domicilio: ItemMenu = {
  nombre: "Domicilio",
  href: "/domicilio",
  resumen: "Recibir pedidos y avanzar cocina, reparto y entrega.",
  tablas: ["pedidos_domicilio", "pedido_lineas"],
  requiereSesion: true,
  roles: ["cajero", "administrador"],
};

const pagos: ItemMenu = {
  nombre: "Pagos",
  href: "/pagos",
  resumen: "Cobra ventas abiertas y consulta historial de pagos.",
  tablas: ["pagos"],
  requiereSesion: true,
  roles: ["administrador"],
};

const sucursales: ItemMenu = {
  nombre: "Sucursales",
  href: "/sucursales",
  resumen: "Alta y edición de locales: dirección, horario y mapa demo.",
  tablas: ["sucursales"],
  requiereSesion: true,
  roles: ["administrador"],
};

export const menuAgrupado: GrupoMenu[] = [
  {
    titulo: "Inventarios",
    items: [catalogos, inventario, recetas],
  },
  {
    titulo: "Pedidos",
    items: [ventas, combos, domicilio, pagos],
  },
  {
    titulo: "Sucursales",
    items: [sucursales],
  },
];

export const menuModulos: ItemMenu[] = menuAgrupado.flatMap(
  (grupo) => grupo.items,
);
