import { NextResponse } from "next/server";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";
import { ErrorExcel, generarExcelJornada } from "@/lib/excel/jornada";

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
  { params }: { params: Promise<{ id: string }> },
) {
  let tmpDir: string | null = null;

  try {
    const resolvedParams = await params;
    const jornadaId = Number(resolvedParams.id);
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
  } catch (error) {
    if (error instanceof ErrorExcel) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("ERROR DETALLADO EN EXPORTAR PDF:", error);
    const e = error as NodeJS.ErrnoException;
    const message =
      e.code === "ENOENT"
        ? "LibreOffice (soffice) no está instalado o no se encontró en el PATH del servidor"
        : "No se pudo generar el archivo PDF: " + e.message;
    return NextResponse.json({ message }, { status: 500 });
  } finally {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}