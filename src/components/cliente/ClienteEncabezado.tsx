"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoPizza } from "@/components/LogoPizza";
import { NOMBRE_RESTAURANTE, SLOGAN_RESTAURANTE } from "@/data/menu-cliente";
import { useCarritoCliente } from "@/components/cliente/CarritoClienteContext";
import { dinero } from "@/lib/cliente";

const PASOS = [
  { href: "/pedir", etiqueta: "Menú" },
  { href: "/pedir/carrito", etiqueta: "Carrito" },
  { href: "/pedir/envio", etiqueta: "Envío" },
  { href: "/pedir/confirmar", etiqueta: "Confirmar" },
] as const;

function indicePaso(pathname: string) {
  if (pathname.startsWith("/pedir/seguimiento")) return 4;
  const i = PASOS.findIndex((p) => p.href === pathname);
  return i >= 0 ? i : 0;
}

export function ClienteEncabezado() {
  const pathname = usePathname();
  const { total, cantidadArticulos } = useCarritoCliente();
  const paso = indicePaso(pathname);
  const enSeguimiento = pathname.startsWith("/pedir/seguimiento");

  return (
    <header className="flex flex-col gap-4 border-b border-line bg-card/80 pb-5 backdrop-blur-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <LogoPizza className="mt-1 size-11 shrink-0" />
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-olive uppercase">
              {SLOGAN_RESTAURANTE}
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              {NOMBRE_RESTAURANTE}
            </h1>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2 text-sm">
          <Link href="/" className="font-medium text-muted hover:text-foreground">
            Panel del restaurante
          </Link>
          {!enSeguimiento && cantidadArticulos > 0 ? (
            <Link
              href="/pedir/carrito"
              className="rounded-full bg-accent px-4 py-2 font-semibold text-white"
            >
              Carrito · {cantidadArticulos} · {dinero(total)}
            </Link>
          ) : null}
        </div>
      </div>

      {!enSeguimiento ? (
        <nav
          className="flex flex-wrap gap-2"
          aria-label="Pasos del pedido"
        >
          {PASOS.map((item, i) => {
            const activo = pathname === item.href;
            const hecho = i < paso;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={activo ? "step" : undefined}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                  activo
                    ? "bg-accent text-white"
                    : hecho
                      ? "bg-olive-soft text-olive ring-1 ring-olive/20"
                      : "bg-background text-muted ring-1 ring-line"
                }`}
              >
                {i + 1}. {item.etiqueta}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </header>
  );
}