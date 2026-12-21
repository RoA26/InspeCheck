import sharp from "sharp";
import prisma from "@/lib/prisma";
import { borrarArchivo, detectarImagen, escribirArchivo, guardarArchivo, leerArchivo } from "@/lib/almacenamiento";

/**
 * Logos de los documentos (empresa, proveedor, cliente…). Hasta 3, en PNG o
 * SVG de hasta 2 MB. El original queda en uploads/logos y, al subirlo, se
 * guarda además una copia PNG: es la que usan los Excel y los PDF (un SVG se
 * rasteriza una sola vez, no en cada documento).
 */

export const MAX_LOGOS = 3;
export const MAX_BYTES_LOGO = 2 * 1024 * 1024;
export const CARPETA_LOGOS = "logos";
// Ruta relativa válida de un logo (original o copia PNG)
export const RUTA_LOGO = /^logos\/[0-9a-f-]{36}(-doc)?\.(png|svg)$/;

// Tamaño máximo de la copia PNG (de sobra para un encabezado impreso)
const PNG_MAX_ANCHO = 1200;
const PNG_MAX_ALTO = 400;

export class ErrorLogo extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type LogoJson = {
  id: number;
  nombre: string;
  orden: number;
  mime: string;
  ancho: number;
  alto: number;
  url: string;
};

type FilaLogo = { id: number; nombre: string; orden: number; mime: string; ancho: number; alto: number; updatedAt: Date };

export function logoAJson(l: FilaLogo): LogoJson {
  const v = l.updatedAt.getTime();
  return {
    id: l.id,
    nombre: l.nombre,
    orden: l.orden,
    mime: l.mime,
    ancho: l.ancho,
    alto: l.alto,
    url: `/api/logos/${l.id}/imagen?v=${v}`,
  };
}

export async function listarLogos() {
  return prisma.logo.findMany({ orderBy: [{ orden: "asc" }, { id: "asc" }] });
}

/**
 * Valida la imagen subida y guarda el original y su copia PNG en disco.
 * Devuelve las rutas y medidas para la fila de la base.
 */
export async function guardarImagenLogo(archivo: File) {
  if (archivo.size === 0) throw new ErrorLogo(400, "Elige la imagen del logo");
  if (archivo.size > MAX_BYTES_LOGO) throw new ErrorLogo(413, "El logo no puede pasar de 2 MB");
  const datos = Buffer.from(await archivo.arrayBuffer());
  const tipo = detectarImagen(datos);
  if (!tipo || tipo.mime === "image/jpeg") throw new ErrorLogo(415, "El logo debe ser PNG o SVG");

  let png: { data: Buffer; info: sharp.OutputInfo };
  try {
    let entrada = sharp(datos, { limitInputPixels: 40_000_000 });
    if (tipo.mime === "image/svg+xml") {
      // Rasterizar el SVG con la densidad justa para que salga nítido sin pasarse
      const meta = await entrada.metadata();
      const lado = Math.max(meta.width ?? 0, meta.height ?? 0);
      if (!lado) throw new Error("sin medidas");
      const densidad = Math.min(1200, Math.max(72, Math.round((72 * PNG_MAX_ANCHO) / lado)));
      entrada = sharp(datos, { density: densidad });
    }
    png = await entrada
      .resize({ width: PNG_MAX_ANCHO, height: PNG_MAX_ALTO, fit: "inside", withoutEnlargement: true })
      .png({ compressionLevel: 9 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new ErrorLogo(
      400,
      tipo.mime === "image/svg+xml"
        ? "No se pudo leer el SVG (revisa que tenga width/height o viewBox)"
        : "No se pudo leer la imagen",
    );
  }

  const archivoOriginal = await guardarArchivo(CARPETA_LOGOS, tipo.ext, datos);
  const archivoPng = archivoOriginal.replace(/\.(png|svg)$/, "-doc.png");
  await escribirArchivo(archivoPng, png.data);
  return { archivo: archivoOriginal, archivoPng, mime: tipo.mime, ancho: png.info.width, alto: png.info.height };
}

export async function borrarArchivosLogo(l: { archivo: string; archivoPng: string }) {
  await borrarArchivo(l.archivo);
  await borrarArchivo(l.archivoPng);
}

/** Vuelve a numerar el orden 0, 1, 2… respetando el actual. */
export async function renumerarLogos() {
  const logos = await listarLogos();
  await prisma.$transaction(
    logos.map((l, i) => prisma.logo.update({ where: { id: l.id }, data: { orden: i } })),
  );
}

// ---------------------------------------------------------------------------
// Logos dentro de los documentos

export type LogoDocumento = { nombre: string; png: Buffer; ancho: number; alto: number };

/** Copias PNG de los logos, en orden. Un archivo que falte en disco se omite. */
export async function logosParaDocumentos(): Promise<LogoDocumento[]> {
  const logos = await listarLogos();
  const salida: LogoDocumento[] = [];
  for (const l of logos) {
    const png = await leerArchivo(l.archivoPng);
    if (png) salida.push({ nombre: l.nombre, png, ancho: l.ancho, alto: l.alto });
  }
  return salida;
}

/**
 * Reparto en el encabezado: el último logo va a la derecha y los demás a la
 * izquierda, en orden (con uno solo, a la izquierda). Así la empresa abre el
 * encabezado y el cliente lo cierra.
 */
export function repartirLogos<T>(logos: T[]): { izquierda: T[]; derecha: T[] } {
  if (logos.length <= 1) return { izquierda: logos, derecha: [] };
  return { izquierda: logos.slice(0, -1), derecha: logos.slice(-1) };
}

/** Medidas de un logo dentro de una caja, sin deformarlo ni agrandarlo de más. */
export function encajar(ancho: number, alto: number, maxAncho: number, maxAlto: number) {
  const escala = Math.min(maxAncho / ancho, maxAlto / alto);
  return { ancho: ancho * escala, alto: alto * escala };
}
