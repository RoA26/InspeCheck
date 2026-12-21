"use client";

import { useCallback, useMemo, useState } from "react";
import { useDespieceInspeccion } from "@/app/components/despiece/useDespieceInspeccion";
import {
  estadosPiezas,
  piezasFallaParaGuardar,
  seleccionDeFallas,
  type FallaPieza,
  type FallasPorItem,
  type PiezaDespiece,
} from "@/lib/despiece";
import { clasificarRespuesta, type Clasificacion } from "@/lib/respuestas";
import type { FallaResumen } from "@/app/components/despiece/ResumenEquipo";

type ItemBase = { id: number; nombre: string; tipo: string; critico: boolean };
type RespuestaBase = { estado: string; observacion: string };
type FallaServidor = { itemId: number; piezaId: number; observacion: string | null; foto: string | null };

// Sin ítem actual: ya se respondió todo
const FIN = -1;

/**
 * Lógica de la inspección guiada sobre el despiece, común al escritorio y al
 * móvil: ítem actual, estado de cada pieza, piezas que fallaron y resumen.
 */
export function useInspeccionGuiada({
  equipo,
  checklist,
  respuestas,
  fallasGuardadas,
  onIrA,
}: {
  equipo: { id: number; modeloId?: number } | undefined;
  checklist: ItemBase[];
  respuestas: Record<number, RespuestaBase | undefined>;
  // Piezas en falla que ya tenía la inspección guardada del equipo
  fallasGuardadas?: { equipoId: number; lista: FallaServidor[] } | null;
  // Llevar la vista al ítem (salto desde el plano o avance automático)
  onIrA?: (itemId: number) => void;
}) {
  const { despiece, itemPiezas, piezas, reglas } = useDespieceInspeccion(equipo?.modeloId, equipo?.id);

  const [estadoEquipo, setEstadoEquipo] = useState<{
    equipoId: number | null;
    itemActual: number | null;
    fallas: FallasPorItem;
    faltan: number[];
  }>({ equipoId: null, itemActual: null, fallas: {}, faltan: [] });
  // Las piezas en falla guardadas se cargan una vez por respuesta del servidor
  const [origenFallas, setOrigenFallas] = useState<object | null>(null);
  if (fallasGuardadas && fallasGuardadas !== origenFallas && fallasGuardadas.equipoId === equipo?.id) {
    setOrigenFallas(fallasGuardadas);
    const f: FallasPorItem = {};
    for (const x of fallasGuardadas.lista) {
      (f[x.itemId] ??= {})[x.piezaId] = { observacion: x.observacion ?? "", foto: x.foto };
    }
    setEstadoEquipo({ equipoId: equipo.id, itemActual: null, fallas: f, faltan: [] });
  }
  // Al cambiar de equipo se empieza de cero
  const propio = estadoEquipo.equipoId === (equipo?.id ?? null);
  const itemElegido = propio ? estadoEquipo.itemActual : null;
  const fallas = useMemo(() => (propio ? estadoEquipo.fallas : {}), [propio, estadoEquipo.fallas]);
  const faltan = propio ? estadoEquipo.faltan : [];

  const actualizar = useCallback(
    (cambio: Partial<Omit<typeof estadoEquipo, "equipoId">>) =>
      setEstadoEquipo((e) => {
        const base = e.equipoId === (equipo?.id ?? null) ? e : { equipoId: equipo?.id ?? null, itemActual: null, fallas: {}, faltan: [] };
        return { ...base, ...cambio, equipoId: equipo?.id ?? null };
      }),
    [equipo?.id]
  );

  const piezasMap = useMemo(() => new Map(piezas.map((p) => [p.id, p])), [piezas]);
  const piezasDeItem = useCallback(
    (itemId: number): PiezaDespiece[] =>
      (itemPiezas[itemId] ?? []).map((id) => piezasMap.get(id)).filter((p): p is PiezaDespiece => Boolean(p)),
    [itemPiezas, piezasMap]
  );

  const clasificacion = useMemo(() => {
    const c: Record<number, Clasificacion | null> = {};
    for (const item of checklist) c[item.id] = clasificarRespuesta(item, respuestas[item.id], reglas[item.id]);
    return c;
  }, [checklist, respuestas, reglas]);

  // Solo los ítems de este checklist cuentan para el plano
  const itemPiezasChecklist = useMemo(() => {
    const r: Record<number, number[]> = {};
    for (const item of checklist) if (itemPiezas[item.id]?.length) r[item.id] = itemPiezas[item.id];
    return r;
  }, [checklist, itemPiezas]);

  const estados = useMemo(
    () => estadosPiezas(itemPiezasChecklist, clasificacion, seleccionDeFallas(fallas)),
    [itemPiezasChecklist, clasificacion, fallas]
  );

  const primerSinResponder = (excepto?: number, desde?: number) => {
    const orden = checklist.map((i) => i.id);
    const inicio = desde != null ? Math.max(0, orden.indexOf(desde) + 1) : 0;
    const rotado = [...orden.slice(inicio), ...orden.slice(0, inicio)];
    return rotado.find((id) => id !== excepto && !clasificacion[id]) ?? null;
  };

  const itemActual = itemElegido === FIN ? null : itemElegido ?? primerSinResponder();
  const resaltadas = itemActual != null ? itemPiezasChecklist[itemActual] ?? [] : [];
  const enPlano = despiece ? new Set(despiece.planos.flatMap((p) => p.marcadores.map((m) => m.piezaId))) : new Set<number>();
  const enfoque = resaltadas.filter((id) => enPlano.has(id));

  const irA = (itemId: number | null, desplazar: boolean) => {
    actualizar({ itemActual: itemId ?? FIN });
    if (desplazar && itemId != null) onIrA?.(itemId);
  };

  /** Tras responder un ítem: si falló y revisa varias piezas se queda; si no, pasa al siguiente sin responder. */
  const alResponder = (itemId: number, estadoNuevo: string) => {
    const item = checklist.find((i) => i.id === itemId);
    if (!item) return;
    const c = clasificarRespuesta(item, { estado: estadoNuevo, observacion: respuestas[itemId]?.observacion ?? "" }, reglas[itemId]);
    if (faltan.includes(itemId) && c !== "falla") actualizar({ faltan: faltan.filter((i) => i !== itemId) });
    if (!c || (c === "falla" && (itemPiezas[itemId]?.length ?? 0) > 1)) {
      irA(itemId, false);
      return;
    }
    const siguiente = primerSinResponder(itemId, itemId);
    window.setTimeout(() => irA(siguiente, true), 180);
  };

  /** Toque en un globo: marca la pieza si el ítem actual falló; si no, salta a su ítem. */
  const alTocarMarcador = (piezaId: number) => {
    if (itemActual != null && clasificacion[itemActual] === "falla" && (itemPiezas[itemActual] ?? []).includes(piezaId) && (itemPiezas[itemActual]?.length ?? 0) > 1) {
      const actuales = { ...(fallas[itemActual] ?? {}) };
      if (actuales[piezaId]) delete actuales[piezaId];
      else actuales[piezaId] = { observacion: "", foto: null };
      cambiarFallas(itemActual, actuales);
      return;
    }
    const items = checklist.filter((i) => (itemPiezas[i.id] ?? []).includes(piezaId));
    if (items.length === 0) return;
    const destino = items.find((i) => !clasificacion[i.id]) ?? items[0];
    irA(destino.id, true);
  };

  const cambiarFallas = (itemId: number, marcadas: Record<number, FallaPieza>) => {
    actualizar({
      fallas: { ...fallas, [itemId]: marcadas },
      faltan: Object.keys(marcadas).length > 0 ? faltan.filter((i) => i !== itemId) : faltan,
    });
  };

  // Sin efectos, para el autoguardado: lo que se guardaría y si falta marcar alguna pieza
  const paraGuardar = useMemo(
    () => piezasFallaParaGuardar(checklist.map((i) => i.id), clasificacion, itemPiezasChecklist, fallas),
    [checklist, clasificacion, itemPiezasChecklist, fallas]
  );

  /** Piezas en falla para el guardado; si falta marcar alguna, lleva al ítem y devuelve null. */
  const prepararGuardado = () => {
    const { lista, faltan: sinMarcar } = piezasFallaParaGuardar(
      checklist.map((i) => i.id),
      clasificacion,
      itemPiezasChecklist,
      fallas
    );
    if (sinMarcar.length > 0) {
      actualizar({ faltan: sinMarcar, itemActual: sinMarcar[0] });
      onIrA?.(sinMarcar[0]);
      return null;
    }
    return lista;
  };

  const resumenFallas = (lista: { itemId: number; piezaId: number; observacion: string | null; foto: string | null }[]): FallaResumen[] =>
    lista.map((f) => ({
      piezaId: f.piezaId,
      itemNombre: checklist.find((i) => i.id === f.itemId)?.nombre ?? "",
      observacion: f.observacion,
      foto: f.foto,
    }));

  return {
    despiece,
    piezasDeItem,
    clasificacion,
    estados,
    itemActual,
    resaltadas,
    enfoque: enfoque.length > 0 ? enfoque : null,
    fallas,
    faltan,
    elegirItem: (itemId: number) => irA(itemId, false),
    alResponder,
    alTocarMarcador,
    cambiarFallas,
    prepararGuardado,
    resumenFallas,
    fallasParaGuardar: paraGuardar.lista,
    piezasPorMarcar: paraGuardar.faltan.length,
  };
}
