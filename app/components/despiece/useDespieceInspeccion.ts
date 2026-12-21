"use client";

import { useEffect, useState } from "react";
import type { DespieceModelo } from "@/lib/despiece";
import type { ReglaAlerta } from "@/lib/respuestas";

// Un despiece por modelo y por sesión de la página: al pasar de equipo no se vuelve a pedir
const cache = new Map<number, Promise<DespieceModelo | null>>();

function cargarDespiece(modeloId: number): Promise<DespieceModelo | null> {
  let p = cache.get(modeloId);
  if (!p) {
    p = fetch(`/api/modelos/${modeloId}/despiece?activas=1`)
      .then((r) => (r.ok ? (r.json() as Promise<DespieceModelo>) : null))
      .catch(() => null);
    cache.set(modeloId, p);
    // Si falló, que el próximo equipo lo intente de nuevo
    p.then((d) => d === null && cache.delete(modeloId));
  }
  return p;
}

type Estado = {
  clave: string;
  despiece: DespieceModelo | null;
  reglas: Record<number, ReglaAlerta>;
};

/**
 * Despiece del modelo del equipo (planos, piezas y vínculos con el checklist)
 * y reglas de alerta del equipo, para pintar las piezas igual que el dashboard.
 * Sin modelo, sin planos o con error, devuelve despiece null y la inspección
 * sigue como siempre.
 */
export function useDespieceInspeccion(modeloId: number | null | undefined, equipoId: number | null | undefined) {
  const clave = `${modeloId ?? ""}:${equipoId ?? ""}`;
  const [estado, setEstado] = useState<Estado>({ clave: "", despiece: null, reglas: {} });

  useEffect(() => {
    if (!modeloId || !equipoId) return;
    let vigente = true;
    Promise.all([
      cargarDespiece(modeloId),
      fetch(`/api/alertas-config?equipoId=${equipoId}`)
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ]).then(([despiece, alertas]) => {
      if (!vigente) return;
      const reglas: Record<number, ReglaAlerta> = {};
      for (const a of (Array.isArray(alertas) ? alertas : []) as { itemId: number; valorFalla: string; activo?: boolean }[]) {
        if (a.activo !== false) reglas[a.itemId] = { valorFalla: a.valorFalla };
      }
      setEstado({ clave: `${modeloId}:${equipoId}`, despiece, reglas });
    });
    return () => {
      vigente = false;
    };
  }, [modeloId, equipoId]);

  const listo = estado.clave === clave;
  const despiece = listo ? estado.despiece : null;
  return {
    cargando: Boolean(modeloId && equipoId) && !listo,
    // Solo cuenta si hay al menos un plano
    despiece: despiece && despiece.planos.length > 0 ? despiece : null,
    // Vínculos ítem→pieza aunque el modelo no tenga plano (para marcar la pieza que falló)
    itemPiezas: despiece?.itemPiezas ?? {},
    piezas: despiece?.piezas ?? [],
    reglas: listo ? estado.reglas : {},
  };
}
