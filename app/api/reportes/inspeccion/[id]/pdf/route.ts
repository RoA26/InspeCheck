import { NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";
import { generarExcelJornada } from "@/lib/generarExcelJornada";

const execFileAsync = promisify(execFile);

function resolverBinarioSoffice(): string {
  if (process.env.SOFFICE_PATH) {
    return process.env.SOFFICE_PATH;
  }
  if (process.platform === "win32") {
    return "C:\\Program Files\\LibreOffice\\program\\soffice.exe";
  }
  return "soffice";
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } },
) {
  let tmpDir: string | null = null;

  try {
    const resolvedParams = await params;
    const jornadaId = Number(resolvedParams.id);

    if (isNaN(jornadaId)) {
      return NextResponse.json(
        { message: "El ID de la jornada no es válido" },
        { status: 400 },
      );
    }

    const { workbook, baseFilename } = await generarExcelJornada(jornadaId);
    const xlsxBuffer = Buffer.from(await workbook.xlsx.writeBuffer());

    tmpDir = path.join(os.tmpdir(), `inspeccion-${crypto.randomUUID()}`);
    await fs.mkdir(tmpDir, { recursive: true });

    const xlsxPath = path.join(tmpDir, `${baseFilename}.xlsx`);
    await fs.writeFile(xlsxPath, xlsxBuffer as Buffer);

    const sofficeBin = resolverBinarioSoffice();

    await execFileAsync(sofficeBin, [
      "--headless",
      "--norestore",
      "--convert-to",
      "pdf:calc_pdf_Export",
      "--outdir",
      tmpDir,
      xlsxPath,
    ]);

    const pdfPath = path.join(tmpDir, `${baseFilename}.pdf`);
    const pdfBuffer = await fs.readFile(pdfPath);

    return new Response(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(baseFilename + ".pdf")}`,
      },
    });
  } catch (error: any) {
    console.error("ERROR DETALLADO EN EXPORTAR PDF:", error);
    const message =
      error.message === "JORNADA_NO_ENCONTRADA"
        ? "Jornada no encontrada"
        : error.message === "SIN_INSPECCIONES"
          ? "No hay inspecciones registradas en esta jornada para exportar"
          : error.code === "ENOENT"
            ? "LibreOffice (soffice) no está instalado o no se encontró en el PATH del servidor"
            : "No se pudo generar el archivo PDF: " + error.message;
    return NextResponse.json({ message }, { status: 500 });
  } finally {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}