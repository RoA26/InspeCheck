import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

/**
 * Archivos subidos (planos de despiece, fotos de fallas). Viven en disco, en
 * UPLOADS_DIR (por defecto ./uploads; en Docker, el volumen /app/uploads), y la
 * base solo guarda su ruta relativa.
 */
export const RAIZ_UPLOADS = path.resolve(
  process.env.UPLOADS_DIR || path.join(process.cwd(), "uploads")
);

export const MAX_BYTES_PLANO = 10 * 1024 * 1024;
export const MAX_BYTES_FOTO = 8 * 1024 * 1024;

// Ruta relativa válida de una foto de falla
export const RUTA_FOTO = /^fotos\/\d{4}-\d{2}\/[0-9a-f-]{36}\.(jpg|png)$/;
// Ruta relativa válida de un plano (subido o heredado de la migración)
export const RUTA_PLANO = /^(despieces\/\d+|legado)\/[A-Za-z0-9._-]+\.(png|jpg|svg)$/;

export type TipoImagen = { mime: string; ext: string };

// Resuelve una ruta relativa sin dejarla salir de la carpeta de uploads
function rutaAbsoluta(relativa: string): string {
  const abs = path.resolve(RAIZ_UPLOADS, relativa);
  if (!abs.startsWith(RAIZ_UPLOADS + path.sep)) {
    throw new Error("Ruta de archivo no válida");
  }
  return abs;
}

export async function guardarArchivo(carpeta: string, ext: string, datos: Buffer): Promise<string> {
  const relativa = path.posix.join(carpeta, `${crypto.randomUUID()}.${ext}`);
  const abs = rutaAbsoluta(relativa);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, datos);
  return relativa;
}

// Escribe en una ruta relativa dada (restaurar un respaldo); no sobrescribe si el contenido es el mismo
export async function escribirArchivo(relativa: string, datos: Buffer): Promise<void> {
  const abs = rutaAbsoluta(relativa);
  const actual = await fs.readFile(abs).catch(() => null);
  if (actual && actual.equals(datos)) return;
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, datos);
}

export async function leerArchivo(relativa: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(rutaAbsoluta(relativa));
  } catch {
    return null;
  }
}

export async function borrarArchivo(relativa: string | null | undefined): Promise<void> {
  if (!relativa) return;
  try {
    await fs.unlink(rutaAbsoluta(relativa));
  } catch {
    // Ya no estaba: no hay nada que borrar
  }
}

// Tipo real del archivo por su contenido (no por la extensión ni por lo que diga el navegador)
export function detectarImagen(buf: Buffer, permitirSvg = true): TipoImagen | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: "image/png", ext: "png" };
  }
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (permitirSvg) {
    const inicio = buf.subarray(0, 2048).toString("utf8").replace(/^﻿/, "").trimStart();
    if ((inicio.startsWith("<?xml") || inicio.startsWith("<svg") || inicio.startsWith("<!--")) && /<svg[\s>]/i.test(buf.toString("utf8"))) {
      return { mime: "image/svg+xml", ext: "svg" };
    }
  }
  return null;
}

function dimensionesSvg(texto: string): { ancho: number; alto: number } | null {
  const etiqueta = texto.match(/<svg\b[^>]*>/i)?.[0];
  if (!etiqueta) return null;
  const atributo = (nombre: string) =>
    etiqueta.match(new RegExp(`\\s${nombre}\\s*=\\s*["']\\s*([\\d.]+)(px)?\\s*["']`, "i"))?.[1];
  const ancho = Number(atributo("width"));
  const alto = Number(atributo("height"));
  if (ancho > 0 && alto > 0) return { ancho: Math.round(ancho), alto: Math.round(alto) };
  const viewBox = etiqueta.match(/viewBox\s*=\s*["']([^"']+)["']/i)?.[1];
  if (viewBox) {
    const [, , w, h] = viewBox.trim().split(/[\s,]+/).map(Number);
    if (w > 0 && h > 0) return { ancho: Math.round(w), alto: Math.round(h) };
  }
  return null;
}

// Ancho y alto en píxeles leyendo la cabecera de la imagen
export function dimensionesImagen(buf: Buffer, mime: string): { ancho: number; alto: number } | null {
  if (mime === "image/png" && buf.length >= 24) {
    return { ancho: buf.readUInt32BE(16), alto: buf.readUInt32BE(20) };
  }
  if (mime === "image/jpeg") {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marcador = buf[i + 1];
      const largo = buf.readUInt16BE(i + 2);
      // SOF0..SOF15, salvo DHT (C4), JPG (C8) y DAC (CC)
      if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
        return { alto: buf.readUInt16BE(i + 5), ancho: buf.readUInt16BE(i + 7) };
      }
      i += 2 + largo;
    }
    return null;
  }
  if (mime === "image/svg+xml") return dimensionesSvg(buf.toString("utf8"));
  return null;
}

// Cabeceras para servir un archivo subido; un SVG nunca ejecuta scripts
export function cabecerasArchivo(mime: string, inmutable: boolean): HeadersInit {
  return {
    "Content-Type": mime,
    "Cache-Control": inmutable ? "private, max-age=31536000, immutable" : "private, no-cache",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  };
}

export function mimeDeRuta(relativa: string): string {
  const ext = path.extname(relativa).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".svg") return "image/svg+xml";
  return "image/jpeg";
}
