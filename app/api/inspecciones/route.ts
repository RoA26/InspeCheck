import prisma from "@/lib/prisma";
import { equipoIdDeQuery } from "@/lib/params";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const jornadaId = url.searchParams.get("jornadaId");
    const equipoId = equipoIdDeQuery(url.searchParams);

    if (!jornadaId) {
      return Response.json(
        { message: "El ID de jornada es obligatorio" },
        { status: 400 }
      );
    }

    if (equipoId) {
      const inspeccion = await prisma.inspecciones.findFirst({
        where: {
          jornadaId: Number(jornadaId),
          equipoId: Number(equipoId),
        },
        include: {
          respuestas: true,
        },
      });

      return Response.json(inspeccion || null);
    }

    // Listar todas las inspecciones de la jornada con equipos y respuestas
    const inspecciones = await prisma.inspecciones.findMany({
      where: {
        jornadaId: Number(jornadaId),
      },
      include: {
        equipo: {
          include: {
            modelo: { select: { nombre: true } },
            tipoEquipo: { select: { nombre: true } },
          },
        },
        respuestas: {
          include: {
            item: {
              select: {
                nombre: true,
                descripcion: true,
                tipo: true,
                critico: true,
              },
            },
          },
        },
      },
      orderBy: {
        equipo: {
          orden: "asc",
        },
      },
    });

    return Response.json(inspecciones);
  } catch {
    return Response.json(
      { message: "Error al obtener las inspecciones de la jornada" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { jornadaId, observacion, respuestas } = body;
    // "canonId": nombre anterior, por si llega una pestaña con la versión previa
    const equipoId = body.equipoId ?? body.canonId;

    if (!jornadaId || !equipoId || !respuestas) {
      return Response.json(
        { message: "El ID de jornada, equipo y respuestas son obligatorios" },
        { status: 400 }
      );
    }

    const res = await prisma.$transaction(async (tx) => {
      // 1. Buscar si ya existe una inspección previa para este equipo en esta jornada
      const inspeccionExistente = await tx.inspecciones.findFirst({
        where: {
          jornadaId: Number(jornadaId),
          equipoId: Number(equipoId),
        },
      });

      if (inspeccionExistente) {
        // Eliminar respuestas anteriores
        await tx.respuestasChecklist.deleteMany({
          where: { inspeccionId: inspeccionExistente.id },
        });
        // Eliminar inspección anterior
        await tx.inspecciones.delete({
          where: { id: inspeccionExistente.id },
        });
      }

      // 2. Crear nueva inspección
      const nuevaInspeccion = await tx.inspecciones.create({
        data: {
          jornadaId: Number(jornadaId),
          equipoId: Number(equipoId),
          horaInicio: new Date(),
          horaFin: new Date(),
          observacion: observacion || null,
        },
      });

      // 3. Crear respuestas del checklist
      if (respuestas.length > 0) {
        await tx.respuestasChecklist.createMany({
          data: respuestas.map((r: any) => ({
            inspeccionId: nuevaInspeccion.id,
            itemId: Number(r.itemId),
            estado: String(r.estado), // Ej: "bueno", "malo", "si", "no", "texto"
            observacion: r.observacion || null,
          })),
        });
      }

      return nuevaInspeccion;
    });

    return Response.json(res, { status: 201 });
  } catch (error) {
    return Response.json(
      { message: "Error al registrar la inspección del equipo" },
      { status: 500 }
    );
  }
}
