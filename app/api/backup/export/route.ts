import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { leerArchivo } from "@/lib/almacenamiento";

/**
 * Imágenes de los planos de despiece (y de los logos), en base64 y por ruta, para que el
 * respaldo se pueda restaurar en otro servidor. Las fotos de las fallas no se
 * incluyen (pesarían demasiado): quedan en la carpeta de uploads del servidor.
 */
async function archivosDePlanos(planos: { archivo: string; mime: string }[]) {
  const archivos: Record<string, { mime: string; base64: string }> = {};
  for (const p of planos) {
    if (archivos[p.archivo]) continue;
    const datos = await leerArchivo(p.archivo);
    if (datos) archivos[p.archivo] = { mime: p.mime, base64: datos.toString("base64") };
  }
  return archivos;
}

// Función para manejar la solicitud GET de exportación de backup
export async function GET() {
  try {
    // Obtener todos los datos de las tablas relevantes para el backup
    const despieces = await prisma.despiece.findMany();
    const logos = await prisma.logo.findMany();
    const backupData = {
      usuarios: await prisma.usuarios.findMany(),
      ubicaciones: await prisma.ubicaciones.findMany(),
      tiposEquipo: await prisma.tipoEquipo.findMany(),
      modelos: await prisma.modelos.findMany(),
      equipos: await prisma.equipo.findMany(),
      checklistItems: await prisma.checklistItems.findMany(),
      columnMapping: await prisma.columnMapping.findMany(),
      alertasConfig: await prisma.alertasConfig.findMany(),
      ubicacionChecklist: await prisma.ubicacionChecklist.findMany(),
      jornadasInspeccion: await prisma.jornadasInspeccion.findMany(),
      inspecciones: await prisma.inspecciones.findMany(),
      respuestasChecklist: await prisma.respuestasChecklist.findMany(),
      piezas: await prisma.piezas.findMany(),
      equipoPiezaInstalada: await prisma.equipoPiezaInstalada.findMany(),
      mantenimientos: await prisma.mantenimientos.findMany(),
      mantenimientoDetalle: await prisma.mantenimientoDetalle.findMany(),
      checklistItemPieza: await prisma.checklistItemPieza.findMany(),
      hojaVidaPlantillas: await prisma.hojaVidaPlantilla.findMany(),
      hojaVidaSecciones: await prisma.hojaVidaSeccion.findMany(),
      hojaVidaItems: await prisma.hojaVidaItem.findMany(),
      hojaVidaCampos: await prisma.hojaVidaCampo.findMany(),
      hojaVidaFallas: await prisma.hojaVidaFalla.findMany(),
      hojaVidaRegistros: await prisma.hojaVidaRegistro.findMany(),
      hojaVidaRegistroItems: await prisma.hojaVidaRegistroItem.findMany(),
      hojaVidaRegistroCampos: await prisma.hojaVidaRegistroCampo.findMany(),
      hojaVidaRegistroFallas: await prisma.hojaVidaRegistroFalla.findMany(),
      despieces,
      despieceMarcadores: await prisma.despieceMarcador.findMany(),
      inspeccionPiezaFallas: await prisma.inspeccionPiezaFalla.findMany(),
      // Códigos de piezas por catálogo y órdenes de compra (fase 6)
      catalogosCodigos: await prisma.catalogoCodigos.findMany(),
      piezaCodigos: await prisma.piezaCodigo.findMany(),
      ordenesCompra: await prisma.ordenCompra.findMany(),
      ordenCompraLineas: await prisma.ordenCompraLinea.findMany(),
      archivosDespiece: await archivosDePlanos(despieces),
      // Logos de los documentos (fase 8): el original y la copia PNG
      logos,
      archivosLogos: await archivosDePlanos(
        logos.flatMap((l) => [
          { archivo: l.archivo, mime: l.mime },
          { archivo: l.archivoPng, mime: "image/png" },
        ]),
      ),
    };

    return new Response(JSON.stringify(backupData, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="backup_${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { message: "Error al generar el backup: " + (error instanceof Error ? error.message : String(error)) },
      { status: 500 }
    );
  }
}
