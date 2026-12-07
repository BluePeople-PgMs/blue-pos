import type { ReactNode } from "react";
import { PortalAuthProvider } from "@/components/domicilio/portal/PortalAuthProvider";

/** Vista tipo app móvil: sin padding del POS en escritorio. */
export default function OrdenLayout({ children }: { children: ReactNode }) {
  return (
    <PortalAuthProvider>
      <div className="portal-app-backdrop min-h-dvh w-full">{children}</div>
    </PortalAuthProvider>
  );
}