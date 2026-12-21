/**
 * Códigos de las piezas en catálogos externos (cliente o proveedor).
 * Sin dependencias de servidor: lo usan la API y las pantallas.
 */

export const ESTADOS_CODIGO = ["CONFIRMADO", "REVISAR", "DUDOSO"] as const;
export type EstadoCodigo = (typeof ESTADOS_CODIGO)[number];

export const TIPOS_CATALOGO = ["CLIENTE", "PROVEEDOR"] as const;
export type TipoCatalogo = (typeof TIPOS_CATALOGO)[number];

export const ETIQUETA_ESTADO: Record<EstadoCodigo, string> = {
  CONFIRMADO: "Confirmado",
  REVISAR: "Revisar",
  DUDOSO: "Dudoso",
};

export const ETIQUETA_TIPO: Record<TipoCatalogo, string> = {
  CLIENTE: "Cliente",
  PROVEEDOR: "Proveedor",
};

// Clases de la etiqueta de cada estado
export const CLASE_ESTADO: Record<EstadoCodigo, string> = {
  CONFIRMADO: "bg-brand-50 text-brand-800 border-brand-200",
  REVISAR: "bg-gray-100 text-graphite-700 border-gray-200",
  DUDOSO: "bg-amber-50 text-amber-800 border-amber-300",
};

/** Texto que se muestra cuando una pieza no tiene código en el catálogo. */
export const SIN_CODIGO = "sin código";

/** Estados que piden revisar el código antes de usarlo en una orden. */
export const requiereAviso = (estado: EstadoCodigo | null | undefined) => estado === "REVISAR" || estado === "DUDOSO";

export const esEstadoCodigo = (v: unknown): v is EstadoCodigo =>
  typeof v === "string" && (ESTADOS_CODIGO as readonly string[]).includes(v);

export const esTipoCatalogo = (v: unknown): v is TipoCatalogo =>
  typeof v === "string" && (TIPOS_CATALOGO as readonly string[]).includes(v);

/** Para comparar nombres: sin tildes, sin mayúsculas y con espacios simples. */
export function normalizar(texto: unknown): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Nombre por defecto del catálogo de cliente de las órdenes. */
export const CATALOGO_CLIENTE_PREDETERMINADO = "Argos (Martin)";
