import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";

const execFileAsync = promisify(execFile);

/**
 * Conversión de un libro Excel a PDF con LibreOffice (soffice). En el VPS hay
 * 1 GB de RAM y cada soffice ocupa varios cientos de MB, así que las
 * conversiones van en cola: corre una sola a la vez y las demás esperan su
 * turno. Cada una usa su propio perfil temporal de LibreOffice.
 */

/** Tiempo máximo de una conversión. */
const TIEMPO_MAXIMO_MS = 120_000;
/** Conversiones que pueden esperar turno; más allá se rechaza con «ocupado». */
const MAX_EN_ESPERA = 6;

export class LibreOfficeOcupado extends Error {
  constructor() {
    super("Hay varias conversiones a PDF en curso; inténtalo de nuevo en un momento");
  }
}

function binarioSoffice(): string {
  if (process.env.SOFFICE_PATH) return process.env.SOFFICE_PATH;
  if (process.platform === "win32") return "C:\\Program Files\\LibreOffice\\program\\soffice.exe";
  return "soffice";
}

// Cola: cada conversión espera a que termine la anterior (salga bien o mal)
let cola: Promise<unknown> = Promise.resolve();
let enEspera = 0;

function enCola<T>(tarea: () => Promise<T>): Promise<T> {
  if (enEspera >= MAX_EN_ESPERA) return Promise.reject(new LibreOfficeOcupado());
  enEspera++;
  const turno = cola.then(tarea, tarea);
  cola = turno.then(
    () => undefined,
    () => undefined,
  );
  return turno.finally(() => {
    enEspera--;
  });
}

/** Convierte el libro (bytes .xlsx) a PDF y devuelve los bytes del PDF. */
export function excelAPdf(xlsx: Buffer, nombreBase: string): Promise<Buffer> {
  return enCola(async () => {
    const dir = path.join(os.tmpdir(), `inspecheck-pdf-${crypto.randomUUID()}`);
    await fs.mkdir(dir, { recursive: true });
    try {
      const entrada = path.join(dir, `${nombreBase}.xlsx`);
      await fs.writeFile(entrada, xlsx);
      await execFileAsync(
        binarioSoffice(),
        [
          `-env:UserInstallation=file://${path.join(dir, "perfil").replace(/\\/g, "/")}`,
          "--headless",
          "--norestore",
          "--convert-to",
          "pdf:calc_pdf_Export",
          "--outdir",
          dir,
          entrada,
        ],
        { timeout: TIEMPO_MAXIMO_MS, killSignal: "SIGKILL" },
      );
      return await fs.readFile(path.join(dir, `${nombreBase}.pdf`));
    } finally {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  });
}
