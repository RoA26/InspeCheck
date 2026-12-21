import type ExcelJS from "exceljs";
import sharp from "sharp";
import prisma from "@/lib/prisma";
import { leerArchivo } from "@/lib/almacenamiento";
import { filaLogos, pieDocumento, type ImagenesExcel } from "@/lib/excel/logos";

// Tamaño máximo del plano dentro de la hoja (px)
const PLANO_MAX_ANCHO = 560;
const PLANO_MAX_ALTO = 460;
const FOTO_LADO = 96;
// Alto por defecto de una fila de Excel, en px (15 pt)
const PX_FILA = 20;

const ROJO = "DC2626";
const BORDE = { style: "thin" as const, color: { argb: "E5E7EB" } };

type Falla = {
  itemId: number;
  piezaId: number;
  observacion: string | null;
  foto: string | null;
  pieza: { nombre: string; codigoParte: string | null; itemNumero: number | null };
};

type Inspeccion = {
  equipo: { codigo: string; serie: string | null; modeloId: number | null; modelo: { nombre: string } | null };
  respuestas: { itemId: number; item: { nombre: string } }[];
  piezasFalla: Falla[];
};

const escaparXml = (t: string) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Plano con las piezas en falla dibujadas encima (círculo rojo con su número).
 * Las demás piezas no se marcan, para que la falla se lea de un vistazo.
 */
async function planoConFallas(
  archivo: string,
  marcadores: { piezaId: number; x: number; y: number }[],
  etiquetas: Map<number, string>,
): Promise<{ buffer: Buffer; ancho: number; alto: number } | null> {
  const original = await leerArchivo(archivo);
  if (!original) return null;
  try {
    const base = sharp(original, { density: 144 }).flatten({ background: "#ffffff" }).resize({
      width: PLANO_MAX_ANCHO * 2,
      height: PLANO_MAX_ALTO * 2,
      fit: "inside",
      withoutEnlargement: true,
    });
    const { data, info } = await base.png().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;

    const r = Math.max(11, Math.round(Math.min(w, h) * 0.022));
    const circulos = marcadores
      .filter((m) => etiquetas.has(m.piezaId))
      .map((m) => {
        const cx = (m.x / 100) * w;
        const cy = (m.y / 100) * h;
        const txt = escaparXml(etiquetas.get(m.piezaId) ?? "");
        return `<circle cx="${cx}" cy="${cy}" r="${r + 3}" fill="#ffffff"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="#${ROJO}"/>
<text x="${cx}" y="${cy}" dy="0.35em" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-weight="bold" font-size="${Math.round(r * 1.05)}" fill="#ffffff">${txt}</text>`;
      })
      .join("\n");
    const capa = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${circulos}</svg>`);

    const buffer = await sharp(data)
      .composite([{ input: capa, top: 0, left: 0 }])
      .png({ palette: true, quality: 90, compressionLevel: 9 })
      .toBuffer();
    const escala = Math.min(1, PLANO_MAX_ANCHO / w, PLANO_MAX_ALTO / h);
    return { buffer, ancho: Math.round(w * escala), alto: Math.round(h * escala) };
  } catch {
    return null;
  }
}

async function miniatura(foto: string): Promise<Buffer | null> {
  const original = await leerArchivo(foto);
  if (!original) return null;
  try {
    return await sharp(original)
      .rotate()
      .resize({ width: FOTO_LADO * 2, height: FOTO_LADO * 2, fit: "cover" })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch {
    return null;
  }
}

/**
 * Hoja "Piezas en falla": por cada equipo con piezas en falla, la tabla
 * (número, pieza, SKU, ítem, observación, foto) y el plano con esas piezas en
 * rojo. Si ninguna inspección tiene piezas en falla no se agrega la hoja.
 */
export async function agregarHojaPiezasFalla(
  workbook: ExcelJS.Workbook,
  inspecciones: Inspeccion[],
  titulo: string,
  img: ImagenesExcel,
): Promise<void> {
  const conFallas = inspecciones.filter((i) => i.piezasFalla.length > 0);
  if (conFallas.length === 0) return;

  // Planos de los modelos involucrados, con sus globos
  const modeloIds = [...new Set(conFallas.map((i) => i.equipo.modeloId).filter((id): id is number => id != null))];
  const planos = await prisma.despiece.findMany({
    where: { modeloId: { in: modeloIds } },
    include: { marcadores: { select: { piezaId: true, x: true, y: true } } },
    orderBy: [{ orden: "asc" }, { id: "asc" }],
  });

  const hoja = workbook.addWorksheet("Piezas en falla", {
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });
  hoja.columns = [
    { width: 6 },
    { width: 36 },
    { width: 24 },
    { width: 30 },
    { width: 34 },
    { width: 15 },
  ];

  let fila = 1;
  if (filaLogos(hoja, img, fila, 6)) fila++;
  hoja.mergeCells(fila, 1, fila, 6);
  const celdaTitulo = hoja.getCell(fila, 1);
  celdaTitulo.value = titulo;
  celdaTitulo.font = { bold: true, size: 14 };
  hoja.getRow(fila).height = 24;
  fila += 2;

  for (const insp of conFallas) {
    const nombreItem = new Map(insp.respuestas.map((r) => [r.itemId, r.item.nombre]));

    // Cabecera del equipo
    hoja.mergeCells(fila, 1, fila, 6);
    const cab = hoja.getCell(fila, 1);
    const nPiezas = new Set(insp.piezasFalla.map((f) => f.piezaId)).size;
    cab.value = [
      insp.equipo.codigo,
      insp.equipo.modelo?.nombre,
      insp.equipo.serie ? `Serie ${insp.equipo.serie}` : null,
      `${nPiezas} ${nPiezas === 1 ? "pieza con falla" : "piezas con falla"}`,
    ]
      .filter(Boolean)
      .join("  ·  ");
    cab.font = { bold: true, size: 12, color: { argb: "991B1B" } };
    cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FEE2E2" } };
    hoja.getRow(fila).height = 22;
    fila++;

    const encabezados = ["N°", "Pieza", "SKU", "Ítem del checklist", "Observación", "Foto"];
    const filaEnc = hoja.getRow(fila);
    encabezados.forEach((t, i) => {
      const c = filaEnc.getCell(i + 1);
      c.value = t;
      c.font = { bold: true, size: 10, color: { argb: "374151" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "F3F4F6" } };
      c.border = { bottom: BORDE };
    });
    fila++;

    for (const f of insp.piezasFalla) {
      const r = hoja.getRow(fila);
      const valores = [
        f.pieza.itemNumero ?? "",
        f.pieza.nombre,
        f.pieza.codigoParte ?? "",
        nombreItem.get(f.itemId) ?? "",
        f.observacion ?? "",
      ];
      valores.forEach((v, i) => {
        const c = r.getCell(i + 1);
        c.value = v;
        c.alignment = { vertical: "middle", wrapText: true, horizontal: i === 0 ? "center" : "left" };
        c.border = { bottom: BORDE };
      });
      r.getCell(1).font = { bold: true, color: { argb: ROJO } };
      r.getCell(6).border = { bottom: BORDE };

      const mini = f.foto ? await miniatura(f.foto) : null;
      if (mini) {
        r.height = (FOTO_LADO + 8) * 0.75;
        const id = workbook.addImage({ buffer: mini as unknown as ExcelJS.Buffer, extension: "jpeg" });
        hoja.addImage(id, {
          tl: { col: 5.08, row: fila - 1 + 0.06 },
          ext: { width: FOTO_LADO, height: FOTO_LADO },
          editAs: "oneCell",
        });
      } else {
        r.height = 30;
      }
      fila++;
    }

    // Planos del modelo donde aparece alguna pieza en falla
    const etiquetas = new Map(insp.piezasFalla.map((f) => [f.piezaId, String(f.pieza.itemNumero ?? "•")]));
    const delModelo = planos.filter(
      (p) => p.modeloId === insp.equipo.modeloId && p.marcadores.some((m) => etiquetas.has(m.piezaId)),
    );
    for (const plano of delModelo) {
      const img = await planoConFallas(plano.archivo, plano.marcadores, etiquetas);
      if (!img) continue;
      fila++;
      if (delModelo.length > 1) {
        hoja.getCell(fila, 1).value = plano.nombre;
        hoja.getCell(fila, 1).font = { italic: true, size: 10, color: { argb: "6B7280" } };
        fila++;
      }
      const id = workbook.addImage({ buffer: img.buffer as unknown as ExcelJS.Buffer, extension: "png" });
      hoja.addImage(id, {
        tl: { col: 0.1, row: fila - 1 },
        ext: { width: img.ancho, height: img.alto },
        editAs: "oneCell",
      });
      fila += Math.ceil(img.alto / PX_FILA) + 1;
    }

    fila += 2;
  }
  pieDocumento(hoja, img, fila);
}
