import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const jornadaId = url.searchParams.get("jornadaId");
    const canonId = url.searchParams.get("canonId");

    if (!jornadaId) {
      return Response.json(
        { message: "El ID de jornada es obligatorio" },
        { status: 400 }
      );
    }

    if (canonId) {
      const inspeccion = await prisma.inspecciones.findFirst({
        where: {
          jornadaId: Number(jornadaId),
          canonId: Number(canonId),
        },
        include: {
          respuestas: true,
        },
      });

      return Response.json(inspeccion || null);
    }

    // Listar todas las inspecciones de la jornada con cañones y respuestas
    const inspecciones = await prisma.inspecciones.findMany({
      where: {
        jornadaId: Number(jornadaId),
      },
      include: {
        canon: {
          include: {
            modelo: { select: { nombre: true } },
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
        canon: {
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
    const { jornadaId, canonId, observacion, respuestas } = body;

    if (!jornadaId || !canonId || !respuestas) {
      return Response.json(
        { message: "El ID de jornada, cañón y respuestas son obligatorios" },
        { status: 400 }
      );
    }

    const res = await prisma.$transaction(async (tx) => {
      // 1. Buscar si ya existe una inspección previa para este cañón en esta jornada
      const inspeccionExistente = await tx.inspecciones.findFirst({
        where: {
          jornadaId: Number(jornadaId),
          canonId: Number(canonId),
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
          canonId: Number(canonId),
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
      { message: "Error al registrar la inspección del cañón" },
      { status: 500 }
    );
  }
}
