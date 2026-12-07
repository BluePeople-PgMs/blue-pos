"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BarraSesion } from "@/components/BarraSesion";
import { GuardiaRutaPorRol } from "@/components/GuardiaRutaPorRol";
import { NavMovilPrototipo } from "@/components/navegacion/NavMovilPrototipo";
import { esRutaPortalCliente } from "@/lib/roles";

export function EnvoltorioApp({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const portalCliente = esRutaPortalCliente(pathname);

  return (
    <>
      {portalCliente ? null : <BarraSesion />}
      <GuardiaRutaPorRol>{children}</GuardiaRutaPorRol>
      {portalCliente ? null : <NavMovilPrototipo />}
    </>
  );
}