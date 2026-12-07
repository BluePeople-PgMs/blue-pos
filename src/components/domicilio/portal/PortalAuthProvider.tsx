"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import {
  guardarPerfilClientePortal,
  leerPerfilClientePortal,
  type PerfilClientePortal,
} from "@/lib/portal-perfil";
import { getSupabasePortal } from "@/lib/supabase-portal";

type EstadoPortalAuth = "cargando" | "invitado" | "sesion";

type PortalAuthContexto = {
  estado: EstadoPortalAuth;
  user: User | null;
  session: Session | null;
  perfil: PerfilClientePortal;
  accessToken: string | null;
  recargar: () => Promise<void>;
  cerrarSesion: () => Promise<void>;
  actualizarPerfil: (datos: PerfilClientePortal) => Promise<string | null>;
};

const Contexto = createContext<PortalAuthContexto | null>(null);

export function PortalAuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoPortalAuth>("cargando");
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<PerfilClientePortal>({
    nombre: "",
    telefono: "",
  });

  const recargar = useCallback(async () => {
    const supabase = getSupabasePortal();
    if (!supabase) {
      setEstado("invitado");
      setUser(null);
      setSession(null);
      return;
    }

    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) {
      setEstado("invitado");
      setUser(null);
      setSession(null);
      setPerfil({ nombre: "", telefono: "" });
      return;
    }

    setUser(data.session.user);
    setSession(data.session);
    setEstado("sesion");
    const p = await leerPerfilClientePortal(supabase, data.session.user.id);
    setPerfil(p);
  }, []);

  useEffect(() => {
    const supabase = getSupabasePortal();
    if (!supabase) {
      setEstado("invitado");
      return;
    }

    void recargar();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void recargar();
    });
    return () => sub.subscription.unsubscribe();
  }, [recargar]);

  const cerrarSesion = useCallback(async () => {
    const supabase = getSupabasePortal();
    if (supabase) await supabase.auth.signOut();
    await recargar();
  }, [recargar]);

  const actualizarPerfil = useCallback(
    async (datos: PerfilClientePortal) => {
      const supabase = getSupabasePortal();
      if (!supabase || !user) return "Sin sesión.";
      const { error } = await guardarPerfilClientePortal(
        supabase,
        user.id,
        datos,
      );
      if (error) return error.message;
      setPerfil(datos);
      return null;
    },
    [user],
  );

  const valor = useMemo<PortalAuthContexto>(
    () => ({
      estado,
      user,
      session,
      perfil,
      accessToken: session?.access_token ?? null,
      recargar,
      cerrarSesion,
      actualizarPerfil,
    }),
    [estado, user, session, perfil, recargar, cerrarSesion, actualizarPerfil],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function usePortalAuth() {
  const ctx = useContext(Contexto);
  if (!ctx) {
    throw new Error("usePortalAuth debe usarse dentro de PortalAuthProvider");
  }
  return ctx;
}