import prisma from "@/lib/prisma";

// GET: Obtener todos los modelos
export async function GET() {
  try {
    const modelos = await prisma.modelos.findMany({
      orderBy: {
        id: "asc",
      },
    });
    return Response.json(modelos);
  } catch {
    return Response.json(
      { message: "Error al listar los modelos" },
      { status: 500 }
    );
  }
}

// POST: Crear un modelo
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.nombre) {
      return Response.json(
        { message: "El nombre es obligatorio" },
        { status: 400 }
      );
    }
    const modelo = await prisma.modelos.create({
      data: {
        nombre: body.nombre,
        descripcion: body.descripcion || null,
        activo: body.activo !== undefined ? body.activo : true,
      },
    });
    return Response.json(modelo, { status: 201 });
  } catch {
    return Response.json(
      { message: "Error al crear el modelo" },
      { status: 500 }
    );
  }
}
