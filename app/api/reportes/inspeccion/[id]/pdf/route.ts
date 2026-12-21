import { NextResponse } from "next/server";
import { ErrorExcel, generarExcelJornada } from "@/lib/excel/jornada";
import { LibreOfficeOcupado, excelAPdf } from "@/lib/libreoffice";

// GET: PDF de la jornada, convertido desde el mismo Excel con LibreOffice (una conversión a la vez)
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const jornadaId = Number((await params).id);
    const { workbook, baseFilename } = await generarExcelJornada(jornadaId);
    const xlsx = Buffer.from(await workbook.xlsx.writeBuffer());
    const pdf = await excelAPdf(xlsx, baseFilename);

    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(baseFilename + ".pdf")}`,
      },
    });
  } catch (error) {
    if (error instanceof ErrorExcel) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof LibreOfficeOcupado) {
      return NextResponse.json({ message: error.message }, { status: 503, headers: { "Retry-After": "10" } });
    }
    console.error("ERROR DETALLADO EN EXPORTAR PDF:", error);
    const e = error as NodeJS.ErrnoException & { killed?: boolean };
    const message =
      e.code === "ENOENT"
        ? "LibreOffice (soffice) no está instalado o no se encontró en el PATH del servidor"
        : e.killed
          ? "La conversión a PDF tardó demasiado; inténtalo de nuevo"
          : "No se pudo generar el archivo PDF: " + e.message;
    return NextResponse.json({ message }, { status: 500 });
  }
}
