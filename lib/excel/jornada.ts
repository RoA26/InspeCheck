import path from "path";
import fs from "fs";
import ExcelJS from "exceljs";
import prisma from "@/lib/prisma";
import { BRAND, tituloChecklistDiario } from "@/lib/brand";
import { esFalla, VALOR_NA } from "@/lib/respuestas";
import { agregarHojaPiezasFalla } from "@/lib/excel/piezasFalla";
import { COLOR, anchos, bordeFino, fechaCorta, filaEncabezados, filaTitulo, relleno } from "@/lib/excel/estilos";

/**
 * Libro Excel de una jornada: el checklist diario sobre la plantilla
 * templates/formato_inspeccion.xlsx (17 equipos por hoja), la hoja «Sin columna»
 * si hay respuestas de ítems sin columna en el formato, y la hoja de piezas en
 * falla. Lo usan la descarga en Excel y la conversión a PDF.
 */

/** Error con el estado HTTP y el mensaje que debe ver el usuario. */
export class ErrorExcel extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const EQUIPOS_POR_HOJA = 17;
const FILA_PRIMER_EQUIPO = 7;

const VERDE = "DCFCE7";
const ROJO = "FEE2E2";
const GRIS = "F4F4F5";

// Respuestas que se pintan en verde cuando no son falla
const VALIDAS = new Set(["ok", "bueno", "✓", "si", "no"]);

/** Valor que se escribe en la celda de la respuesta. */
function textoRespuesta(estado: string): string {
  const val = estado.toUpperCase();
  if (val === "CHULO") return "✓";
  if (val === "MALO") return "MAL";
  return val;
}

async function cargarJornada(jornadaId: number) {
  const jornada = await prisma.jornadasInspeccion.findUnique({
    where: { id: jornadaId },
    include: {
      usuario: { select: { user: true } },
      ubicacion: { select: { nombre: true } },
    },
  });
  if (!jornada) throw new ErrorExcel(404, "Jornada no encontrada");

  const inspecciones = await prisma.inspecciones.findMany({
    // Los borradores del autoguardado no salen en el informe
    where: { jornadaId, completa: true },
    include: {
      equipo: { include: { modelo: true, tipoEquipo: { select: { nombre: true } } } },
      respuestas: { include: { item: { include: { columnMapping: true } } } },
      piezasFalla: {
        include: { pieza: { select: { nombre: true, codigoParte: true, itemNumero: true } } },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { equipo: { orden: "asc" } },
  });
  if (inspecciones.length === 0) {
    throw new ErrorExcel(400, "No hay inspecciones completas en esta jornada para exportar");
  }

  const reglas = await prisma.alertasConfig.findMany({
    where: { equipoId: { in: inspecciones.map((i) => i.equipoId) } },
  });
  return { jornada, inspecciones, reglas };
}

type InspeccionJornada = Awaited<ReturnType<typeof cargarJornada>>["inspecciones"][number];
type RespuestaJornada = InspeccionJornada["respuestas"][number];
type ReglaAlerta = Awaited<ReturnType<typeof cargarJornada>>["reglas"][number];

/** Escribe la respuesta en la celda con el color de falla, válida o N/A. */
function pintarRespuesta(celda: ExcelJS.Cell, resp: RespuestaJornada, regla: ReglaAlerta | undefined) {
  const texto = textoRespuesta(resp.estado);
  celda.value = texto;
  const est = texto.toLowerCase().trim();

  if (esFalla(resp.estado, resp.item.critico, regla)) {
    celda.fill = relleno(ROJO);
  } else if (VALIDAS.has(est)) {
    celda.fill = relleno(VERDE);
  } else if (est === VALOR_NA || est === "no_aplica" || est === "n/a") {
    celda.fill = relleno(GRIS);
  } else {
    celda.fill = undefined as unknown as ExcelJS.Fill;
  }
}

/** Ítems respondidos en la jornada que no tienen columna en el formato, por orden. */
function itemsSinColumna(inspecciones: InspeccionJornada[]) {
  const items = new Map<number, RespuestaJornada["item"]>();
  for (const insp of inspecciones) {
    for (const resp of insp.respuestas) {
      if (!resp.item.columnMapping?.column) items.set(resp.itemId, resp.item);
    }
  }
  return [...items.values()].sort((a, b) => a.orden - b.orden || a.id - b.id);
}

/**
 * Hoja de aviso con las respuestas que no caben en el formato porque su ítem no
 * tiene columna asignada: así no se pierden en silencio.
 */
function agregarHojaSinColumna(
  workbook: ExcelJS.Workbook,
  inspecciones: InspeccionJornada[],
  items: RespuestaJornada["item"][],
  titulo: string,
  regla: (equipoId: number, itemId: number) => ReglaAlerta | undefined,
) {
  const ws = workbook.addWorksheet("Sin columna");
  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  const columnas = 2 + items.length;

  filaTitulo(ws, titulo, columnas, 13);
  const nota = ws.addRow([
    `${items.length === 1 ? "Este ítem no tiene" : "Estos ítems no tienen"} columna asignada en Configuración › Checklist, ` +
      "así que sus respuestas no aparecen en la hoja del checklist. Asigna la columna al editar cada ítem.",
  ]);
  ws.mergeCells(nota.number, 1, nota.number, columnas);
  nota.height = 32;
  const celdaNota = nota.getCell(1);
  celdaNota.font = { bold: true, size: 10, color: { argb: COLOR.aviso } };
  celdaNota.fill = relleno(COLOR.avisoClaro);
  celdaNota.alignment = { vertical: "middle", wrapText: true, indent: 1 };

  filaEncabezados(ws, ["Equipo", "Modelo", ...items.map((it) => it.nombre)]);
  for (const insp of inspecciones) {
    const fila = ws.addRow([insp.equipo.codigo, insp.equipo.modelo.nombre]);
    items.forEach((it, k) => {
      const resp = insp.respuestas.find((r) => r.itemId === it.id);
      if (resp) pintarRespuesta(fila.getCell(3 + k), resp, regla(insp.equipoId, it.id));
    });
    for (let c = 1; c <= columnas; c++) {
      const celda = fila.getCell(c);
      celda.border = bordeFino;
      celda.alignment = { horizontal: c <= 2 ? "left" : "center", vertical: "middle" };
    }
  }
  anchos(ws, [14, 16, ...items.map(() => 18)]);
}

export async function generarExcelJornada(jornadaId: number) {
  if (!Number.isInteger(jornadaId)) throw new ErrorExcel(400, "El ID de la jornada no es válido");
  const { jornada, inspecciones, reglas } = await cargarJornada(jornadaId);

  const plantilla = path.join(process.cwd(), "templates", "formato_inspeccion.xlsx");
  if (!fs.existsSync(plantilla)) {
    throw new ErrorExcel(500, "Plantilla formato_inspeccion.xlsx no encontrada en el servidor");
  }
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(plantilla);

  const base = workbook.getWorksheet("Checklist Diario") || workbook.worksheets[0];
  if (!base) throw new ErrorExcel(500, "Error al leer la hoja 'Checklist Diario' de la plantilla");

  // Título con los tipos de equipo inspeccionados (la hoja base se copia a cada página)
  base.getCell("A1").value = tituloChecklistDiario(inspecciones.map((i) => i.equipo.tipoEquipo.nombre));

  const fecha = fechaCorta(jornada.fecha);
  const regla = (equipoId: number, itemId: number) =>
    reglas.find((r) => r.equipoId === equipoId && r.itemId === itemId);
  const paginas = Math.ceil(inspecciones.length / EQUIPOS_POR_HOJA);

  for (let p = 0; p < paginas; p++) {
    const hoja = workbook.addWorksheet(`Parte ${p + 1}`);
    copiarHoja(base, hoja);

    // C3 = Planta, K3 = Zona, R3 = Fecha, W3 = Turno, AC3 = Inspector
    hoja.getCell("C3").value = "Planta";
    hoja.getCell("K3").value = BRAND.nombre;
    hoja.getCell("R3").value = fecha;
    hoja.getCell("W3").value = "DIARIO";
    hoja.getCell("AC3").value = jornada.usuario.user.toUpperCase();
    hoja.getCell("A6").value = `UBICACION: ${jornada.ubicacion.nombre.toUpperCase()}`;

    const delaPagina = inspecciones.slice(p * EQUIPOS_POR_HOJA, (p + 1) * EQUIPOS_POR_HOJA);

    for (let i = 0; i < EQUIPOS_POR_HOJA; i++) {
      const fila = hoja.getRow(FILA_PRIMER_EQUIPO + i);

      // Limpiar la fila copiada: A (código), O (modelo), V (observación) y las respuestas C–U
      fila.getCell("A").value = "";
      fila.getCell("O").value = "";
      fila.getCell("V").value = "";
      for (let col = 3; col <= 21; col++) {
        if (col === 15) continue;
        const celda = fila.getCell(col);
        celda.value = "";
        celda.fill = undefined as unknown as ExcelJS.Fill;
      }

      const insp = delaPagina[i];
      if (!insp) continue;
      fila.getCell("A").value = insp.equipo.codigo;
      fila.getCell("O").value = insp.equipo.modelo.nombre;
      fila.getCell("V").value = insp.observacion || "";

      for (const resp of insp.respuestas) {
        const columna = resp.item.columnMapping?.column;
        if (!columna) continue;
        pintarRespuesta(fila.getCell(columna), resp, regla(insp.equipoId, resp.itemId));
      }
    }
  }

  workbook.removeWorksheet("Checklist Diario");

  const sinColumna = itemsSinColumna(inspecciones);
  if (sinColumna.length > 0) {
    agregarHojaSinColumna(
      workbook,
      inspecciones,
      sinColumna,
      `RESPUESTAS SIN COLUMNA EN EL FORMATO · JORNADA #${jornada.id} · ${fecha}`,
      regla,
    );
  }

  // Hoja con las piezas en falla sobre el plano de cada modelo (si las hay)
  await agregarHojaPiezasFalla(
    workbook,
    inspecciones,
    `PIEZAS EN FALLA · JORNADA #${jornada.id} · ${jornada.ubicacion.nombre.toUpperCase()} · ${fecha}`,
  );

  const ubicacion = jornada.ubicacion.nombre.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 10);
  const baseFilename = `Inspeccion_${jornada.id}_${ubicacion}_${fecha.replace(/\//g, "-")}`;
  return { workbook, baseFilename };
}

/** Copia filas (alto, valores, estilos), celdas combinadas y columnas de la hoja base. */
function copiarHoja(base: ExcelJS.Worksheet, hoja: ExcelJS.Worksheet) {
  hoja.views = base.views;
  hoja.properties = base.properties;
  hoja.pageSetup = base.pageSetup;

  base.eachRow({ includeEmpty: true }, (fila, n) => {
    const nueva = hoja.getRow(n);
    if (fila.height !== undefined) nueva.height = fila.height;
    fila.eachCell({ includeEmpty: true }, (celda, col) => {
      const destino = nueva.getCell(col);
      destino.value = celda.value;
      if (celda.style) destino.style = JSON.parse(JSON.stringify(celda.style));
    });
  });

  for (const rango of base.model.merges ?? []) hoja.mergeCells(rango);

  base.columns.forEach((col, i) => {
    if (!col) return;
    const destino = hoja.getColumn(i + 1);
    if (col.width !== undefined) destino.width = col.width;
    if (col.style) destino.style = JSON.parse(JSON.stringify(col.style));
  });
}
