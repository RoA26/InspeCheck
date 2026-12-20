import prisma from "@/lib/prisma";

// GET: Obtener todas las asociaciones de checklist por ubicación
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const ubicacionId = url.searchParams.get("ubicacionId");

    if (!ubicacionId) {
      const all = await prisma.ubicacionChecklist.findMany({
        include: {
          item: {
            include: {
              columnMapping: {
                select: {
                  column: true,
                },
              },
            },
          },
          ubicacion: true,
        },
        orderBy: {
          orden: "asc",
        },
      });
      return Response.json(all);
    }

    const associations = await prisma.ubicacionChecklist.findMany({
      where: {
        ubicacionId: Number(ubicacionId),
      },
      include: {
        item: {
          include: {
            columnMapping: {
              select: {
                column: true,
              },
            },
          },
        },
      },
      orderBy: {
        orden: "asc",
      },
    });

    return Response.json(associations);
  } catch {
    return Response.json(
      { message: "Error al obtener la asociación del checklist" },
      { status: 500 }
    );
  }
}

// POST: Crear o actualizar las asociaciones de checklist por ubicación
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { ubicacionId, items } = body; // items: [ { itemId: number, orden: number } ]

    if (!ubicacionId) {
      return Response.json(
        { message: "El ID de la ubicación es obligatorio" },
        { status: 400 }
      );
    }

    // Usar una transacción para asegurar la consistencia al actualizar las relaciones
    await prisma.$transaction([
      prisma.ubicacionChecklist.deleteMany({
        where: {
          ubicacionId: Number(ubicacionId),
        },
      }),
      prisma.ubicacionChecklist.createMany({
        data: items.map((it: any) => ({
          ubicacionId: Number(ubicacionId),
          itemId: Number(it.itemId),
          orden: Number(it.orden),
        })),
      }),
    ]);

    return Response.json({ message: "Checklist de la ubicación actualizado correctamente" });
  } catch {
    return Response.json(
      { message: "Error al asignar el checklist a la ubicación" },
      { status: 500 }
    );
  }
}
