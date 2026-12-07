import type { ReactNode } from "react";
import { PortalPhoneFrame } from "@/components/domicilio/portal/PortalPhoneFrame";

type Props = {
  children: ReactNode;
  titulo?: string;
  mostrarHero?: boolean;
};

export function PortalClienteShell({
  children,
  titulo,
  mostrarHero = true,
}: Props) {
  return (
    <PortalPhoneFrame titulo={titulo} mostrarHero={mostrarHero}>
      {children}
    </PortalPhoneFrame>
  );
}