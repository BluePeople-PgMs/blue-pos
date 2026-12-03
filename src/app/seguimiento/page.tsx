import { Suspense } from "react";
import { ClienteMovilShell } from "@/components/cliente/ClienteMovilShell";
import { SeguimientoClienteVista } from "@/components/cliente/SeguimientoClienteVista";

export const metadata = {
  title: "Seguimiento · Trattoria Blue",
  description: "Consulta el estado de tu pedido a domicilio.",
};

export default function SeguimientoPage() {
  return (
    <main className="flex flex-1 flex-col bg-line/20">
      <ClienteMovilShell>
        <Suspense
          fallback={
            <p className="px-4 py-12 text-center text-sm text-muted" role="status">
              Cargando…
            </p>
          }
        >
          <SeguimientoClienteVista />
        </Suspense>
      </ClienteMovilShell>
    </main>
  );
}