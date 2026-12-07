import Link from "next/link";
import { PortalClienteShell } from "@/components/domicilio/PortalClienteShell";
import { FormularioPortalCuenta } from "@/components/domicilio/portal/FormularioPortalCuenta";
import { PortalHistorial } from "@/components/domicilio/portal/PortalHistorial";
import { RUTA_PORTAL_CLIENTE } from "@/lib/roles";

export default function OrdenCuentaPage() {
  return (
    <PortalClienteShell titulo="Mi cuenta" mostrarHero={false}>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
        <Link
          href={RUTA_PORTAL_CLIENTE}
          className="text-sm font-semibold text-olive"
        >
          ← Volver al menú
        </Link>

        <section className="rounded-2xl border border-line/80 bg-card/80 p-4">
          <h1 className="font-display text-lg font-semibold text-foreground">
            Mi cuenta
          </h1>
          <p className="mt-1 text-xs text-muted">
            Varias personas pueden probar a la vez: cada una con su correo en
            este portal. El POS del restaurante usa otra sesión en /login.
          </p>
          <div className="mt-4">
            <FormularioPortalCuenta />
          </div>
        </section>

        <section className="rounded-2xl border border-line/80 bg-card/80 p-4">
          <h2 className="text-base font-semibold text-foreground">
            Historial de pedidos y pagos
          </h2>
          <div className="mt-3">
            <PortalHistorial />
          </div>
        </section>
      </div>
    </PortalClienteShell>
  );
}