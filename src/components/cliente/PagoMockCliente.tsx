"use client";

import { useState } from "react";
import { dinero, type MetodoPagoCliente, type PagoCliente } from "@/lib/cliente";

const METODOS: { id: MetodoPagoCliente; titulo: string; detalle: string }[] = [
  { id: "tarjeta", titulo: "Tarjeta", detalle: "Autorización de prueba" },
  { id: "efectivo", titulo: "Efectivo", detalle: "Pagas al recibir" },
  { id: "transferencia", titulo: "Transferencia", detalle: "Folio de prueba" },
];

const CLABE_DEMO = "646 180 157 00000000 1";

function soloDigitos(valor: string, max: number) {
  return valor.replace(/\D/g, "").slice(0, max);
}

function luhnValido(numero: string) {
  let suma = 0;
  let alternar = false;
  for (let i = numero.length - 1; i >= 0; i -= 1) {
    let digito = Number(numero[i]);
    if (alternar) {
      digito *= 2;
      if (digito > 9) digito -= 9;
    }
    suma += digito;
    alternar = !alternar;
  }
  return numero.length === 16 && suma % 10 === 0;
}

function vencimientoValido(valor: string) {
  const partes = /^(\d{2})\/(\d{2})$/.exec(valor);
  if (!partes) return false;
  const mes = Number(partes[1]);
  const anio = 2000 + Number(partes[2]);
  if (mes < 1 || mes > 12) return false;
  const limite = new Date(anio, mes, 1);
  return limite > new Date();
}

function formatearTarjeta(digitos: string) {
  return digitos.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

export function PagoMockCliente({
  total,
  pago,
  onChange,
}: {
  total: number;
  pago: PagoCliente | null;
  onChange: (pago: PagoCliente | null) => void;
}) {
  const [metodo, setMetodo] = useState<MetodoPagoCliente>(pago?.metodo ?? "tarjeta");
  const [nombre, setNombre] = useState("");
  const [numero, setNumero] = useState("");
  const [vence, setVence] = useState("");
  const [cvv, setCvv] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [autorizando, setAutorizando] = useState(false);

  function elegir(siguiente: MetodoPagoCliente) {
    setMetodo(siguiente);
    setError(null);
    if (siguiente === "efectivo") {
      onChange({
        metodo: "efectivo",
        estado: "contra_entrega",
        referencia: null,
      });
      return;
    }
    onChange(null);
  }

  async function autorizarTarjeta() {
    setError(null);
    const pan = soloDigitos(numero, 16);
    if (nombre.trim().length < 3) {
      setError("Escribe el nombre como aparece en la tarjeta.");
      return;
    }
    if (!luhnValido(pan)) {
      setError("Número de prueba inválido. Usa 4242 4242 4242 4242.");
      return;
    }
    if (!vencimientoValido(vence)) {
      setError("El vencimiento tiene que ser MM/AA y estar vigente.");
      return;
    }
    if (cvv.length < 3) {
      setError("El CVV de prueba tiene 3 o 4 dígitos.");
      return;
    }

    setAutorizando(true);
    await new Promise((resolver) => setTimeout(resolver, 700));
    setAutorizando(false);
    onChange({
      metodo: "tarjeta",
      estado: "simulado",
      referencia: `•••• ${pan.slice(-4)}`,
    });
    setCvv("");
    setNumero("");
  }

  function confirmarTransferencia() {
    const referencia = `TR-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    onChange({
      metodo: "transferencia",
      estado: "simulado",
      referencia,
    });
    setError(null);
  }

  const tarjetaLista = pago?.metodo === "tarjeta" && pago.estado === "simulado";
  const transferenciaLista =
    pago?.metodo === "transferencia" && pago.estado === "simulado";

  return (
    <section className="rounded-2xl border border-warn/30 bg-warn-soft px-4 py-4">
      <h3 className="text-sm font-semibold text-warn">Pago simulado</h3>
      <p className="mt-2 text-sm leading-relaxed text-warn/90">
        No hay pasarela ni cargo real. La tarjeta se valida en este navegador y
        al restaurante solo le llega el método y los últimos 4 dígitos.
      </p>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Método de pago">
        {METODOS.map((opcion) => (
          <button
            key={opcion.id}
            type="button"
            aria-pressed={metodo === opcion.id}
            onClick={() => elegir(opcion.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              metodo === opcion.id
                ? "bg-foreground text-background"
                : "bg-card text-muted ring-1 ring-line"
            }`}
          >
            {opcion.titulo}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-warn/80">
        {METODOS.find((opcion) => opcion.id === metodo)?.detalle} · {dinero(total)}
      </p>

      {metodo === "efectivo" ? (
        <p className="mt-3 text-sm font-medium text-foreground" role="status">
          Pagarás {dinero(total)} en efectivo al recibir el pedido.
        </p>
      ) : null}

      {metodo === "tarjeta" ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
            Nombre en la tarjeta
            <input
              value={nombre}
              onChange={(evento) => {
                setNombre(evento.target.value);
                if (tarjetaLista) onChange(null);
              }}
              autoComplete="cc-name"
              placeholder="MARIA LOPEZ"
              className="rounded-xl border border-line bg-card px-3 py-2.5 text-base font-normal outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
            Número
            <input
              inputMode="numeric"
              autoComplete="cc-number"
              value={formatearTarjeta(numero)}
              onChange={(evento) => {
                setNumero(soloDigitos(evento.target.value, 16));
                if (tarjetaLista) onChange(null);
              }}
              placeholder="4242 4242 4242 4242"
              className="rounded-xl border border-line bg-card px-3 py-2.5 font-mono text-base font-normal outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Vencimiento
            <input
              inputMode="numeric"
              autoComplete="cc-exp"
              value={vence}
              onChange={(evento) => {
                const digitos = soloDigitos(evento.target.value, 4);
                const formateado =
                  digitos.length > 2
                    ? `${digitos.slice(0, 2)}/${digitos.slice(2)}`
                    : digitos;
                setVence(formateado);
                if (tarjetaLista) onChange(null);
              }}
              placeholder="MM/AA"
              className="rounded-xl border border-line bg-card px-3 py-2.5 font-mono text-base font-normal outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            CVV
            <input
              inputMode="numeric"
              autoComplete="cc-csc"
              value={cvv}
              onChange={(evento) => setCvv(soloDigitos(evento.target.value, 4))}
              placeholder="123"
              className="rounded-xl border border-line bg-card px-3 py-2.5 font-mono text-base font-normal outline-none focus:border-accent"
            />
          </label>
          <button
            type="button"
            disabled={autorizando}
            onClick={() => void autorizarTarjeta()}
            className="rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background disabled:opacity-60 sm:col-span-2"
          >
            {autorizando ? "Autorizando…" : `Autorizar ${dinero(total)}`}
          </button>
          {tarjetaLista ? (
            <p className="text-sm font-semibold text-olive sm:col-span-2" role="status">
              Autorizado {pago.referencia}. No hubo cargo real.
            </p>
          ) : (
            <p className="text-xs text-warn/80 sm:col-span-2">
              Tarjeta de prueba: 4242 4242 4242 4242, una fecha futura y cualquier CVV.
            </p>
          )}
        </div>
      ) : null}

      {metodo === "transferencia" ? (
        <div className="mt-3 flex flex-col gap-2 text-sm">
          <p>
            CLABE de prueba:{" "}
            <span className="font-mono font-semibold">{CLABE_DEMO}</span>
          </p>
          <p>Banco demo · beneficiario Trattoria Blue · monto {dinero(total)}</p>
          <button
            type="button"
            onClick={confirmarTransferencia}
            className="self-start rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background"
          >
            Confirmar transferencia simulada
          </button>
          {transferenciaLista ? (
            <p className="font-semibold text-olive" role="status">
              Folio {pago.referencia}. El restaurante lo verá como pago simulado.
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
