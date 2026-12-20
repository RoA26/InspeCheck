import prisma from "@/lib/prisma";

// GET: Obtener todos los ítems del checklist
export async function GET() {
  try {
    const items = await prisma.checklistItems.findMany({
      include: {
        columnMapping: {
          select: {
            column: true,
          },
        },
      },
      orderBy: {
        orden: "asc",
      },
    });
    return Response.json(items);
  } catch {
    return Response.json(
      { message: "Error al listar los ítems del checklist" },
      { status: 500 }
    );
  }
}

// POST: Crear un ítem del checklist
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { nombre, tipo, descripcion, orden, activo, critico, obligatorio, excelColumn } = body;
    if (!nombre || !tipo) {
      return Response.json(
        { message: "El nombre y tipo son obligatorios" },
        { status: 400 }
      );
    }
    const item = await prisma.checklistItems.create({
      data: {
        nombre,
        descripcion: descripcion || null,
        tipo,
        orden: orden !== undefined ? Number(orden) : 0,
        activo: activo !== undefined ? activo : true,
        critico: critico !== undefined ? critico : false,
        obligatorio: obligatorio !== undefined ? obligatorio : true,
        columnMapping: excelColumn ? {
          create: {
            column: String(excelColumn).toUpperCase().trim()
          }
        } : undefined
      },
      include: {
        columnMapping: true
      }
    });
    return Response.json(item, { status: 201 });
  } catch (error: any) {
    return Response.json(
      { message: "Error al crear el ítem del checklist: " + error.message },
      { status: 500 }
    );
  }
}

// PUT: Actualizar un ítem del checklist
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, nombre, tipo, descripcion, orden, activo, critico, obligatorio, excelColumn } = body;
    if (!id) {
      return Response.json(
        { message: "El ID es obligatorio" },
        { status: 400 }
      );
    }

    // Si se pasa excelColumn, hacemos un upsert para la columna asociada
    if (excelColumn !== undefined) {
      if (excelColumn.trim() === "") {
        // Eliminar mapeo si se deja vacío
        await prisma.columnMapping.deleteMany({
          where: { itemId: Number(id) }
        });
      } else {
        await prisma.columnMapping.upsert({
          where: { itemId: Number(id) },
          update: { column: String(excelColumn).toUpperCase().trim() },
          create: { itemId: Number(id), column: String(excelColumn).toUpperCase().trim() }
        });
      }
    }

    const item = await prisma.checklistItems.update({
      where: {
        id: Number(id),
      },
      data: {
        nombre,
        descripcion,
        tipo,
        orden: orden !== undefined ? Number(orden) : undefined,
        activo,
        critico,
        obligatorio,
      },
      include: {
        columnMapping: true
      }
    });
    return Response.json(item);
  } catch (error: any) {
    return Response.json(
      { message: "Error al actualizar el ítem del checklist: " + error.message },
      { status: 500 }
    );
  }
}

// DELETE: Eliminar un ítem del checklist
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    if (!body.id) {
      return Response.json(
        { message: "El ID es obligatorio" },
        { status: 400 }
      );
    }
    await prisma.checklistItems.delete({
      where: {
        id: Number(body.id),
      },
    });
    return Response.json({ message: "Ítem eliminado correctamente" });
  } catch {
    return Response.json(
      { message: "Error al eliminar el ítem del checklist" },
      { status: 500 }
    );
  }
}
