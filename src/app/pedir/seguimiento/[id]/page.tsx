import { Suspense } from "react";
import { SeguimientoClienteVista } from "@/components/cliente/SeguimientoClienteVista";

export default async function SeguimientoClientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <p className="text-sm text-muted" role="status">
          Abriendo seguimiento…
        </p>
      }
    >
      <SeguimientoClienteVista id={id} />
    </Suspense>
  );
}