import Link from "next/link";
import { DomicilioVista } from "@/components/domicilio/DomicilioVista";
import { RequiereSesion } from "@/components/RequiereSesion";

export const metadata = {
  title: "A Domicilio · Trattoria Blue",
};

export default function DomicilioPage() {
  return (
    <RequiereSesion>
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-6 lg:px-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-olive uppercase">
              Reparto
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              A Domicilio
            </h1>
            <p className="mt-1 max-w-xl text-sm text-muted">
              Los pedidos se guardan en JSON en este navegador (
              <code className="text-xs">localStorage</code>). El catálogo sigue
              leyéndose de Supabase.
            </p>
          </div>
          <Link
            href="/"
            className="text-sm font-medium text-muted hover:text-foreground"
          >
            Inicio
          </Link>
        </header>
        <DomicilioVista />
      </main>
    </RequiereSesion>
  );
}