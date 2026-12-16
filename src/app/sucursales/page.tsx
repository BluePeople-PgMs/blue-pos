import Link from "next/link";
import { RequiereAdministrador } from "@/components/RequiereAdministrador";
import { RequiereSesion } from "@/components/RequiereSesion";
import { SucursalesVista } from "@/components/sucursales/SucursalesVista";

export const metadata = {
  title: "Sucursales · Pizza Loka",
};

export default function SucursalesPage() {
  return (
    <RequiereSesion>
      <RequiereAdministrador>
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
          <header className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-semibold tracking-[0.14em] text-accent uppercase">
                Sucursales
              </p>
              <Link href="/" className="text-sm font-medium text-muted">
                Inicio
              </Link>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Locales de Pizza Loka
            </h1>
            <p className="max-w-2xl text-base leading-7 text-muted">
              Crea y edita cada sucursal: dirección, horario de la semana y un
              enlace de mapas de prueba.
            </p>
          </header>
          <SucursalesVista />
        </main>
      </RequiereAdministrador>
    </RequiereSesion>
  );
}