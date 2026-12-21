import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const activeOnly = url.searchParams.get("active") === "true";
    const usuarioId = url.searchParams.get("usuarioId");

    if (activeOnly && usuarioId) {
      // Buscar si el usuario tiene alguna jornada en progreso
      const jornadaActiva = await prisma.jornadasInspeccion.findFirst({
        where: {
          usuarioId: Number(usuarioId),
          estado: "en_progreso",
        },
        include: {
          ubicacion: {
            select: { id: true, nombre: true },
          },
        },
      });

      return Response.json(jornadaActiva || null);
    }

    // Listado general de jornadas finalizadas (historial)
    const jornadas = await prisma.jornadasInspeccion.findMany({
      include: {
        usuario: { select: { user: true } },
        ubicacion: { select: { nombre: true } },
        inspecciones: { select: { equipo: { select: { tipoEquipoId: true } } } },
      },
      orderBy: {
        fecha: "desc",
      },
    });

    // Tipos de equipo inspeccionados en cada jornada (para filtrar reportes por tipo)
    return Response.json(
      jornadas.map(({ inspecciones, ...jornada }) => ({
        ...jornada,
        tiposEquipoIds: [...new Set(inspecciones.map((i) => i.equipo.tipoEquipoId))],
      }))
    );
  } catch {
    return Response.json(
      { message: "Error al listar las jornadas" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { usuarioId, ubicacionId } = body;

    if (!usuarioId || !ubicacionId) {
      return Response.json(
        { message: "El ID de usuario y ubicación son obligatorios" },
        { status: 400 }
      );
    }

    // 1. Verificar si ya existe una jornada en progreso para este usuario
    const existente = await prisma.jornadasInspeccion.findFirst({
      where: {
        usuarioId: Number(usuarioId),
        estado: "en_progreso",
      },
      include: {
        ubicacion: { select: { id: true, nombre: true } },
      },
    });

    if (existente) {
      // Retornar la jornada existente para que la reanude en lugar de crear otra
      return Response.json(existente);
    }

    // 2. Crear una nueva jornada
    const jornada = await prisma.jornadasInspeccion.create({
      data: {
        usuarioId: Number(usuarioId),
        ubicacionId: Number(ubicacionId),
        fecha: (() => {
          const formatter = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Bogota',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
          });
          const parts = formatter.formatToParts(new Date());
          const year = parts.find(p => p.type === 'year')?.value;
          const month = parts.find(p => p.type === 'month')?.value;
          const day = parts.find(p => p.type === 'day')?.value;
          return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
        })(),
        horaInicio: new Date(),
        estado: "en_progreso",
      },
      include: {
        ubicacion: { select: { id: true, nombre: true } },
      },
    });

    return Response.json(jornada, { status: 201 });
  } catch {
    return Response.json(
      { message: "Error al crear la jornada de inspección" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, observacionGeneral } = body;

    if (!id) {
      return Response.json(
        { message: "El ID de la jornada es obligatorio" },
        { status: 400 }
      );
    }

    const jornada = await prisma.jornadasInspeccion.update({
      where: {
        id: Number(id),
      },
      data: {
        estado: "finalizado",
        horaFin: new Date(),
        observacionGeneral: observacionGeneral || null,
      },
    });

    return Response.json(jornada);
  } catch {
    return Response.json(
      { message: "Error al finalizar la jornada de inspección" },
      { status: 500 }
    );
  }
}
