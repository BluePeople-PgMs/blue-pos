import Link from "next/link";
import { SelectorInventario } from "@/components/inventario/SelectorInventario";
import { RequiereAdministrador } from "@/components/RequiereAdministrador";
import { RequiereSesion } from "@/components/RequiereSesion";

export default function InventarioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequiereSesion>
      <RequiereAdministrador>
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
          <header className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-semibold tracking-[0.14em] text-accent uppercase">
                Inventarios
              </p>
              <Link href="/" className="text-sm font-medium text-muted">
                Inicio
              </Link>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">Inventario</h1>
            <p className="max-w-2xl text-base leading-7 text-muted">
              Consulta el catálogo, registra entradas y salidas, y revisa cuánto
              hay de cada insumo en cada sucursal.
            </p>
            <SelectorInventario />
          </header>
          {children}
        </main>
      </RequiereAdministrador>
    </RequiereSesion>
  );
}