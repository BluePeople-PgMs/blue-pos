"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useCarritoCliente } from "@/components/cliente/CarritoClienteContext";
import { telefonoClienteValido } from "@/lib/cliente";

export function EnvioClienteVista() {
  const router = useRouter();
  const { envio, setEnvio, lineas } = useCarritoCliente();
  const [errorTelefono, setErrorTelefono] = useState<string | null>(null);

  function continuar(evento: FormEvent) {
    evento.preventDefault();
    if (lineas.length === 0) {
      router.push("/pedir");
      return;
    }
    if (!telefonoClienteValido(envio.telefono)) {
      setErrorTelefono("Escribe un teléfono de 8 a 15 dígitos.");
      return;
    }
    setErrorTelefono(null);
    router.push("/pedir/confirmar");
  }

  if (lineas.length === 0) {
    return (
      <section className="rounded-2xl border border-line bg-card px-5 py-8 text-center">
        <p className="text-sm text-muted">Primero agrega platillos al carrito.</p>
        <Link
          href="/pedir"
          className="mt-4 inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
        >
          Ir al menú
        </Link>
      </section>
    );
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={continuar}>
      <div>
        <h2 className="text-2xl font-semibold">Datos de envío</h2>
        <p className="mt-1 text-sm text-muted">
          Usaremos esta información para preparar y entregar tu pedido.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Nombre completo
          <input
            required
            value={envio.nombre}
            onChange={(e) => setEnvio({ nombre: e.target.value })}
            autoComplete="name"
            placeholder="María López"
            className="rounded-xl border border-line bg-card px-3 py-2.5 text-base font-normal outline-none focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Teléfono
          <input
            required
            type="tel"
            value={envio.telefono}
            onChange={(e) => setEnvio({ telefono: e.target.value })}
            autoComplete="tel"
            placeholder="55 1234 5678"
            aria-invalid={errorTelefono ? true : undefined}
            className="rounded-xl border border-line bg-card px-3 py-2.5 text-base font-normal outline-none focus:border-accent"
          />
          {errorTelefono ? (
            <span className="text-sm font-normal text-danger" role="alert">
              {errorTelefono}
            </span>
          ) : null}
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Domicilio de entrega
          <input
            required
            value={envio.domicilio}
            onChange={(e) => setEnvio({ domicilio: e.target.value })}
            autoComplete="street-address"
            placeholder="Calle, número, colonia, ciudad"
            className="rounded-xl border border-line bg-card px-3 py-2.5 text-base font-normal outline-none focus:border-accent"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Instrucciones especiales
          <textarea
            value={envio.instrucciones}
            onChange={(e) => setEnvio({ instrucciones: e.target.value })}
            rows={3}
            placeholder="Ej. Timbre 402, dejar con portería, sin picante"
            className="resize-y rounded-xl border border-line bg-card px-3 py-2.5 text-base font-normal outline-none focus:border-accent"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/pedir/carrito"
          className="rounded-full bg-background px-4 py-2.5 text-sm font-semibold ring-1 ring-line"
        >
          ← Carrito
        </Link>
        <button
          type="submit"
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white"
        >
          Revisar pedido →
        </button>
      </div>
    </form>
  );
}