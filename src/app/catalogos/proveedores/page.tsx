import { ProveedoresVista } from "@/components/catalogos/ProveedoresVista";
import { RequiereAdministrador } from "@/components/RequiereAdministrador";

export const metadata = {
  title: "Proveedores · Pizza Loka",
};

export default function CatalogosProveedoresPage() {
  return (
    <RequiereAdministrador>
      <ProveedoresVista />
    </RequiereAdministrador>
  );
}