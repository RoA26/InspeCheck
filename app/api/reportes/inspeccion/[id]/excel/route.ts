import { NextResponse } from "next/server";
import { ErrorExcel, generarExcelJornada } from "@/lib/excel/jornada";
import { respuestaExcel } from "@/lib/excel/estilos";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { workbook, baseFilename } = await generarExcelJornada(Number(id));
    return await respuestaExcel(workbook, `${baseFilename}.xlsx`);
  } catch (error) {
    if (error instanceof ErrorExcel) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("Error al exportar el Excel de la jornada:", error);
    const detalle = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ message: "Error al generar el reporte Excel: " + detalle }, { status: 500 });
  }
}
