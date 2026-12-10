"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { crearPedidoDomicilioClientePagado } from "@/lib/domicilio";

export function PedirRetornoStripe() {
  const params = useSearchParams();
  const sessionId = params.get("session_id") ?? "";
  const [estado, setEstado] = useState<"cargando" | "ok" | "error">("cargando");
  const [folio, setFolio] = useState<string | null>(null);
  const [telefono, setTelefono] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setEstado("error");
      setMensaje("No recibimos el identificador del pago.");
      return;
    }

    let activo = true;

    void (async () => {
      const res = await fetch(
        `/api/stripe/session?session_id=${encodeURIComponent(sessionId)}`,
      );
      const data = (await res.json()) as {
        error?: string;
        pedido?: {
          cliente: string;
          telefono: string;
          domicilio: string;
          notas?: string;
          lineas: { producto_id: string; cantidad: number }[];
        };
      };

      if (!res.ok || !data.pedido) {
        if (!activo) return;
        setEstado("error");
        setMensaje(data.error ?? "No se pudo validar el pago.");
        return;
      }

      const consumoRes = await fetch("/api/pedido/consumir-inventario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      });
      const consumoData = (await consumoRes.json()) as { error?: string };
      if (!consumoRes.ok) {
        if (!activo) return;
        setEstado("error");
        setMensaje(
          consumoData.error ??
            "El pago se registró pero no hubo stock suficiente. Contacta al restaurante.",
        );
        return;
      }

      const r = await crearPedidoDomicilioClientePagado({
        ...data.pedido,
        stripeSessionId: sessionId,
      });

      if (!activo) return;

      if (r.error || !r.folio) {
        setEstado("error");
        setMensaje(
          r.error ??
            "El pago se registró pero no pudimos crear el pedido. Contacta al restaurante con tu comprobante de Stripe.",
        );
        return;
      }

      setTelefono(data.pedido.telefono);
      setFolio(r.folio);
      setEstado("ok");
    })();

    return () => {
      activo = false;
    };
  }, [sessionId]);

  if (estado === "cargando") {
    return (
      <p className="px-4 py-16 text-center text-sm text-muted" role="status">
        Confirmando tu pago…
      </p>
    );
  }

  if (estado === "error") {
    return (
      <div className="flex flex-col gap-4 px-4 py-10 text-center">
        <p className="text-sm text-red-800" role="alert">
          {mensaje}
        </p>
        <Link href="/pedir" className="text-sm font-semibold text-accent">
          Volver a pedir
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 px-4 py-8 text-center">
      <p className="text-5xl" aria-hidden>
        ✅
      </p>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-olive">
        Pago con tarjeta recibido
      </p>
      <h1 className="font-display text-2xl font-semibold">¡Gracias!</h1>
      <div className="rounded-2xl border border-line bg-card px-4 py-5 shadow-sm">
        <p className="text-sm text-muted">Tu folio</p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-accent">
          {folio}
        </p>
      </div>
      <p className="text-sm leading-relaxed text-muted">
        Tu pedido ya está en cocina como <strong>Recibido</strong>.
      </p>
      {folio && telefono ? (
        <Link
          href={`/seguimiento?folio=${encodeURIComponent(folio)}&tel=${encodeURIComponent(telefono)}`}
          className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent text-base font-semibold text-white"
        >
          Ver seguimiento
        </Link>
      ) : null}
      <Link href="/pedir" className="text-sm font-medium text-muted">
        Hacer otro pedido
      </Link>
    </div>
  );
}