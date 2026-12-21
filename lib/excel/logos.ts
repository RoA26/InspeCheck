import type ExcelJS from "exceljs";
import { encajar, logosParaDocumentos, repartirLogos } from "@/lib/logos";
import { TEXTO_GENERADO, fechaGeneracion, iconoAppPng } from "@/lib/documentos/marca";

/**
 * Logos y pie en los Excel (jornada y órdenes de compra), con el mismo
 * criterio que las fichas PDF: una fila arriba con los logos (el último a la
 * derecha y los demás a la izquierda) y, al final de cada hoja, el logo de la
 * app con «Generado con InspeCheck». El pie de impresión lleva «Página X de Y
 * · fecha» (también en el PDF que sale de LibreOffice).
 */

export const ALTO_FILA_LOGOS_PT = 40;
const ALTO_LOGO_PX = 44;
const ANCHO_LOGO_PX = 150;
const SEPARACION_PX = 12;
const MARGEN_PX = 6;
const EMU_POR_PX = 9525;

export type ImagenesExcel = {
  logos: { id: number; ancho: number; alto: number }[];
  icono: number;
  generado: string;
};

/** Agrega al libro las imágenes de los logos y del logo de la app. */
export async function imagenesExcel(libro: ExcelJS.Workbook): Promise<ImagenesExcel> {
  const logos = (await logosParaDocumentos()).map((l) => ({
    id: libro.addImage({ buffer: l.png as unknown as ExcelJS.Buffer, extension: "png" }),
    ancho: l.ancho,
    alto: l.alto,
  }));
  const icono = libro.addImage({ buffer: (await iconoAppPng()) as unknown as ExcelJS.Buffer, extension: "png" });
  return { logos, icono, generado: fechaGeneracion() };
}

// Ancho en píxeles de una columna (Calibri 11: unos 7 px por carácter)
const anchoColumnaPx = (ws: ExcelJS.Worksheet, col: number) => Math.round((ws.getColumn(col).width ?? 8.78) * 7);

/** Ancla en una posición en píxeles desde el borde izquierdo de la columna 1. */
function ancla(ws: ExcelJS.Worksheet, xPx: number, fila: number, yPx: number) {
  let col = 1;
  let x = xPx;
  while (x >= anchoColumnaPx(ws, col) && col < 500) {
    x -= anchoColumnaPx(ws, col);
    col++;
  }
  return {
    nativeCol: col - 1,
    nativeColOff: Math.round(x * EMU_POR_PX),
    nativeRow: fila - 1,
    nativeRowOff: Math.round(yPx * EMU_POR_PX),
  };
}

/**
 * Pone los logos en la fila indicada (1 = primera), a lo ancho de las
 * `columnas` primeras columnas. Sin logos no hace nada y devuelve false.
 */
export function filaLogos(ws: ExcelJS.Worksheet, img: ImagenesExcel, fila: number, columnas: number): boolean {
  if (img.logos.length === 0) return false;
  ws.getRow(fila).height = ALTO_FILA_LOGOS_PT;
  const altoFilaPx = (ALTO_FILA_LOGOS_PT * 96) / 72;
  let total = 0;
  for (let c = 1; c <= columnas; c++) total += anchoColumnaPx(ws, c);

  const maxAncho = Math.min(ANCHO_LOGO_PX, (total - MARGEN_PX * 2 - SEPARACION_PX * (img.logos.length - 1)) / img.logos.length);
  const medida = (l: ImagenesExcel["logos"][number]) => {
    const m = encajar(l.ancho, l.alto, maxAncho, ALTO_LOGO_PX);
    return { ancho: Math.round(m.ancho), alto: Math.round(m.alto) };
  };
  const poner = (l: ImagenesExcel["logos"][number], x: number) => {
    const m = medida(l);
    ws.addImage(l.id, {
      tl: ancla(ws, x, fila, (altoFilaPx - m.alto) / 2) as unknown as ExcelJS.Anchor,
      ext: { width: m.ancho, height: m.alto },
      editAs: "oneCell",
    });
    return m.ancho;
  };

  const { izquierda, derecha } = repartirLogos(img.logos);
  let x = MARGEN_PX;
  for (const l of izquierda) x += poner(l, x) + SEPARACION_PX;
  let xd = total - MARGEN_PX;
  for (const l of [...derecha].reverse()) {
    xd -= medida(l).ancho;
    poner(l, xd);
    xd -= SEPARACION_PX;
  }
  return true;
}

/**
 * Pie de la hoja: en la fila indicada, el logo de la app y «Generado con
 * InspeCheck · fecha»; en el pie de impresión, «Página X de Y · fecha».
 */
export function pieDocumento(ws: ExcelJS.Worksheet, img: ImagenesExcel, fila: number, columnaTexto = 2) {
  const r = ws.getRow(fila);
  r.height = 16;
  ws.addImage(img.icono, {
    tl: ancla(ws, 4, fila, 2) as unknown as ExcelJS.Anchor,
    ext: { width: 16, height: 16 },
    editAs: "oneCell",
  });
  const c = r.getCell(columnaTexto);
  c.value = `${TEXTO_GENERADO} · ${img.generado}`;
  c.font = { name: "Arial", size: 8, color: { argb: "FF6B7280" } };
  c.alignment = { vertical: "middle", horizontal: "left", indent: columnaTexto === 1 ? 3 : 0 };
  piePagina(ws, img);
}

/** Solo el pie de impresión: «Página X de Y · fecha». */
export function piePagina(ws: ExcelJS.Worksheet, img: ImagenesExcel) {
  ws.headerFooter = {
    ...ws.headerFooter,
    oddFooter: `&R&8Página &P de &N · ${img.generado}`,
    evenFooter: undefined,
  };
}
