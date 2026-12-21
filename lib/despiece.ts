import type { Clasificacion } from "@/lib/respuestas";

/** Tipos y cálculos del despiece que comparten el servidor y el navegador. */

export type MarcadorPlano = { id?: number; piezaId: number; x: number; y: number };

export type PlanoDespiece = {
  id: number;
  nombre: string;
  orden: number;
  ancho: number;
  alto: number;
  url: string;
  marcadores: MarcadorPlano[];
};

export type CodigoDePieza = {
  catalogoId: number;
  catalogo: string;
  codigo: string;
  estado: "CONFIRMADO" | "REVISAR" | "DUDOSO";
  nota: string | null;
};

export type PiezaDespiece = {
  id: number;
  nombre: string;
  codigoParte: string;
  itemNumero: number | null;
  activo: boolean;
  // Códigos en catálogos externos (p. ej. Martin para Argos)
  codigos?: CodigoDePieza[];
};

export type DespieceModelo = {
  modelo: { id: number; nombre: string; tipoEquipo: { id: number; nombre: string } };
  planos: PlanoDespiece[];
  piezas: PiezaDespiece[];
  // ítem del checklist -> piezas de este modelo que revisa
  itemPiezas: Record<number, number[]>;
};

// porDefinir: el ítem falló y revisa varias piezas, pero aún no se marcó cuál
export type EstadoPieza = "pendiente" | "ok" | "falla" | "na" | "porDefinir";

const PRIORIDAD: Record<EstadoPieza, number> = {
  pendiente: 0,
  na: 1,
  ok: 2,
  porDefinir: 3,
  falla: 4,
};

/**
 * Estado de cada pieza según las respuestas. Si un ítem falla y revisa una sola
 * pieza, esa pieza falla; si revisa varias, fallan las marcadas por el técnico
 * (las demás quedan OK) y, mientras no marque ninguna, quedan por definir.
 * Cuando una pieza la revisan varios ítems, gana el peor estado.
 */
export function estadosPiezas(
  itemPiezas: Record<number, number[]>,
  clasificacion: Record<number, Clasificacion | null>,
  seleccion: Record<number, number[]>
): Map<number, EstadoPieza> {
  const estados = new Map<number, EstadoPieza>();
  const poner = (piezaId: number, estado: EstadoPieza) => {
    const actual = estados.get(piezaId) ?? "pendiente";
    if (PRIORIDAD[estado] >= PRIORIDAD[actual]) estados.set(piezaId, estado);
  };
  for (const [itemIdTexto, piezas] of Object.entries(itemPiezas)) {
    const itemId = Number(itemIdTexto);
    const c = clasificacion[itemId];
    for (const piezaId of piezas) {
      if (!c) poner(piezaId, "pendiente");
      else if (c !== "falla") poner(piezaId, c);
      else if (piezas.length === 1) poner(piezaId, "falla");
      else {
        const marcadas = seleccion[itemId] ?? [];
        if (marcadas.length === 0) poner(piezaId, "porDefinir");
        else poner(piezaId, marcadas.includes(piezaId) ? "falla" : "ok");
      }
    }
  }
  return estados;
}

// Recuadro (en %) que encierra los globos de unas piezas en un plano
export function recuadroPiezas(plano: PlanoDespiece, piezaIds: number[]) {
  const puntos = plano.marcadores.filter((m) => piezaIds.includes(m.piezaId));
  if (puntos.length === 0) return null;
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

// Plano que más globos tiene de esas piezas (para cambiar de vista solo)
export function mejorPlanoPara(planos: PlanoDespiece[], piezaIds: number[]): number {
  let mejor = -1;
  let max = 0;
  planos.forEach((p, i) => {
    const n = p.marcadores.filter((m) => piezaIds.includes(m.piezaId)).length;
    if (n > max) {
      max = n;
      mejor = i;
    }
  });
  return mejor;
}

export function etiquetaPieza(p: Pick<PiezaDespiece, "itemNumero" | "nombre">): string {
  return p.itemNumero != null ? `${p.itemNumero}. ${p.nombre}` : p.nombre;
}

// ---------- Piezas en falla durante la inspección ----------

export type FallaPieza = { observacion: string; foto: string | null };
// ítem -> pieza -> detalle
export type FallasPorItem = Record<number, Record<number, FallaPieza>>;

export function seleccionDeFallas(fallas: FallasPorItem): Record<number, number[]> {
  const sel: Record<number, number[]> = {};
  for (const [itemId, piezas] of Object.entries(fallas)) sel[Number(itemId)] = Object.keys(piezas).map(Number);
  return sel;
}

export type PiezaFallaGuardar = { itemId: number; piezaId: number; observacion: string | null; foto: string | null };

/**
 * Lista de piezas en falla para guardar. Un ítem en falla con una sola pieza la
 * registra sola; con varias exige que se marque al menos una (devuelve el ítem
 * pendiente en `faltan`).
 */
export function piezasFallaParaGuardar(
  itemIds: number[],
  clasificacion: Record<number, Clasificacion | null>,
  itemPiezas: Record<number, number[]>,
  fallas: FallasPorItem
): { lista: PiezaFallaGuardar[]; faltan: number[] } {
  const lista: PiezaFallaGuardar[] = [];
  const faltan: number[] = [];
  for (const itemId of itemIds) {
    if (clasificacion[itemId] !== "falla") continue;
    const piezas = itemPiezas[itemId] ?? [];
    if (piezas.length === 0) continue;
    const marcadas = Object.entries(fallas[itemId] ?? {}).filter(([p]) => piezas.includes(Number(p)));
    if (marcadas.length === 0 && piezas.length === 1) {
      lista.push({ itemId, piezaId: piezas[0], observacion: null, foto: null });
      continue;
    }
    if (marcadas.length === 0) {
      faltan.push(itemId);
      continue;
    }
    for (const [p, d] of marcadas) {
      lista.push({ itemId, piezaId: Number(p), observacion: d.observacion.trim() || null, foto: d.foto });
    }
  }
  return { lista, faltan };
}
