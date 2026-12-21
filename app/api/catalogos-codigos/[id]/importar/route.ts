import prisma from "@/lib/prisma";
import { exigirRol } from "@/lib/sesion";
import { idDeRuta } from "@/lib/catalogos";
import { normalizar } from "@/lib/codigos";
import { respuestaExcel, nombreArchivo } from "@/lib/excel/estilos";
import {
  ErrorImportacion, MAX_BYTES_IMPORTACION, guardarImportacion, leerFilas, libroNoEmparejadas, vistaPrevia,
} from "@/lib/excel/importarCodigos";

/**
 * Importa códigos de un Excel al catálogo. Multipart con:
 *  - archivo: .xlsx
 *  - mapeo: JSON { modelo del Excel → modeloId | null }
 *  - accion: "vista" (por defecto) | "guardar" | "no_emparejadas" (descarga Excel)
 * No guarda estado entre pasos: cada llamada vuelve a leer el archivo.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await exigirRol(["admin"], "Solo un administrador puede importar códigos");
  if (error) return error;
  const catalogoId = idDeRuta((await params).id);
  if (!catalogoId) return Response.json({ message: "Catálogo no válido" }, { status: 400 });
  const catalogo = await prisma.catalogoCodigos.findUnique({ where: { id: catalogoId }, select: { id: true, nombre: true } });
  if (!catalogo) return Response.json({ message: "El catálogo no existe" }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const archivo = form?.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return Response.json({ message: "Sube un archivo .xlsx" }, { status: 400 });
  }
  if (archivo.size > MAX_BYTES_IMPORTACION) {
    return Response.json({ message: "El archivo pasa de 5 MB" }, { status: 400 });
  }

  const mapeo: Record<string, number | null> = {};
  try {
    const crudo = JSON.parse(String(form?.get("mapeo") ?? "{}")) as Record<string, unknown>;
    for (const [k, v] of Object.entries(crudo ?? {})) {
      mapeo[normalizar(k)] = v == null || v === "" ? null : Number.isInteger(Number(v)) ? Number(v) : null;
    }
  } catch {
    return Response.json({ message: "El mapeo de modelos no es válido" }, { status: 400 });
  }

  try {
    const { hoja, filas } = await leerFilas(await archivo.arrayBuffer());
    const vista = await vistaPrevia(catalogoId, hoja, filas, mapeo);
    const accion = String(form?.get("accion") ?? "vista");

    if (accion === "no_emparejadas") {
      return await respuestaExcel(libroNoEmparejadas(vista), nombreArchivo(`No_emparejadas_${catalogo.nombre}.xlsx`));
    }
    if (accion === "guardar") {
      const resultado = await guardarImportacion(catalogoId, vista);
      return Response.json({ ...resultado, sinCambios: vista.sinCambios.length, noEmparejadas: vista.noEmparejadas.length });
    }
    return Response.json(vista);
  } catch (e) {
    if (e instanceof ErrorImportacion) return Response.json({ message: e.message }, { status: 400 });
    console.error("Error al importar códigos:", e);
    return Response.json({ message: "No se pudo importar: no se guardó ningún cambio" }, { status: 500 });
  }
}
