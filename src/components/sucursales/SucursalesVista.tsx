"use client";

import { useEffect, useState } from "react";
import {
  DIAS_SEMANA,
  formularioVacio,
  guardarSucursal,
  listarSucursales,
  sembrarSucursalesDemo,
  resumenDireccion,
  resumenHorario,
  type DatosSucursalForm,
  type HorarioDia,
  type Sucursal,
} from "@/lib/sucursales";

function sucursalAForm(sucursal: Sucursal): DatosSucursalForm {
  return {
    nombre: sucursal.nombre,
    direccionLinea1: sucursal.direccionLinea1,
    direccionLinea2: sucursal.direccionLinea2,
    codigoPostal: sucursal.codigoPostal,
    ciudad: sucursal.ciudad,
    estado: sucursal.estado,
    pais: sucursal.pais,
    telefono: sucursal.telefono,
    linkMapas: sucursal.linkMapas,
    horarios: sucursal.horarios.map((h) => ({ ...h })),
  };
}

export function SucursalesVista() {
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [form, setForm] = useState<DatosSucursalForm>(formularioVacio());
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function recargar() {
    let { error, sucursales: lista } = await listarSucursales();
    if (!error && lista.length === 0) {
      const siembra = await sembrarSucursalesDemo();
      if (siembra.error) {
        error = siembra.error;
      } else if (siembra.creadas > 0) {
        const otra = await listarSucursales();
        error = otra.error;
        lista = otra.sucursales;
      }
    }
    setAviso(error);
    setSucursales(lista);
    setCargando(false);
  }

  useEffect(() => {
    void recargar();
  }, []);

  function empezarEdicion(sucursal: Sucursal) {
    setEditandoId(sucursal.id);
    setForm(sucursalAForm(sucursal));
    setMensaje(null);
  }

  function nuevaSucursal() {
    setEditandoId("nuevo");
    setForm(formularioVacio());
    setMensaje(null);
  }

  function cancelarEdicion() {
    setEditandoId(null);
    setForm(formularioVacio());
    setMensaje(null);
  }

  function actualizarHorario(indice: number, cambios: Partial<HorarioDia>) {
    setForm((prev) => {
      const horarios = prev.horarios.map((h, i) =>
        i === indice ? { ...h, ...cambios } : h,
      );
      return { ...prev, horarios };
    });
  }

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    setMensaje(null);
    setGuardando(true);
    const id = editandoId === "nuevo" ? null : editandoId;
    const { error } = await guardarSucursal(form, id);
    setGuardando(false);
    if (error) {
      setMensaje(error);
      return;
    }
    setMensaje(
      id
        ? "Sucursal actualizada."
        : "Sucursal creada. Ya aparece en la lista.",
    );
    setEditandoId(null);
    setForm(formularioVacio());
    setCargando(true);
    await recargar();
  }

  if (cargando && sucursales.length === 0 && !editandoId) {
    return (
      <p
        role="status"
        className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted"
      >
        Cargando sucursales…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {aviso ? (
        <p
          role="status"
          className="rounded-2xl border border-warn/30 bg-warn-soft px-5 py-4 text-sm text-warn"
        >
          {aviso}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {sucursales.length}{" "}
          {sucursales.length === 1 ? "sucursal" : "sucursales"} registradas
        </p>
        {!editandoId ? (
          <button
            type="button"
            onClick={nuevaSucursal}
            className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
          >
            Nueva sucursal
          </button>
        ) : null}
      </div>

      {editandoId ? (
        <form
          onSubmit={enviar}
          className="flex flex-col gap-5 rounded-2xl border border-line bg-card px-5 py-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {editandoId === "nuevo" ? "Crear sucursal" : "Editar sucursal"}
            </h2>
            <button
              type="button"
              onClick={cancelarEdicion}
              className="text-sm font-medium text-muted hover:text-foreground"
            >
              Cancelar
            </button>
          </div>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Nombre de sucursal
            <input
              value={form.nombre}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, nombre: e.target.value }))
              }
              className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              placeholder="Ej. Pizza Loka Centro"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Teléfono
            <input
              type="tel"
              value={form.telefono}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, telefono: e.target.value }))
              }
              className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              placeholder="Ej. 81 1234 5678"
            />
          </label>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-semibold">Dirección</legend>
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Línea 1
              <input
                value={form.direccionLinea1}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    direccionLinea1: e.target.value,
                  }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Línea 2 (opcional)
              <input
                value={form.direccionLinea2}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    direccionLinea2: e.target.value,
                  }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Código postal
              <input
                value={form.codigoPostal}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    codigoPostal: e.target.value,
                  }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Ciudad
              <input
                value={form.ciudad}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, ciudad: e.target.value }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Estado
              <input
                value={form.estado}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, estado: e.target.value }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              País
              <input
                value={form.pais}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, pais: e.target.value }))
                }
                className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
              />
            </label>
          </fieldset>

          <label className="flex flex-col gap-1 text-sm font-medium">
            Link a mapas (demo)
            <input
              value={form.linkMapas}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, linkMapas: e.target.value }))
              }
              placeholder="https://maps.example.com/tu-sucursal"
              className="rounded-xl border border-line bg-background px-3 py-2 font-normal"
            />
          </label>

          <fieldset className="flex flex-col gap-3">
            <legend className="text-sm font-semibold">Horario</legend>
            <ul className="flex flex-col gap-2">
              {form.horarios.map((horario, indice) => {
                const etiqueta =
                  DIAS_SEMANA.find((d) => d.id === horario.dia)?.etiqueta ??
                  horario.dia;
                return (
                  <li
                    key={horario.dia}
                    className="grid gap-2 rounded-xl border border-line bg-background px-3 py-3 sm:grid-cols-[7rem_1fr_1fr_auto]"
                  >
                    <span className="text-sm font-semibold">{etiqueta}</span>
                    <label className="flex flex-col gap-0.5 text-xs font-medium text-muted">
                      Apertura
                      <input
                        type="time"
                        disabled={horario.cerrado}
                        value={horario.apertura}
                        onChange={(e) =>
                          actualizarHorario(indice, { apertura: e.target.value })
                        }
                        className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-foreground disabled:opacity-50"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5 text-xs font-medium text-muted">
                      Cierre
                      <input
                        type="time"
                        disabled={horario.cerrado}
                        value={horario.cierre}
                        onChange={(e) =>
                          actualizarHorario(indice, { cierre: e.target.value })
                        }
                        className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-foreground disabled:opacity-50"
                      />
                    </label>
                    <label className="flex items-end gap-2 pb-1 text-sm">
                      <input
                        type="checkbox"
                        checked={horario.cerrado}
                        onChange={(e) =>
                          actualizarHorario(indice, { cerrado: e.target.checked })
                        }
                      />
                      Cerrado
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={guardando}
              className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            {mensaje ? (
              <p role="status" className="text-sm text-muted">
                {mensaje}
              </p>
            ) : null}
          </div>
        </form>
      ) : null}

      {sucursales.length === 0 ? (
        <p className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">
          Todavía no hay sucursales. Crea una con el botón de arriba o ejecuta en
          la terminal: node scripts/aplicar-migracion-sucursales.mjs
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {sucursales.map((sucursal) => (
            <li
              key={sucursal.id}
              className="flex flex-col gap-3 rounded-2xl border border-line bg-card px-5 py-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold leading-snug">
                  {sucursal.nombre}
                </h3>
                <button
                  type="button"
                  onClick={() => empezarEdicion(sucursal)}
                  className="shrink-0 rounded-lg border border-line bg-background px-3 py-1.5 text-sm font-semibold text-accent hover:bg-accent-soft"
                >
                  Editar
                </button>
              </div>
              <p className="text-sm leading-6 text-muted">
                {resumenDireccion(sucursal)}
              </p>
              {sucursal.telefono ? (
                <p className="text-sm text-muted">
                  Teléfono:{" "}
                  <a
                    href={`tel:${sucursal.telefono.replace(/\s+/g, "")}`}
                    className="font-semibold text-foreground"
                  >
                    {sucursal.telefono}
                  </a>
                </p>
              ) : (
                <p className="text-sm text-muted">Sin teléfono registrado</p>
              )}
              <p className="text-sm text-muted">
                Horario: {resumenHorario(sucursal.horarios)}
              </p>
              {sucursal.linkMapas ? (
                <a
                  href={sucursal.linkMapas}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-accent underline-offset-2 hover:underline"
                >
                  Ver en mapas (demo)
                </a>
              ) : (
                <p className="text-sm text-muted">Sin enlace a mapas</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}