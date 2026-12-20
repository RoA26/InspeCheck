import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { normalizarBackup } from "@/lib/backup";

// Función para manejar la solicitud POST de importación de backup
export async function POST(request: Request) {
  try {
    const recibido = await request.json();

    // Validar estructura básica (acepta respaldos anteriores, con "canones")
    if (!recibido.usuarios || !recibido.ubicaciones || !(recibido.equipos || recibido.canones)) {
      return NextResponse.json(
        { message: "Formato de backup inválido" },
        { status: 400 },
      );
    }
    const data = normalizarBackup(recibido);

    // Iniciar una transacción para asegurar que todas las operaciones se realicen correctamente (si una falla, se revierte todo)
    await prisma.$transaction(async (tx) => {
      // 1. Eliminar todo en orden inverso de claves foráneas
      await tx.despieceCoordenadas.deleteMany();
      await tx.checklistItemPieza.deleteMany();
      await tx.mantenimientoDetalle.deleteMany();
      await tx.mantenimientos.deleteMany();
      await tx.equipoPiezaInstalada.deleteMany();
      await tx.piezas.deleteMany();
      await tx.alertasConfig.deleteMany();
      await tx.respuestasChecklist.deleteMany();
      await tx.inspecciones.deleteMany();
      await tx.hojaVidaEquipo.deleteMany();
      await tx.jornadasInspeccion.deleteMany();
      await tx.ubicacionChecklist.deleteMany();
      await tx.equipo.deleteMany();
      await tx.columnMapping.deleteMany();
      await tx.checklistItems.deleteMany();
      await tx.modelos.deleteMany();
      await tx.tipoEquipo.deleteMany();
      await tx.ubicaciones.deleteMany();
      await tx.usuarios.deleteMany();

      // 2. Insertar todos los datos en orden
      if (data.usuarios && data.usuarios.length > 0) {
        await tx.usuarios.createMany({ data: data.usuarios });
      }
      if (data.ubicaciones && data.ubicaciones.length > 0) {
        await tx.ubicaciones.createMany({ data: data.ubicaciones });
      }
      if (data.tiposEquipo.length > 0) {
        await tx.tipoEquipo.createMany({ data: data.tiposEquipo });
      }
      if (data.modelos && data.modelos.length > 0) {
        await tx.modelos.createMany({ data: data.modelos });
      }
      if (data.checklistItems && data.checklistItems.length > 0) {
        await tx.checklistItems.createMany({ data: data.checklistItems });
      }
      if (data.columnMapping && data.columnMapping.length > 0) {
        await tx.columnMapping.createMany({ data: data.columnMapping });
      }
      if (data.equipos && data.equipos.length > 0) {
        await tx.equipo.createMany({ data: data.equipos });
      }
      if (data.hojaVidaEquipo.length > 0) {
        await tx.hojaVidaEquipo.createMany({ data: data.hojaVidaEquipo });
      }
      if (data.alertasConfig && data.alertasConfig.length > 0) {
        await tx.alertasConfig.createMany({ data: data.alertasConfig });
      }
      if (data.ubicacionChecklist && data.ubicacionChecklist.length > 0) {
        await tx.ubicacionChecklist.createMany({
          data: data.ubicacionChecklist,
        });
      }
      if (data.jornadasInspeccion && data.jornadasInspeccion.length > 0) {
        const mappedJornadas = data.jornadasInspeccion.map((j: any) => ({
          ...j,
          fecha: new Date(j.fecha),
          horaInicio: j.horaInicio ? new Date(j.horaInicio) : null,
          horaFin: j.horaFin ? new Date(j.horaFin) : null,
          createdAt: j.createdAt ? new Date(j.createdAt) : new Date(),
          updatedAt: j.updatedAt ? new Date(j.updatedAt) : new Date(),
        }));
        await tx.jornadasInspeccion.createMany({ data: mappedJornadas });
      }
      if (data.inspecciones && data.inspecciones.length > 0) {
        const mappedInspecciones = data.inspecciones.map((i: any) => ({
          ...i,
          horaInicio: i.horaInicio ? new Date(i.horaInicio) : null,
          horaFin: i.horaFin ? new Date(i.horaFin) : null,
          createdAt: i.createdAt ? new Date(i.createdAt) : new Date(),
          updatedAt: i.updatedAt ? new Date(i.updatedAt) : new Date(),
        }));
        await tx.inspecciones.createMany({ data: mappedInspecciones });
      }
      if (data.respuestasChecklist && data.respuestasChecklist.length > 0) {
        await tx.respuestasChecklist.createMany({
          data: data.respuestasChecklist,
        });
      }
      if (data.piezas && data.piezas.length > 0) {
        const mappedPiezas = data.piezas.map((p: any) => ({
          ...p,
          createdAt: p.createdAt ? new Date(p.createdAt) : new Date(),
          updatedAt: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        }));
        await tx.piezas.createMany({ data: mappedPiezas });
      }
      if (data.equipoPiezaInstalada && data.equipoPiezaInstalada.length > 0) {
        const mappedInstaladas = data.equipoPiezaInstalada.map((c: any) => ({
          ...c,
          fechaInstalacion: new Date(c.fechaInstalacion),
          createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
        }));
        await tx.equipoPiezaInstalada.createMany({ data: mappedInstaladas });
      }
      if (data.mantenimientos && data.mantenimientos.length > 0) {
        const mappedMants = data.mantenimientos.map((m: any) => ({
          ...m,
          fecha: new Date(m.fecha),
          createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
          updatedAt: m.updatedAt ? new Date(m.updatedAt) : new Date(),
        }));
        await tx.mantenimientos.createMany({ data: mappedMants });
      }
      if (data.mantenimientoDetalle && data.mantenimientoDetalle.length > 0) {
        const mappedDetails = data.mantenimientoDetalle.map((d: any) => ({
          ...d,
          createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
        }));
        await tx.mantenimientoDetalle.createMany({ data: mappedDetails });
      }
      if (data.checklistItemPieza && data.checklistItemPieza.length > 0) {
        const mappedItemPiezas = data.checklistItemPieza.map((cp: any) => ({
          ...cp,
          createdAt: cp.createdAt ? new Date(cp.createdAt) : new Date(),
        }));
        await tx.checklistItemPieza.createMany({ data: mappedItemPiezas });
      }
      if (data.despieceCoordenadas && data.despieceCoordenadas.length > 0) {
        const mappedDespiece = data.despieceCoordenadas.map((d: any) => ({
          ...d,
          createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
          updatedAt: d.updatedAt ? new Date(d.updatedAt) : new Date(),
        }));
        await tx.despieceCoordenadas.createMany({ data: mappedDespiece });
      }

      // 3. Resetear las secuencias de auto-incremento (SERIAL) de Postgres
      const tablesToReset = [
        "Usuarios",
        "Ubicaciones",
        "TipoEquipo",
        "Modelos",
        "ChecklistItems",
        "ColumnMapping",
        "Equipo",
        "HojaVidaEquipo",
        "AlertasConfig",
        "JornadasInspeccion",
        "Inspecciones",
        "RespuestasChecklist",
        "Piezas",
        "EquipoPiezaInstalada",
        "Mantenimientos",
        "MantenimientoDetalle",
      ];

      for (const table of tablesToReset) {
        await tx.$executeRawUnsafe(
          `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 1))`,
        );
      }
    });

    return NextResponse.json({
      message: "Base de datos restaurada correctamente",
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al restaurar el backup: " + error.message },
      { status: 500 },
    );
  }
}
