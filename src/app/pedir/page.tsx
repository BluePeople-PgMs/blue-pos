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
        <PedirClienteVista />
      </ClienteMovilShell>
    </main>
  );
}