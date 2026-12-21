"use client";

import { useSyncExternalStore } from "react";

/** true si la consulta de medios se cumple (false durante el render del servidor). */
export function useMedia(consulta: string): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const mq = window.matchMedia(consulta);
      mq.addEventListener("change", avisar);
      return () => mq.removeEventListener("change", avisar);
    },
    () => window.matchMedia(consulta).matches,
    () => false
  );
}

export function desplazarSuave(el: Element | null | undefined) {
  if (!el) return;
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "center" });
}

/** Lleva el elemento justo debajo de una cabecera fija (plano arriba en tablet y móvil). */
export function desplazarBajo(el: Element | null | undefined, cabecera: Element | null | undefined) {
  if (!el) return;
  if (!cabecera) return desplazarSuave(el);
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Sirve con la ventana o con un contenedor con scroll propio
  (el as HTMLElement).style.scrollMarginTop = `${Math.round(cabecera.getBoundingClientRect().bottom) + 12}px`;
  el.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" });
}
