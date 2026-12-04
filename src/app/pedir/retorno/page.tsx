import { Suspense } from "react";
import { ClienteMovilShell } from "@/components/cliente/ClienteMovilShell";
import { PedirRetornoStripe } from "@/components/cliente/PedirRetornoStripe";

export const metadata = {
  title: "Pago confirmado · Trattoria Blue",
};

export default function PedirRetornoPage() {
  return (
    <main className="flex flex-1 flex-col bg-line/20">
      <ClienteMovilShell>
        <Suspense
          fallback={
            <p className="px-4 py-16 text-center text-sm text-muted" role="status">
              Cargando…
            </p>
          }
        >
          <PedirRetornoStripe />
        </Suspense>
      </ClienteMovilShell>
    </main>
  );
}