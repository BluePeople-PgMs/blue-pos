import { redirect } from "next/navigation";
import { RUTA_PORTAL_CLIENTE } from "@/lib/roles";

export default function PedirLegacyPage() {
  redirect(RUTA_PORTAL_CLIENTE);
}