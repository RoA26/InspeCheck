import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import ExcelJS from "exceljs";
import path from "path";
import fs from "fs";
import { BRAND, tituloChecklistDiario } from "@/lib/brand";
import { agregarHojaPiezasFalla } from "@/lib/excelPiezasFalla";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } },
) {
  try {
    // Resolver los parámetros de la ruta de forma compatible (por si Next.js 16/React 19 trata params de forma asíncrona)
    const resolvedParams = await params;
    const jornadaId = Number(resolvedParams.id);

    if (isNaN(jornadaId)) {
      return NextResponse.json(
        { message: "El ID de la jornada no es válido" },
        { status: 400 },
      );
    }

    // 1. Obtener la jornada de inspección con sus metadatos
    const jornada = await prisma.jornadasInspeccion.findUnique({
      where: { id: jornadaId },
      include: {
        usuario: { select: { user: true } },
        ubicacion: { select: { nombre: true } },
      },
    });

    if (!jornada) {
      return NextResponse.json(
        { message: "Jornada no encontrada" },
        { status: 404 },
      );
    }

    // 2. Obtener todas las inspecciones de esta jornada con sus respuestas e items
    const inspecciones = await prisma.inspecciones.findMany({
      // Los borradores del autoguardado no salen en el informe
      where: { jornadaId, completa: true },
      include: {
        equipo: {
          include: {
            modelo: true,
            tipoEquipo: { select: { nombre: true } },
          },
        },
        respuestas: {
          include: {
            item: {
              include: {
                columnMapping: true,
              },
            },
          },
        },
        piezasFalla: {
          include: { pieza: { select: { nombre: true, codigoParte: true, itemNumero: true } } },
          orderBy: { id: "asc" },
        },
      },
      orderBy: {
        equipo: {
          orden: "asc",
        },
      },
    });

    const configAlertas = await prisma.alertasConfig.findMany();

    if (inspecciones.length === 0) {
      return NextResponse.json(
        {
          message:
            "No hay inspecciones completas en esta jornada para exportar",
        },
        { status: 400 },
      );
    }

    // 3. Cargar el template fixed de Excel
    const templatePath = path.join(
      process.cwd(),
      "templates",
      "formato_inspeccion.xlsx",
    );
    if (!fs.existsSync(templatePath)) {
      return NextResponse.json(
        {
          message:
            "Plantilla formato_inspeccion.xlsx no encontrada en el servidor",
        },
        { status: 500 },
      );
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);

    // Obtener la primera hoja de la plantilla como base
    const baseSheet =
      workbook.getWorksheet("Checklist Diario") || workbook.worksheets[0];
    if (!baseSheet) {
      return NextResponse.json(
        { message: "Error al leer la hoja 'Checklist Diario' de la plantilla" },
        { status: 500 },
      );
    }

    // Título con los tipos de equipo inspeccionados (la hoja base se copia a cada página)
    baseSheet.getCell("A1").value = tituloChecklistDiario(
      inspecciones.map((i) => i.equipo.tipoEquipo.nombre),
    );

    // Lógica de Paginación:
    // Los equipos van desde la fila 7 a la 23 (17 equipos por hoja).
    // Si la cantidad de inspecciones supera 17, creamos nuevas hojas copiando el formato.
    const ITEMS_PER_PAGE = 17;
    const totalPages = Math.ceil(inspecciones.length / ITEMS_PER_PAGE);

    // Formatear Fecha
    const fechaJornada = new Date(jornada.fecha);
    const day = String(fechaJornada.getUTCDate()).padStart(2, "0");
    const month = String(fechaJornada.getUTCMonth() + 1).padStart(2, "0");
    const year = fechaJornada.getUTCFullYear();
    const fechaFormateada = `${day}/${month}/${year}`;

    // Llenar metadatos en cada página
    for (let p = 0; p < totalPages; p++) {
      // 1. Crear una nueva hoja clonando la hoja base/maestra original para mantener dimensiones y alto de celdas originales
      const sheetName = `Parte ${p + 1}`;

      // Intentar agregar una hoja que mantenga las dimensiones exactas copiando la original
      const sheet = workbook.addWorksheet(sheetName);

      // Copiar propiedades de página del modelo original
      sheet.views = baseSheet.views;
      sheet.properties = baseSheet.properties;
      sheet.pageSetup = baseSheet.pageSetup;

      // Copiar filas y celdas con su alto original y estilo profundo
      baseSheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
        const newRow = sheet.getRow(rowNumber);

        // Copiar alto de fila original de la plantilla
        if (row.height !== undefined) {
          newRow.height = row.height;
        }

        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          const newCell = newRow.getCell(colNumber);
          newCell.value = cell.value;

          // Copiar estilos de celda profundamente
          if (cell.style) {
            newCell.style = JSON.parse(JSON.stringify(cell.style));
          }
        });
      });

      // Copiar combinaciones de celdas (merges)
      if (baseSheet.model.merges) {
        baseSheet.model.merges.forEach((merge) => {
          sheet.mergeCells(merge);
        });
      }

      // Copiar anchos y estilos de columnas
      baseSheet.columns.forEach((col, idx) => {
        if (col) {
          const targetCol = sheet.getColumn(idx + 1);
          if (col.width !== undefined) {
            targetCol.width = col.width;
          }
          if (col.style) {
            targetCol.style = JSON.parse(JSON.stringify(col.style));
          }
        }
      });

      // Rellenar Datos Fijos (Metadatos de la Jornada)
      // C3 = Planta, K3 = Zona, R3 = Fecha, W3 = Turno, AC3 = Inspector, A6 = UBICACION: {nombre}
      sheet.getCell("C3").value = "Planta"; // Fijo
      sheet.getCell("K3").value = BRAND.nombre; // Fijo
      sheet.getCell("R3").value = fechaFormateada;
      sheet.getCell("W3").value = "DIARIO"; // Turno Fijo
      sheet.getCell("AC3").value = jornada.usuario.user.toUpperCase();
      sheet.getCell("A6").value =
        `UBICACION: ${jornada.ubicacion.nombre.toUpperCase()}`;

      // Rellenar el rango de equipos e ítems (Filas 7 a 23)
      const pageInspecciones = inspecciones.slice(
        p * ITEMS_PER_PAGE,
        (p + 1) * ITEMS_PER_PAGE,
      );

      // Limpiar datos por defecto de las celdas del checklist para esta página (para evitar residuos visuales en las filas clonadas)
      for (let i = 0; i < ITEMS_PER_PAGE; i++) {
        const rowIndex = 7 + i;
        const row = sheet.getRow(rowIndex);

        // Primero limpiar a blanco únicamente el contenido y estilo del rango de celdas A-V de la fila de equipo
        row.getCell("A").value = "";
        row.getCell("O").value = "";
        row.getCell("V").value = "";
        for (let colIdx = 3; colIdx <= 21; colIdx++) {
          // Columnas C a U
          if (colIdx === 15) continue; // no tocar O (tipo de equipo)
          const cell = row.getCell(colIdx);
          cell.value = "";
          // Eliminar fill por completo para que no conserve colores de fondo clonados de otras celdas
          cell.fill = undefined as any;
        }

        // Si no hay equipo para esta celda, continuar vacía
        if (i >= pageInspecciones.length) {
          continue;
        }

        // Si hay inspección
        const insp = pageInspecciones[i];

        // A (Código Equipo)
        row.getCell("A").value = insp.equipo.codigo;

        // O (Modelo)
        row.getCell("O").value = insp.equipo.modelo.nombre;

        // V (Observación / Comentarios)
        row.getCell("V").value = insp.observacion || "";

        // Llenar respuestas basadas en el mapeo de columnas configurado
        insp.respuestas.forEach((resp) => {
          const colLetter = resp.item.columnMapping?.column;
          if (colLetter) {
            const cell = row.getCell(colLetter);
            let val = resp.estado.toUpperCase();

            // Reemplazos específicos de etiquetas
            if (val === "CHULO") {
              val = "✓";
            } else if (val === "MALO") {
              val = "MAL";
            }

            cell.value = val;
            const est = val.toLowerCase().trim();

            // Pintar de color de acuerdo a si representa una falla o no
            const config = configAlertas.find(
              (c) => c.equipoId === insp.equipoId && c.itemId === resp.itemId
            );

            let esFalla = false;
            if (config) {
              if (config.valorFalla !== "ignorar" && config.valorFalla !== "ninguno") {
                esFalla = est === config.valorFalla.toLowerCase().trim();
              }
            } else {
              if (resp.item.critico) {
                esFalla =
                  est === "si" ||
                  est === "malo" ||
                  est === "x" ||
                  est === "defectuoso" ||
                  est === "✗";
              } else {
                esFalla =
                  est === "no" ||
                  est === "malo" ||
                  est === "x" ||
                  est === "defectuoso" ||
                  est === "✗";
              }
            }

            const esValido =
              est === "ok" ||
              est === "bueno" ||
              est === "✓" ||
              est === "si" ||
              est === "no";

            if (esFalla) {
              // Color rojo/rosado sutil
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FEE2E2" },
              };
            } else if (esValido) {
              // Color verde sutil
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "DCFCE7" },
              };
            } else if (est === "no_aplica" || est === "na" || est === "n/a") {
              // Gris muy sutil para N/A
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

    // 4. Escribir a un buffer y retornar como descarga binaria
    // 4. Remover la hoja base/maestra original para que no aparezca en el Excel final y solo queden las hojas generadas con los datos correctos
    workbook.removeWorksheet("Checklist Diario");

    // Hoja con las piezas en falla sobre el plano de cada modelo (si las hay)
    await agregarHojaPiezasFalla(
      workbook,
      inspecciones,
      `PIEZAS EN FALLA · JORNADA #${jornada.id} · ${jornada.ubicacion.nombre.toUpperCase()} · ${fechaFormateada}`,
    );

    const buffer = await workbook.xlsx.writeBuffer();

    // Nombre del archivo: Inspeccion_id_ubicacion_fecha.xlsx
    console.log("fechaFormateada:", fechaFormateada);
    const cleanUbicacion = jornada.ubicacion.nombre
      .replace(/[^a-zA-Z0-9]/g, "_")
      .slice(0, 10);
    const cleanFecha = fechaFormateada.replace(/\//g, "-");
    const downloadFilename = `Inspeccion_${jornada.id}_${cleanUbicacion}_${cleanFecha}.xlsx`;

    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(downloadFilename)}`,
      },
    });
  } catch (error: any) {
    console.error("ERROR DETALLADO EN EXPORTAR EXCEL:", error);
    return NextResponse.json(
      { message: "Error al generar el reporte Excel: " + error.message },
      { status: 500 },
    );
  }
}
