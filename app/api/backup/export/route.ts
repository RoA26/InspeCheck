import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// Función para manejar la solicitud GET de exportación de backup
export async function GET() {
  try {
    // Obtener todos los datos de las tablas relevantes para el backup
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
      despieces: await prisma.despiece.findMany(),
      despieceMarcadores: await prisma.despieceMarcador.findMany(),
      inspeccionPiezaFallas: await prisma.inspeccionPiezaFalla.findMany(),
    };

    return new Response(JSON.stringify(backupData, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="backup_${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al generar el backup: " + error.message },
      { status: 500 }
    );
  }
}
