"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMontado } from "@/lib/useMontado";

const opciones = [
  { href: "/inventario/catalogo", label: "Catálogo" },
  { href: "/inventario/movimientos", label: "Movimientos" },
  { href: "/inventario/sucursales", label: "Por sucursal" },
] as const;

export function SelectorInventario() {
  const ruta = usePathname();
  const montado = useMontado();

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Inventario">
      {opciones.map((opcion) => {
        const activo = montado && ruta === opcion.href;
        return (
          <Link
            key={opcion.href}
            href={opcion.href}
            aria-current={activo ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              activo
                ? "bg-accent text-white"
                : "border border-line bg-card text-foreground"
            }`}
          >
            {opcion.label}
          </Link>
        );
      })}
    </nav>
  );
}