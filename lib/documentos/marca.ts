import sharp from "sharp";
import { BRAND } from "@/lib/brand";

/**
 * Pie común de los documentos: «Página X de Y · fecha» y «Generado con
 * InspeCheck» con el logo de la app (el mismo dibujo de app/icon.svg).
 */

export const ICONO_APP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#111417"/>' +
  '<g transform="translate(9 9) scale(0.72)"><circle cx="27" cy="27" r="19" fill="none" stroke="#8bc34a" stroke-width="7"/>' +
  '<path d="M41 41 57 57" stroke="#8bc34a" stroke-width="9" stroke-linecap="round"/>' +
  '<path d="M18 27.5l6.5 6.5L37 21" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>';

export const TEXTO_GENERADO = `Generado con ${BRAND.nombre}`;

let iconoPng: Promise<Buffer> | null = null;

/** Logo de la app en PNG (para Excel), generado una vez. */
export function iconoAppPng(): Promise<Buffer> {
  iconoPng ??= sharp(Buffer.from(ICONO_APP_SVG), { density: 288 }).resize(96, 96).png().toBuffer();
  return iconoPng;
}

/** dd/mm/aaaa hh:mm en la hora de Colombia: cuándo se generó el documento. */
export function fechaGeneracion(fecha = new Date()): string {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(fecha)
    .replace(",", "");
}
