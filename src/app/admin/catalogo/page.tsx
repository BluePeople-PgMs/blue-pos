import { CatalogoAdminVista } from "@/components/admin/CatalogoAdminVista";
import { RequiereAdministrador } from "@/components/RequiereAdministrador";
import { RequiereSesion } from "@/components/RequiereSesion";

export const metadata = {
  title: "Admin catálogo · Trattoria Blue",
};

export default function AdminCatalogoPage() {
  return (
    <RequiereSesion>
      <RequiereAdministrador>
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-10">
          <header className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">
              Catálogo y precios
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-muted">
              Los cambios se reflejan en ventas y en pedir. Desactivar no borra
              el historial. La imagen es una URL pública (https://…).
            </p>
          </header>
          <CatalogoAdminVista />
        </main>
      </RequiereAdministrador>
    </RequiereSesion>
  );
}