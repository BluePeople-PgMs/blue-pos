"use client";

import { type FormEvent, useEffect, useState } from "react";
import { getSupabasePortal } from "@/lib/supabase-portal";
import { guardarPerfilClientePortal } from "@/lib/portal-perfil";
import { usePortalAuth } from "@/components/domicilio/portal/PortalAuthProvider";

type Modo = "entrar" | "registro";

type Props = {
  onListo?: () => void;
};

export function FormularioPortalCuenta({ onListo }: Props) {
  const { recargar, user, cerrarSesion, perfil, actualizarPerfil } =
    usePortalAuth();
  const [nombrePerfil, setNombrePerfil] = useState(perfil.nombre);
  const [telefonoPerfil, setTelefonoPerfil] = useState(perfil.telefono);
  const [modo, setModo] = useState<Modo>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    setNombrePerfil(perfil.nombre);
    setTelefonoPerfil(perfil.telefono);
  }, [perfil.nombre, perfil.telefono]);

  if (user) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Sesión: <strong className="text-foreground">{user.email}</strong>
        </p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-foreground">Nombre en pedidos</span>
          <input
            className="rounded-xl border border-line bg-card px-3 py-2"
            value={nombrePerfil}
            onChange={(e) => setNombrePerfil(e.target.value)}
            onBlur={() =>
              void actualizarPerfil({
                nombre: nombrePerfil,
                telefono: telefonoPerfil,
              })
            }
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-foreground">Teléfono</span>
          <input
            className="rounded-xl border border-line bg-card px-3 py-2"
            value={telefonoPerfil}
            onChange={(e) => setTelefonoPerfil(e.target.value)}
            onBlur={() =>
              void actualizarPerfil({
                nombre: nombrePerfil,
                telefono: telefonoPerfil,
              })
            }
          />
        </label>
        <button
          type="button"
          onClick={() => void cerrarSesion()}
          className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-muted"
        >
          Cerrar sesión
        </button>
        <p className="text-xs text-muted">
          Puedes seguir pidiendo como invitado después de cerrar sesión.
        </p>
      </div>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMensaje(null);
    setCargando(true);

    const supabase = getSupabasePortal();
    if (!supabase) {
      setCargando(false);
      setMensaje("Falta configuración de Supabase.");
      return;
    }

    const correo = email.trim();
    if (!correo || !password) {
      setCargando(false);
      setMensaje("Escribe correo y contraseña.");
      return;
    }

    if (modo === "entrar") {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: correo,
        password,
      });
      setCargando(false);
      if (error || !data.session) {
        setMensaje(error?.message ?? "No se pudo iniciar sesión.");
        return;
      }

      const { data: perfilRow } = await supabase
        .from("perfiles")
        .select("rol")
        .eq("id", data.session.user.id)
        .maybeSingle();

      if (perfilRow?.rol !== "cliente_portal") {
        await supabase.auth.signOut();
        setMensaje(
          "Esta cuenta es del punto de venta (cajero/admin). Crea una cuenta nueva aquí o usa el login del staff en /login.",
        );
        return;
      }

      await recargar();
      onListo?.();
      return;
    }

    if (!nombre.trim() || !telefono.trim()) {
      setCargando(false);
      setMensaje("Para registrarte, indica nombre y teléfono de contacto.");
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: correo,
      password,
      options: {
        data: {
          es_portal_cliente: true,
          nombre: nombre.trim(),
          telefono: telefono.trim(),
        },
      },
    });
    setCargando(false);
    if (error) {
      setMensaje(error.message);
      return;
    }

    if (data.session?.user) {
      await guardarPerfilClientePortal(supabase, data.session.user.id, {
        nombre: nombre.trim(),
        telefono: telefono.trim(),
      });
      await recargar();
      onListo?.();
      setMensaje("Cuenta creada. Ya puedes ver tu historial al pedir.");
      return;
    }

    setMensaje(
      "Revisa tu correo si el proyecto pide confirmación. Luego entra con tu contraseña.",
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setModo("entrar")}
          className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold ${
            modo === "entrar"
              ? "bg-olive text-white"
              : "bg-line/50 text-muted"
          }`}
        >
          Entrar
        </button>
        <button
          type="button"
          onClick={() => setModo("registro")}
          className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold ${
            modo === "registro"
              ? "bg-olive text-white"
              : "bg-line/50 text-muted"
          }`}
        >
          Crear cuenta
        </button>
      </div>

      {modo === "registro" ? (
        <>
          <input
            className="rounded-xl border border-line bg-card px-3 py-2 text-sm"
            placeholder="Tu nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            autoComplete="name"
          />
          <input
            className="rounded-xl border border-line bg-card px-3 py-2 text-sm"
            placeholder="Teléfono"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            autoComplete="tel"
          />
        </>
      ) : null}

      <input
        className="rounded-xl border border-line bg-card px-3 py-2 text-sm"
        type="email"
        placeholder="Correo"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
      />
      <input
        className="rounded-xl border border-line bg-card px-3 py-2 text-sm"
        type="password"
        placeholder="Contraseña"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete={
          modo === "registro" ? "new-password" : "current-password"
        }
      />

      {mensaje ? (
        <p className="text-sm text-warn" role="alert">
          {mensaje}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={cargando}
        className="rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        {cargando
          ? "Espera…"
          : modo === "entrar"
            ? "Entrar al portal"
            : "Crear cuenta"}
      </button>

      <p className="text-xs leading-relaxed text-muted">
        No necesitas cuenta para pedir. Iniciar sesión solo guarda tu historial
        y vincula nuevos pedidos a tu perfil.
      </p>
    </form>
  );
}