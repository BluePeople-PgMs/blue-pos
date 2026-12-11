import { AdminProductosVista } from "@/components/catalogos/AdminProductosVista";
import { RequiereAdministrador } from "@/components/RequiereAdministrador";

export const metadata = {
  title: "Administrar productos · Trattoria Blue",
};

export default function CatalogosAdminPage() {
  return (
    <RequiereAdministrador>
      <section className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">
            Administrar productos
          </h1>
          <p className="max-w-2xl text-base leading-7 text-muted">
            Aquí editas el catálogo que alimenta el menú de pedidos en línea y
            las pantallas de consulta.
          </p>
        </header>
        <AdminProductosVista />
      </section>
    </RequiereAdministrador>
  );
}