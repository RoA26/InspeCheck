import prisma from "@/lib/prisma";
import ExcelJS from "exceljs";
import path from "path";
import fs from "fs";
import { BRAND, tituloChecklistDiario } from "@/lib/brand";
import { agregarHojaPiezasFalla } from "@/lib/excelPiezasFalla";

export async function generarExcelJornada(jornadaId: number) {
  const jornada = await prisma.jornadasInspeccion.findUnique({
    where: { id: jornadaId },
    include: {
      usuario: { select: { user: true } },
      ubicacion: { select: { nombre: true } },
    },
  });

  if (!jornada) {
    throw new Error("JORNADA_NO_ENCONTRADA");
  }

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
    throw new Error("SIN_INSPECCIONES");
  }

  const templatePath = path.join(
    process.cwd(),
    "templates",
    "formato_inspeccion.xlsx",
  );
  if (!fs.existsSync(templatePath)) {
    throw new Error("PLANTILLA_NO_ENCONTRADA");
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);

  const baseSheet =
    workbook.getWorksheet("Checklist Diario") || workbook.worksheets[0];
  if (!baseSheet) {
    throw new Error("HOJA_BASE_NO_ENCONTRADA");
  }

  // Título con los tipos de equipo inspeccionados (la hoja base se copia a cada página)
  baseSheet.getCell("A1").value = tituloChecklistDiario(
    inspecciones.map((i) => i.equipo.tipoEquipo.nombre),
  );

  const ITEMS_PER_PAGE = 17;
  const totalPages = Math.ceil(inspecciones.length / ITEMS_PER_PAGE);

  const fechaJornada = new Date(jornada.fecha);
  const day = String(fechaJornada.getUTCDate()).padStart(2, "0");
  const month = String(fechaJornada.getUTCMonth() + 1).padStart(2, "0");
  const year = fechaJornada.getUTCFullYear();
  const fechaFormateada = `${day}/${month}/${year}`;

  for (let p = 0; p < totalPages; p++) {
    const sheetName = `Parte ${p + 1}`;
    const sheet = workbook.addWorksheet(sheetName);

    sheet.views = baseSheet.views;
    sheet.properties = baseSheet.properties;
    sheet.pageSetup = baseSheet.pageSetup;

    baseSheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      const newRow = sheet.getRow(rowNumber);
      if (row.height !== undefined) newRow.height = row.height;

      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const newCell = newRow.getCell(colNumber);
        newCell.value = cell.value;
        if (cell.style) {
          newCell.style = JSON.parse(JSON.stringify(cell.style));
        }
      });
    });

    if (baseSheet.model.merges) {
      baseSheet.model.merges.forEach((merge) => {
        sheet.mergeCells(merge);
      });
    }

    baseSheet.columns.forEach((col, idx) => {
      if (col) {
        const targetCol = sheet.getColumn(idx + 1);
        if (col.width !== undefined) targetCol.width = col.width;
        if (col.style) targetCol.style = JSON.parse(JSON.stringify(col.style));
      }
    });

    sheet.getCell("C3").value = "Planta";
    sheet.getCell("K3").value = BRAND.nombre;
    sheet.getCell("R3").value = fechaFormateada;
    sheet.getCell("W3").value = "DIARIO";
    sheet.getCell("AC3").value = jornada.usuario.user.toUpperCase();
    sheet.getCell("A6").value =
      `UBICACION: ${jornada.ubicacion.nombre.toUpperCase()}`;

    const pageInspecciones = inspecciones.slice(
      p * ITEMS_PER_PAGE,
      (p + 1) * ITEMS_PER_PAGE,
    );

    for (let i = 0; i < ITEMS_PER_PAGE; i++) {
      const rowIndex = 7 + i;
      const row = sheet.getRow(rowIndex);

      row.getCell("A").value = "";
      row.getCell("O").value = "";
      row.getCell("V").value = "";
      for (let colIdx = 3; colIdx <= 21; colIdx++) {
        if (colIdx === 15) continue;
        const cell = row.getCell(colIdx);
        cell.value = "";
        cell.fill = undefined as any;
      }

      if (i >= pageInspecciones.length) continue;

      const insp = pageInspecciones[i];
      row.getCell("A").value = insp.equipo.codigo;
      row.getCell("O").value = insp.equipo.modelo.nombre;
      row.getCell("V").value = insp.observacion || "";

      insp.respuestas.forEach((resp) => {
        const colLetter = resp.item.columnMapping?.column;
        if (colLetter) {
          const cell = row.getCell(colLetter);
          let val = resp.estado.toUpperCase();

          if (val === "CHULO") val = "✓";
          else if (val === "MALO") val = "MAL";

          cell.value = val;
          const est = val.toLowerCase().trim();

          if (est === "si" || est === "bueno" || est === "ok" || est === "✓") {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "DCFCE7" },
            };
          } else if (
            est === "no" ||
            est === "mal" ||
            est === "x" ||
            est === "defectuoso" ||
            est === "✗"
          ) {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FEE2E2" },
            };
          } else if (est === "no_aplica" || est === "na" || est === "n/a") {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "F4F4F5" },
            };
          } else {
            cell.fill = undefined as any;
          }
        }
      });
    }
  }

  workbook.removeWorksheet("Checklist Diario");

  // Hoja con las piezas en falla sobre el plano de cada modelo (si las hay)
  await agregarHojaPiezasFalla(
    workbook,
    inspecciones,
    `PIEZAS EN FALLA · JORNADA #${jornada.id} · ${jornada.ubicacion.nombre.toUpperCase()} · ${fechaFormateada}`,
  );

  const cleanUbicacion = jornada.ubicacion.nombre
    .replace(/[^a-zA-Z0-9]/g, "_")
    .slice(0, 10);
  const cleanFecha = fechaFormateada.replace(/\//g, "-");
  const baseFilename = `Inspeccion_${jornada.id}_${cleanUbicacion}_${cleanFecha}`;

  return { workbook, baseFilename };
}