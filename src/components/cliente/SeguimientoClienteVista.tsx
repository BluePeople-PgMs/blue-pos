"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { StepperEstadoPedido } from "@/components/cliente/StepperEstadoPedido";
import {
  avanzarEstadoMock,
  dinero,
  seguirPedidoCliente,
  textoPagoPedido,
  type PedidoSeguimiento,
} from "@/lib/cliente";
import { getSupabaseBrowser } from "@/lib/supabase";

const INTERVALO_MS = 8000;

export function SeguimientoClienteVista({ id }: { id: string }) {
  const params = useSearchParams();
  const folioUrl = params.get("folio");
  const modoUrl = params.get("modo");

  const [pedido, setPedido] = useState<PedidoSeguimiento | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enVivo, setEnVivo] = useState(false);

  async function cargar() {
    const resultado = await seguirPedidoCliente(id);
    setError(resultado.error);
    setPedido(resultado.pedido);
    setCargando(false);
  }

  useEffect(() => {
    let activo = true;

    void (async () => {
      const resultado = await seguirPedidoCliente(id);
      if (!activo) return;
      setError(resultado.error);
      setPedido(resultado.pedido);
      setCargando(false);
    })();

    const timer = setInterval(() => {
      void seguirPedidoCliente(id).then((resultado) => {
        if (!activo) return;
        if (resultado.pedido) setPedido(resultado.pedido);
      });
    }, INTERVALO_MS);

    const supabase = getSupabaseBrowser();
    const canal =
      supabase &&
      /^[0-9a-f-]{36}$/i.test(id)
        ? supabase
            .channel(`pedido-cliente-${id}`)
            .on(
              "postgres_changes",
              {
                event: "UPDATE",
                schema: "public",
                table: "pedidos_domicilio",
                filter: `id=eq.${id}`,
              },
              () => {
                void seguirPedidoCliente(id).then((resultado) => {
                  if (!activo || !resultado.pedido) return;
                  setPedido(resultado.pedido);
                });
              },
            )
            .subscribe((estado) => {
              if (!activo) return;
              setEnVivo(estado === "SUBSCRIBED");
            })
        : null;

    return () => {
      activo = false;
      clearInterval(timer);
      if (canal && supabase) void supabase.removeChannel(canal);
    };
  }, [id]);

  if (cargando) {
    return (
      <p className="text-sm text-muted" role="status">
        Cargando estado del pedido…
      </p>
    );
  }

  if (error || !pedido) {
    return (
      <section className="rounded-2xl border border-danger/30 bg-danger-soft px-5 py-6">
        <p className="text-sm text-danger">{error ?? "Pedido no encontrado."}</p>
        <Link
          href="/pedir"
          className="mt-4 inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
        >
          Hacer otro pedido
        </Link>
      </section>
    );
  }

  const folio = pedido.folio ?? folioUrl ?? "—";
  const modo = pedido.modo ?? (modoUrl === "mock" ? "mock" : "supabase");

  return (
    <div className="flex flex-col gap-8">
      <div className="rounded-2xl border border-olive/30 bg-olive-soft px-5 py-5">
        <p className="text-sm font-semibold text-olive">¡Pedido enviado!</p>
        <p className="mt-1 text-2xl font-bold">Folio {folio}</p>
        <p className="mt-2 text-sm text-muted">
          {modo === "supabase"
            ? "El restaurante lo ve en el tablero de domicilio. Cuando cocina o reparto avanzan el paso, esta pantalla se actualiza."
            : "Modo local: guardado en este navegador. Con Supabase y la migración de cliente, el mismo pedido aparece en el tablero del POS."}
        </p>
        {modo === "supabase" ? (
          <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-olive">
            <span
              className={`size-2 rounded-full ${enVivo ? "bg-olive" : "bg-warn"}`}
              aria-hidden
            />
            {enVivo ? "Conectado en vivo" : "Revisando el estado cada pocos segundos"}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => void cargar()}
          className="mt-3 text-sm font-semibold text-olive underline"
        >
          Actualizar ahora
        </button>
      </div>

      <section aria-labelledby="estado-titulo">
        <h2 id="estado-titulo" className="text-xl font-semibold">
          Estado de tu pedido
        </h2>
        <p className="mt-1 text-sm text-muted">
          Se actualiza automáticamente cada pocos segundos mientras cocina y
          reparto avanzan el pedido en el POS.
        </p>
        <div className="mt-6 rounded-2xl border border-line bg-card px-4 py-6 sm:px-6">
          <StepperEstadoPedido estado={pedido.estado} />
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card px-4 py-4">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Resumen
        </h3>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {pedido.lineas.map((linea) => (
            <li key={linea.id} className="flex justify-between gap-3">
              <span>
                {linea.cantidad} × {linea.nombre}
              </span>
              <span className="tabular-nums">
                {dinero(linea.cantidad * linea.precioUnitario)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between border-t border-line pt-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{dinero(pedido.total)}</span>
        </p>
        <p className="mt-3 text-sm text-muted">
          Entrega en: <strong className="text-foreground">{pedido.domicilio}</strong>
        </p>
        {pedido.telefono ? (
          <p className="text-sm text-muted">Tel: {pedido.telefono}</p>
        ) : null}
        {pedido.instrucciones ? (
          <p className="text-sm text-muted">Notas: {pedido.instrucciones}</p>
        ) : null}
        {pedido.repartidor ? (
          <p className="mt-2 text-sm text-muted">
            Repartidor: <strong className="text-foreground">{pedido.repartidor}</strong>
          </p>
        ) : null}
        {textoPagoPedido(pedido) ? (
          <p className="mt-2 text-sm text-muted">
            Pago: <strong className="text-foreground">{textoPagoPedido(pedido)}</strong>
          </p>
        ) : null}
      </section>

      {modo === "mock" && pedido.estado !== "entregado" ? (
        <section className="rounded-2xl border border-line bg-card px-4 py-4">
          <p className="text-sm text-muted">
            Este pedido no llegó al POS. Puedes avanzar el stepper aquí para
            ver los cinco estados.
          </p>
          <button
            type="button"
            onClick={() => {
              if (!avanzarEstadoMock(id)) return;
              void cargar();
            }}
            className="mt-3 rounded-full bg-olive px-4 py-2 text-sm font-semibold text-white"
          >
            Simular siguiente paso
          </button>
        </section>
      ) : null}

      <Link
        href="/pedir"
        className="self-center rounded-full bg-background px-4 py-2.5 text-sm font-semibold ring-1 ring-line"
      >
        Pedir de nuevo
      </Link>
    </div>
  );
}