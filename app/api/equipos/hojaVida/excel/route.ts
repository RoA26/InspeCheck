import { NextResponse } from "next/server";
import { equipoIdDeQuery } from "@/lib/params";
import prisma from "@/lib/prisma";
import ExcelJS from "exceljs";
import path from "path";
import fs from "fs";

// Funcion para manejar la solicitud GET de exportación de hoja de vida a Excel
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const equipoIdParam = equipoIdDeQuery(url.searchParams);
    if (!equipoIdParam) {
      return NextResponse.json({ message: "equipoId es requerido" }, { status: 400 });
    }
    const equipoId = Number(equipoIdParam);

    const equipo = await prisma.equipo.findUnique({
      where: { id: equipoId },
      include: {
        modelo: true,
        ubicacion: true,
        hojaVida: true,
      },
    });

    // Verificar si el cañón existe
    if (!equipo) {
      return NextResponse.json({ message: "Cañón no encontrado" }, { status: 404 });
    }

    // Verificar si la hoja de vida existe
    const data = equipo.hojaVida;
    if (!data) {
      return NextResponse.json({ message: "Hoja de vida no encontrada para este cañón" }, { status: 404 });
    }

    // Verificar si la plantilla de Excel existe
    const templatePath = path.join(process.cwd(), "templates", "HojaVidaCanon.xlsx");
    if (!fs.existsSync(templatePath)) {
      return NextResponse.json(
        { message: "Plantilla HojaVidaCanon.xlsx no encontrada" },
        { status: 500 }
      );
    }

    // Crear un nuevo libro de trabajo y cargar la plantilla
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    const sheet = workbook.worksheets[0];

    // Llenar Datos Generales
    sheet.getCell("B3").value = data.planta || "";
    if (data.fecha) {
      const d = new Date(data.fecha);
      sheet.getCell("D3").value = `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
    }
    sheet.getCell("F3").value = data.hrsOperacion ?? "";
    sheet.getCell("J3").value = data.inspector || "";

    sheet.getCell("B4").value = equipo.codigo;
    sheet.getCell("D4").value = equipo.modelo.nombre;
    sheet.getCell("F4").value = equipo.ubicacion.nombre;
    sheet.getCell("J4").value = data.turno || "";

    sheet.getCell("B5").value = data.presionSET ?? "";
    sheet.getCell("D5").value = data.presionREAL ?? "";
    sheet.getCell("F5").value = data.tiempoLlenado ?? "";
    sheet.getCell("J5").value = data.temperaturaAmb ?? "";

    // Helper para marcar celdas con chulo/X, colores y forzar centrado
    const markCell = (cellAddress: string, value: string, color?: string) => {
      const cell = sheet.getCell(cellAddress);
      cell.value = value;
      // Clonamos estilo para evitar afectar a otras celdas compartidas
      const newStyle = cell.style ? JSON.parse(JSON.stringify(cell.style)) : {};
      
      // Forzar centrado horizontal y vertical
      newStyle.alignment = { vertical: 'middle', horizontal: 'center' };
      
      if (color) {
        newStyle.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: color },
        };
      }
      cell.style = newStyle;
    };

    // Mapeo de Checklist items (A1-A6, B1-B6, C1-C8, D1-D3)
    const mapItem = (row: number, estado: string | null | undefined, obs: string | null | undefined) => {
      if (estado === "OK") {
        markCell(`F${row}`, "✓", "FFDCFCE7"); // Verde
      }
      if (estado === "FALLA") {
        markCell(`G${row}`, "X", "FFFEE2E2"); // Rojo
      }
      if (estado === "NA") {
        markCell(`H${row}`, "✓"); // Sin color
      }
      if (obs) {
        sheet.getCell(`I${row}`).value = obs;
      }
    };

    // A
    mapItem(8, data.a1Estado, data.a1Observacion);
    mapItem(10, data.a2Estado, data.a2Observacion);
    mapItem(11, data.a3Estado, data.a3Observacion);
    mapItem(12, data.a4Estado, data.a4Observacion);
    mapItem(13, data.a5Estado, data.a5Observacion);
    mapItem(14, data.a6Estado, data.a6Observacion);
    
    // B
    mapItem(16, data.b1Estado, data.b1Observacion);
    mapItem(17, data.b2Estado, data.b2Observacion);
    mapItem(18, data.b3Estado, data.b3Observacion);
    mapItem(19, data.b4Estado, data.b4Observacion);
    mapItem(20, data.b5Estado, data.b5Observacion);
    mapItem(21, data.b6Estado, data.b6Observacion);

    // C
    mapItem(23, data.c1Estado, data.c1Observacion);
    mapItem(24, data.c2Estado, data.c2Observacion);
    mapItem(25, data.c3Estado, data.c3Observacion);
    mapItem(26, data.c4Estado, data.c4Observacion);
    mapItem(27, data.c5Estado, data.c5Observacion);
    mapItem(28, data.c6Estado, data.c6Observacion);
    mapItem(29, data.c7Estado, data.c7Observacion);
    mapItem(30, data.c8Estado, data.c8Observacion);

    // D
    mapItem(32, data.d1Estado, data.d1Observacion);
    mapItem(33, data.d2Estado, data.d2Observacion);
    mapItem(34, data.d3Estado, data.d3Observacion);

    // Booleanos en Row 36 y 37
    // Suponemos que los checkbox van en A, C, E, I.
    if (data.disparoDebil) markCell("A36", "✓");
    if (data.fugasNeumaticas) markCell("C36", "✓");
    if (data.solenoideSinRespuesta) markCell("E36", "✓");
    if (data.manometroDañado) markCell("I36", "✓");

    if (data.presionFueraRango) markCell("A37", "✓");
    if (data.tiempoLlenadoExcesivo) markCell("C37", "✓");
    if (data.tornillosSueltos) markCell("E37", "✓");
    if (data.silenciadorDañado) markCell("I37", "✓");

    // Observaciones
    sheet.getCell("A39").value = data.observaciones || "";

    // Tecnico, Firma, Hora
    if (data.tecnico) sheet.getCell("A42").value = `TÉCNICO: ${data.tecnico}`;
    if (data.firma) sheet.getCell("D42").value = `FIRMA: ${data.firma}`;
    if (data.hora) {
      const h = new Date(data.hora);
      sheet.getCell("E42").value = `HORA: ${String(h.getUTCHours()).padStart(2,"0")}:${String(h.getUTCMinutes()).padStart(2,"0")}`;
    }

    const buffer = await workbook.xlsx.writeBuffer();
    
    // FORMATO DE FECHA PARA EL ARCHIVO EXCEL
    let fechaStr = "";
    if (data.fecha) {
      const d = new Date(data.fecha);
      const day = String(d.getUTCDate()).padStart(2, "0");
      const month = String(d.getUTCMonth() + 1).padStart(2, "0");
      const year = d.getUTCFullYear();
      fechaStr = `${day}-${month}-${year}`;
    }
    
    const downloadFilename = `HojaVida ${equipo.codigo} Fecha:${fechaStr}.xlsx`;

    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(downloadFilename)}`,
      },
    });

  } catch (error: any) {
    console.error("Error al exportar Excel de hoja de vida:", error);
    return NextResponse.json(
      { message: "Error al generar el reporte Excel: " + error.message },
      { status: 500 }
    );
  }
}
