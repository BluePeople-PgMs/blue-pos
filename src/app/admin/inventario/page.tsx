import { redirect } from "next/navigation";

/** Misma pantalla que /inventario (evita duplicar menú). */
export default function AdminInventarioRedirectPage() {
  redirect("/inventario");
}