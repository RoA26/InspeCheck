"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import {
  alVolverConexion,
  cambiosSinGuardar,
  enviarAlSalir,
  obtenerInstantanea,
  obtenerInstantaneaServidor,
  sincronizar,
  suscribir,
} from "@/lib/borradores";

/**
 * Estado del autoguardado y los avisos del navegador: reintenta al volver la
 * señal, envía lo pendiente al ocultar la página y advierte antes de cerrar
 * la pestaña si queda algo sin confirmar.
 */
export function useAutoguardado() {
  const estado = useSyncExternalStore(suscribir, obtenerInstantanea, obtenerInstantaneaServidor);

  useEffect(() => {
    // Lo que quedó en el dispositivo de una visita anterior
    void sincronizar();
    const alOcultar = () => {
      if (document.visibilityState === "hidden") enviarAlSalir();
    };
    const antesDeCerrar = (e: BeforeUnloadEvent) => {
      if (!cambiosSinGuardar()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("online", alVolverConexion);
    document.addEventListener("visibilitychange", alOcultar);
    window.addEventListener("pagehide", enviarAlSalir);
    window.addEventListener("beforeunload", antesDeCerrar);
    return () => {
      window.removeEventListener("online", alVolverConexion);
      document.removeEventListener("visibilitychange", alOcultar);
      window.removeEventListener("pagehide", enviarAlSalir);
      window.removeEventListener("beforeunload", antesDeCerrar);
    };
  }, []);

  return estado;
}

/**
 * Llama a `alCambiar` cuando el formulario del equipo cambia por acción del
 * técnico. `clave` debe ser null hasta que el equipo terminó de cargar: la
 * primera firma de cada clave es la base y no se guarda.
 */
export function useCambiosEquipo(clave: string | null, firma: string, alCambiar: () => void) {
  const base = useRef<{ clave: string; firma: string } | null>(null);
  const alCambiarRef = useRef(alCambiar);
  useEffect(() => {
    alCambiarRef.current = alCambiar;
  });

  useEffect(() => {
    if (!clave) return;
    if (base.current?.clave !== clave) {
      base.current = { clave, firma };
      return;
    }
    if (base.current.firma === firma) return;
    base.current.firma = firma;
    alCambiarRef.current();
  }, [clave, firma]);
}
