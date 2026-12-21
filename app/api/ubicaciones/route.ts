import prisma from "@/lib/prisma";

// Crear endpoint GET para obtener todas las ubicaciones
export async function GET() {
  try {
    const ubicaciones = await prisma.ubicaciones.findMany({
      include: { _count: { select: { equipos: true } } },
      orderBy: {
        id: "asc",
      },
    });
    return Response.json(ubicaciones.map(({ _count, ...u }) => ({ ...u, equipos: _count.equipos })));
  } catch {
    return Response.json(
      { message: "Error al listar las ubicaciones" },
      { status: 500 }
    );
  }
}

// Crear endpoint POST para crear una nueva ubicación
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.nombre) {
      return Response.json(
        { message: "El nombre es obligatorio" },
        { status: 400 }
      );
    }
    const ubicacion = await prisma.ubicaciones.create({
      data: {
        nombre: body.nombre,
        descripcion: body.descripcion || null,
        activo: body.activo !== undefined ? body.activo : true,
      },
    });
    return Response.json(ubicacion, { status: 201 });
  } catch {
    return Response.json(
      { message: "Error al crear la ubicación" },
      { status: 500 }
    );
  }
}

// Crear endpoint PUT para actualizar una ubicación
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    if (!body.id) {
      return Response.json(
        { message: "El ID es obligatorio" },
        { status: 400 }
      );
    }
    const ubicacion = await prisma.ubicaciones.update({
      where: {
        id: Number(body.id),
      },
      data: {
        nombre: body.nombre,
        descripcion: body.descripcion,
        activo: body.activo,
      },
    });
    return Response.json(ubicacion);
  } catch {
    return Response.json(
      { message: "Error al actualizar la ubicación" },
      { status: 500 }
    );
  }
}

// Crear endpoint DELETE para eliminar una ubicación
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    if (!body.id) {
      return Response.json(
        { message: "El ID es obligatorio" },
        { status: 400 }
      );
    }
    await prisma.ubicaciones.delete({
      where: {
        id: Number(body.id),
      },
    });
    return Response.json({ message: "Ubicación eliminada correctamente" });
  } catch {
    return Response.json(
      { message: "Error al eliminar la ubicación" },
      { status: 500 }
    );
  }
}
