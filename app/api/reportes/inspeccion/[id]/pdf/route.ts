import { NextResponse } from "next/server";
import { ErrorExcel, generarExcelJornada } from "@/lib/excel/jornada";
import { LibreOfficeOcupado, excelAPdf } from "@/lib/libreoffice";

const escapar = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Con ?ver=1 la respuesta se abre en una pestaña: el error va como página legible, no como JSON
function paginaError(message: string, status: number, headers: Record<string, string> = {}) {
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PDF de la jornada</title></head>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.25rem;color:#1a1e22">
<h1 style="font-size:1.15rem">No se pudo abrir el PDF</h1><p style="color:#4b5563">${escapar(message)}</p>
<p><a href="" style="display:inline-block;padding:.55rem 1rem;border-radius:.6rem;background:#5d8c28;color:#fff;text-decoration:none;font-weight:600">Reintentar</a></p>
</body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", ...headers } });
}

/**
 * GET: PDF de la jornada, convertido desde el mismo Excel con LibreOffice (una
 * conversión a la vez). ?ver=1 lo abre en el visor del navegador (inline) en
 * vez de descargarlo.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const ver = new URL(request.url).searchParams.get("ver") === "1";
  const fallo = (message: string, status: number, headers: Record<string, string> = {}) =>
    ver ? paginaError(message, status, headers) : NextResponse.json({ message }, { status, headers });
  try {
    const jornadaId = Number((await params).id);
    const { workbook, baseFilename } = await generarExcelJornada(jornadaId);
    const xlsx = Buffer.from(await workbook.xlsx.writeBuffer());
    const pdf = await excelAPdf(xlsx, baseFilename);

    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${ver ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(baseFilename + ".pdf")}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof ErrorExcel) {
      return fallo(error.message, error.status);
    }
    if (error instanceof LibreOfficeOcupado) {
      return fallo(error.message, 503, { "Retry-After": "10" });
    }
    console.error("ERROR DETALLADO EN EXPORTAR PDF:", error);
    const e = error as NodeJS.ErrnoException & { killed?: boolean };
    const message =
      e.code === "ENOENT"
        ? "LibreOffice (soffice) no está instalado o no se encontró en el PATH del servidor"
        : e.killed
          ? "La conversión a PDF tardó demasiado; inténtalo de nuevo"
          : "No se pudo generar el archivo PDF: " + e.message;
    return fallo(message, 500);
  }
}
