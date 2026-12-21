import type ExcelJS from "exceljs";
import { BRAND } from "@/lib/brand";

/**
 * Estilos y utilidades comunes de los Excel generados (jornada, hoja de vida,
 * órdenes de compra). Los colores siguen la marca: grafito y verde.
 */

export const COLOR = {
  grafito: "FF111417",
  grafitoMedio: "FF353B42",
  marca: "FF5C8C27",
  marcaClaro: "FFF3F9EA",
  marcaSuave: "FFE4F2CF",
  gris: "FFF4F5F6",
  borde: "FFD5D9DD",
  falla: "FFB91C1C",
  aviso: "FFB45309",
  avisoClaro: "FFFEF3C7",
  blanco: "FFFFFFFF",
} as const;

export const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const relleno = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });

export const bordeFino: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLOR.borde } },
  left: { style: "thin", color: { argb: COLOR.borde } },
  bottom: { style: "thin", color: { argb: COLOR.borde } },
  right: { style: "thin", color: { argb: COLOR.borde } },
};

/** dd/mm/aaaa de una fecha de calendario guardada a medianoche UTC. */
export function fechaCorta(fecha: string | Date | null | undefined): string {
  if (!fecha) return "";
  const d = new Date(fecha);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

/** Nombre de archivo sin caracteres problemáticos. */
export const nombreArchivo = (s: string) => s.replace(/[^\w.-]+/g, "_");

/** Fila de título: celdas combinadas, fondo grafito, texto blanco con la marca. */
export function filaTitulo(ws: ExcelJS.Worksheet, texto: string, columnas: number, tamano = 15) {
  const fila = ws.addRow([texto]);
  ws.mergeCells(fila.number, 1, fila.number, columnas);
  fila.height = tamano >= 15 ? 30 : 24;
  const c = fila.getCell(1);
  c.font = { bold: true, size: tamano, color: { argb: COLOR.blanco } };
  c.fill = relleno(COLOR.grafito);
  c.alignment = { vertical: "middle", indent: 1 };
  return fila;
}

/** Texto del título con la marca delante: «InspeCheck — …». */
export const conMarca = (texto: string) => `${BRAND.nombre} — ${texto}`;

/** Fila de encabezados de tabla: fondo grafito medio, texto blanco, bordes. */
export function filaEncabezados(ws: ExcelJS.Worksheet, textos: string[], alineacion: "center" | "left" = "center") {
  const fila = ws.addRow(textos);
  fila.eachCell((c) => {
    c.font = { bold: true, size: 9, color: { argb: COLOR.blanco } };
    c.fill = relleno(COLOR.grafitoMedio);
    c.alignment = { horizontal: alineacion, vertical: "middle", wrapText: true };
    c.border = bordeFino;
  });
  return fila;
}

/** Fila de sección: texto verde sobre verde claro, combinada a lo ancho. */
export function filaSeccion(ws: ExcelJS.Worksheet, texto: string, columnas: number) {
  const fila = ws.addRow([texto]);
  ws.mergeCells(fila.number, 1, fila.number, columnas);
  const c = fila.getCell(1);
  c.font = { bold: true, size: 10, color: { argb: COLOR.marca } };
  c.fill = relleno(COLOR.marcaClaro);
  c.border = bordeFino;
  return fila;
}

export const anchos = (ws: ExcelJS.Worksheet, valores: number[]) => {
  ws.columns = valores.map((width) => ({ width }));
};

/** Respuesta HTTP de descarga de un libro. */
export async function respuestaExcel(workbook: ExcelJS.Workbook, archivo: string): Promise<Response> {
  const buffer = await workbook.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": MIME_XLSX,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(archivo)}`,
    },
  });
}
