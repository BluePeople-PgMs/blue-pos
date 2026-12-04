import { Suspense } from "react";
import { ClienteMovilShell } from "@/components/cliente/ClienteMovilShell";
import { PedirClienteVista } from "@/components/cliente/PedirClienteVista";

export const metadata = {
  title: "Pedir a domicilio · Trattoria Blue",
  description: "Menú público para pedir a domicilio sin iniciar sesión.",
};

export default function PedirPage() {
  return (
    <main className="flex flex-1 flex-col bg-line/20">
      <ClienteMovilShell>
        <Suspense
          fallback={
            <p className="px-4 py-16 text-center text-sm text-muted" role="status">
              Cargando menú…
            </p>
          }
        >
          <PedirClienteVista />
        </Suspense>
      </ClienteMovilShell>
    </main>
  );
}