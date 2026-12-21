import sharp from "sharp";
import { BRAND, ICONO_APP_SVG } from "@/lib/brand";

/**
 * Pie común de los documentos: «Página X de Y · fecha» y «Generado con
 * InspeCheck» con el logo de la app (el mismo dibujo de app/icon.svg).
 */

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
