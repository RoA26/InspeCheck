import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// Función para manejar la solicitud GET de exportación de backup
export async function GET() {
  try {
    // Obtener todos los datos de las tablas relevantes para el backup
    const backupData = {
      usuarios: await prisma.usuarios.findMany(),
      ubicaciones: await prisma.ubicaciones.findMany(),
      modelos: await prisma.modelos.findMany(),
      canones: await prisma.canones.findMany(),
      checklistItems: await prisma.checklistItems.findMany(),
      columnMapping: await prisma.columnMapping.findMany(),
      alertasConfig: await prisma.alertasConfig.findMany(),
      ubicacionChecklist: await prisma.ubicacionChecklist.findMany(),
      jornadasInspeccion: await prisma.jornadasInspeccion.findMany(),
      inspecciones: await prisma.inspecciones.findMany(),
      respuestasChecklist: await prisma.respuestasChecklist.findMany(),
      piezas: await prisma.piezas.findMany(),
      canonPiezaInstalada: await prisma.canonPiezaInstalada.findMany(),
      mantenimientos: await prisma.mantenimientos.findMany(),
      mantenimientoDetalle: await prisma.mantenimientoDetalle.findMany(),
      checklistItemPieza: await prisma.checklistItemPieza.findMany(),
      despieceCoordenadas: await (prisma as any).despieceCoordenadas.findMany(),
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
