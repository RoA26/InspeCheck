/** Tipos y textos de las órdenes de compra, sin dependencias de servidor. */
import type { EstadoCodigo } from "@/lib/codigos";

export const ESTADOS_ORDEN = ["BORRADOR", "EMITIDA", "ANULADA"] as const;
export type EstadoOrden = (typeof ESTADOS_ORDEN)[number];

export const ETIQUETA_ESTADO_ORDEN: Record<EstadoOrden, string> = {
  BORRADOR: "Borrador",
  EMITIDA: "Emitida",
  ANULADA: "Anulada",
};

export const CLASE_ESTADO_ORDEN: Record<EstadoOrden, string> = {
  BORRADOR: "bg-gray-100 text-graphite-700 border-gray-200",
  EMITIDA: "bg-brand-50 text-brand-800 border-brand-200",
  ANULADA: "bg-red-50 text-red-700 border-red-200",
};

export const esEstadoOrden = (v: unknown): v is EstadoOrden =>
  typeof v === "string" && (ESTADOS_ORDEN as readonly string[]).includes(v);

/** Datos de la pieza que muestra una línea (en vivo o congelados). */
export type DatosPiezaLinea = {
  piezaId: number;
  nombrePieza: string;
  modeloNombre: string;
  itemNumero: number | null;
  skuPoliway: string | null;
  codigoCliente: string | null;
  estadoCodigo: EstadoCodigo | null;
  piezaActiva: boolean;
};

export type LineaOrden = DatosPiezaLinea & {
  id: number;
  item: number;
  cantidad: number;
  observacion: string | null;
};

type Persona = { id: number; user: string } | null;

export type OrdenCompraJson = {
  id: number;
  numero: string;
  fecha: string;
  estado: EstadoOrden;
  congelada: boolean;
  catalogoCliente: { id: number; nombre: string; tipo: string; activo: boolean };
  ubicacion: { id: number; nombre: string } | null;
  jornada: { id: number; fecha: string; estado: string; ubicacion: string } | null;
  creadaPor: { id: number; user: string };
  emitidaPor: Persona;
  emitidaAt: string | null;
  anuladaPor: Persona;
  anuladaAt: string | null;
  motivoAnulacion: string | null;
  observacion: string | null;
  createdAt: string;
  updatedAt: string;
  lineas: LineaOrden[];
  totalUnidades: number;
};

/** Pieza encontrada en la búsqueda para agregar a una orden. */
export type PiezaBuscada = DatosPiezaLinea;

/** Línea sugerida desde las piezas en falla de una jornada. */
export type LineaSugerida = DatosPiezaLinea & { cantidad: number; equipos: string[] };

export type JornadaConFallas = {
  id: number;
  fecha: string;
  estado: string;
  ubicacion: { id: number; nombre: string };
  usuario: string;
  piezas: number;
  ordenes: number;
};

/** dd/mm/aaaa de una fecha de calendario (medianoche UTC). */
export function fechaCorta(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

/** dd/mm/aaaa hh:mm en hora de Bogotá, para marcas de tiempo. */
export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** Columnas de las líneas en el Excel y en la impresión (mismo formato). */
export function encabezadosLineas(catalogo: string): string[] {
  return ["Ítem", "Pieza", "Modelo", "N.º despiece", `Código ${catalogo}`, "Aviso", "SKU Poliway", "Cantidad", "Observación"];
}
