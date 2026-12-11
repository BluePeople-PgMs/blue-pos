import { CarritoClienteProvider } from "@/components/cliente/CarritoClienteContext";
import { ClienteEncabezado } from "@/components/cliente/ClienteEncabezado";

export const metadata = {
  title: "Pedir en línea · Trattoria Blue",
  description: "Menú, carrito y seguimiento de pedido a domicilio.",
};

export const instant = false;

export default function PedirLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CarritoClienteProvider>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-6 lg:px-6">
        <ClienteEncabezado />
        {children}
      </main>
    </CarritoClienteProvider>
  );
}