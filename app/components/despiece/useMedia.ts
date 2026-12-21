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
