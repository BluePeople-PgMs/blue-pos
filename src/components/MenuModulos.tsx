"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useRol } from "@/components/contexto/RolContext";
import { menuAgrupado, type ItemMenu } from "@/lib/navegacion";
import { menuVisibleParaRol } from "@/lib/roles";
import { useMontado } from "@/lib/useMontado";

function rutaActiva(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function claseBoton(activo: boolean) {
  return `inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
    activo
      ? "bg-accent text-white"
      : "text-white/80 hover:bg-white/10 hover:text-white"
  }`;
}

function EnlaceModulo({
  item,
  pathname,
  montado,
}: {
  item: ItemMenu;
  pathname: string;
  montado: boolean;
}) {
  const activo = montado && rutaActiva(pathname, item.href);
  return (
    <Link href={item.href} className={claseBoton(activo)}>
      {item.nombre}
    </Link>
  );
}

function MenuDesplegable({
  titulo,
  items,
  pathname,
  montado,
}: {
  titulo: string;
  items: ItemMenu[];
  pathname: string;
  montado: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const algunoActivo =
    montado && items.some((item) => rutaActiva(pathname, item.href));

  useEffect(() => {
    setAbierto(false);
  }, [pathname]);

  useEffect(() => {
    function clicFuera(evento: MouseEvent) {
      if (!caja.current?.contains(evento.target as Node)) {
        setAbierto(false);
      }
    }
    function tecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAbierto(false);
    }
    document.addEventListener("mousedown", clicFuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", clicFuera);
      document.removeEventListener("keydown", tecla);
    };
  }, []);

  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        aria-expanded={abierto}
        aria-haspopup="menu"
        onClick={() => setAbierto((valor) => !valor)}
        className={claseBoton(algunoActivo || abierto)}
      >
        {titulo}
        <span className="text-[0.65rem]" aria-hidden>
          {abierto ? "▴" : "▾"}
        </span>
      </button>
      {abierto ? (
        <ul
          role="menu"
          className="absolute left-0 z-50 mt-1 min-w-44 rounded-xl border border-line bg-card py-1 shadow-lg"
        >
          {items.map((item) => {
            const activo = montado && rutaActiva(pathname, item.href);
            return (
              <li key={item.href} role="none">
                <Link
                  role="menuitem"
                  href={item.href}
                  className={`block px-3 py-2 text-sm ${
                    activo
                      ? "bg-accent-soft font-semibold text-accent"
                      : "text-foreground hover:bg-accent-soft hover:text-accent"
                  }`}
                >
                  {item.nombre}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function MenuModulos() {
  const pathname = usePathname();
  const montado = useMontado();
  const { rol, estado } = useRol();

  const grupos = menuAgrupado
    .map((grupo) => ({
      titulo: grupo.titulo,
      items:
        estado === "listo"
          ? grupo.items.filter((item) => menuVisibleParaRol(rol, item.roles))
          : grupo.items,
    }))
    .filter((grupo) => grupo.items.length > 0);

  return (
    <nav
      className="border-t border-white/10 bg-black/25"
      aria-label="Módulos del sistema"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-1 px-4 py-2">
        {grupos.map((grupo) =>
          grupo.items.length === 1 ? (
            <EnlaceModulo
              key={grupo.items[0].href}
              item={grupo.items[0]}
              pathname={pathname}
              montado={montado}
            />
          ) : (
            <MenuDesplegable
              key={grupo.titulo}
              titulo={grupo.titulo}
              items={grupo.items}
              pathname={pathname}
              montado={montado}
            />
          ),
        )}
      </div>
    </nav>
  );
}
