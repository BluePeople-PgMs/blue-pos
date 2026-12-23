"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRol } from "@/components/contexto/RolContext";
import { useMontado } from "@/lib/useMontado";

const opciones = [
  { href: "/catalogos/comidas", label: "Comidas preparadas" },
  { href: "/catalogos/productos", label: "Productos terminados" },
  { href: "/catalogos/admin", label: "Administrar", admin: true },
  { href: "/catalogos/proveedores", label: "Proveedores", admin: true },
] as const;

export function SelectorCatalogo() {
  const ruta = usePathname();
  const montado = useMontado();
  const { esAdministrador } = useRol();

  const enlaces = opciones.filter(
    (opcion) => !("admin" in opcion && opcion.admin) || esAdministrador,
  );

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Catálogos">
      {enlaces.map((opcion) => {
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
