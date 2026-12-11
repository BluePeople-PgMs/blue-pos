"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  nombreLineaCarrito,
  precioLineaCarrito,
  useCarritoCliente,
} from "@/components/cliente/CarritoClienteContext";
import { PagoMockCliente } from "@/components/cliente/PagoMockCliente";
import {
  crearPedidoCliente,
  dinero,
  textoPagoPedido,
  type PagoCliente,
} from "@/lib/cliente";

export function ConfirmarClienteVista() {
  const router = useRouter();
  const { lineas, envio, total, limpiarCarrito } = useCarritoCliente();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pago, setPago] = useState<PagoCliente | null>(null);

  if (lineas.length === 0) {
    return (
      <section className="rounded-2xl border border-line bg-card px-5 py-8 text-center">
        <p className="text-sm text-muted">No hay platillos para confirmar.</p>
        <Link
          href="/pedir"
          className="mt-4 inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
        >
          Ir al menú
        </Link>
      </section>
    );
  }

  async function enviarPedido() {
    setError(null);
    setEnviando(true);
    if (!pago) {
      setError("Confirma el pago simulado antes de enviar.");
      setEnviando(false);
      return;
    }
    const resultado = await crearPedidoCliente({
      envio,
      pago,
      lineas: lineas.map((linea) => ({
        productoId: linea.productoId,
        cantidad: linea.cantidad,
        nombreLinea: nombreLineaCarrito(linea),
        precioUnitario: precioLineaCarrito(linea),
      })),
    });
    setEnviando(false);

    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }

    limpiarCarrito();
    router.push(
      `/pedir/seguimiento/${resultado.id}?folio=${encodeURIComponent(resultado.folio)}&modo=${resultado.modo}`,
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-semibold">Confirma tu pedido</h2>
        <p className="mt-1 text-sm text-muted">
          Revisa todo antes de enviarlo al restaurante.
        </p>
      </div>

      {error ? (
        <p className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <section className="rounded-2xl border border-line bg-card px-4 py-4">
        <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">
          Entrega
        </h3>
        <dl className="mt-3 grid gap-2 text-sm">
          <div>
            <dt className="text-muted">Nombre</dt>
            <dd className="font-medium">{envio.nombre || "—"}</dd>
          </div>
          <div>
            <dt className="text-muted">Teléfono</dt>
            <dd className="font-medium">{envio.telefono || "—"}</dd>
          </div>
          <div>
            <dt className="text-muted">Domicilio</dt>
            <dd className="font-medium">{envio.domicilio || "—"}</dd>
          </div>
          {envio.instrucciones ? (
            <div>
              <dt className="text-muted">Instrucciones</dt>
              <dd className="font-medium">{envio.instrucciones}</dd>
            </div>
          ) : null}
        </dl>
        <Link
          href="/pedir/envio"
          className="mt-3 inline-block text-sm font-semibold text-accent"
        >
          Editar datos
        </Link>
      </section>

      <section className="rounded-2xl border border-line bg-card px-4 py-4">
        <h3 className="text-sm font-semibold tracking-wide text-muted uppercase">
          Platillos
        </h3>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {lineas.map((linea) => {
            const pu = precioLineaCarrito(linea);
            return (
              <li key={linea.key} className="flex justify-between gap-3">
                <span>
                  {linea.cantidad} × {nombreLineaCarrito(linea)}
                </span>
                <span className="shrink-0 tabular-nums">{dinero(pu * linea.cantidad)}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex justify-between border-t border-line pt-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums text-accent">{dinero(total)}</span>
        </p>
      </section>

      <PagoMockCliente total={total} pago={pago} onChange={setPago} />

      {pago ? (
        <p className="text-sm text-muted" role="status">
          Se enviará con pago: {textoPagoPedido({
            metodoPago: pago.metodo,
            pagoEstado: pago.estado,
            pagoReferencia: pago.referencia,
          })}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Link
          href="/pedir/envio"
          className="rounded-full bg-background px-4 py-2.5 text-sm font-semibold ring-1 ring-line"
        >
          ← Atrás
        </Link>
        <button
          type="button"
          disabled={enviando || !pago}
          onClick={() => void enviarPedido()}
          className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {enviando ? "Enviando…" : pago ? "Enviar pedido al restaurante" : "Confirma el pago para enviar"}
        </button>
      </div>
    </div>
  );
}