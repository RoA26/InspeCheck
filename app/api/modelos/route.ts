import prisma from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { esAdmin, soloAdmin } from "@/lib/auth";

// GET: listar modelos (opcional: ?tipoEquipoId=1)
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const tipoParam = url.searchParams.get("tipoEquipoId");
    const modelos = await prisma.modelos.findMany({
      where: tipoParam ? { tipoEquipoId: Number(tipoParam) } : undefined,
      include: { tipoEquipo: { select: { id: true, nombre: true } } },
      orderBy: { id: "asc" },
    });
    return Response.json(modelos);
  } catch {
    return Response.json(
      { message: "Error al listar los modelos" },
      { status: 500 }
    );
  }
}

function errorDeModelo(error: unknown, accion: string) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return Response.json(
      { message: "Ese tipo de equipo ya tiene un modelo con ese nombre" },
      { status: 409 }
    );
  }
  return Response.json({ message: `Error al ${accion} el modelo` }, { status: 500 });
}

// POST: crear un modelo dentro de un tipo de equipo
export async function POST(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const body = await request.json();
    const nombre = String(body.nombre ?? "").trim();
    const tipoEquipoId = Number(body.tipoEquipoId);
    if (!nombre || !tipoEquipoId) {
      return Response.json(
        { message: "El nombre y el tipo de equipo son obligatorios" },
        { status: 400 }
      );
    }
    const modelo = await prisma.modelos.create({
      data: {
        nombre,
        tipoEquipoId,
        descripcion: body.descripcion ? String(body.descripcion).trim() : null,
        activo: body.activo !== undefined ? Boolean(body.activo) : true,
      },
    });
    return Response.json(modelo, { status: 201 });
  } catch (error) {
    return errorDeModelo(error, "crear");
  }
}

// PUT: actualizar nombre, descripción o estado.
// El tipo de un modelo no se cambia aquí: sus equipos quedarían con otro tipo.
export async function PUT(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const body = await request.json();
    const id = Number(body.id);
    const nombre = String(body.nombre ?? "").trim();
    if (!id || !nombre) {
      return Response.json(
        { message: "El ID y el nombre son obligatorios" },
        { status: 400 }
      );
    }
    const modelo = await prisma.modelos.update({
      where: { id },
      data: {
        nombre,
        descripcion: body.descripcion ? String(body.descripcion).trim() : null,
        activo: body.activo !== undefined ? Boolean(body.activo) : true,
      },
    });
    return Response.json(modelo);
  } catch (error) {
    return errorDeModelo(error, "actualizar");
  }
}

// DELETE: eliminar un modelo sin equipos ni piezas
export async function DELETE(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const { id } = await request.json();
    const modeloId = Number(id);
    if (!modeloId) {
      return Response.json({ message: "El ID es obligatorio" }, { status: 400 });
    }
    const uso = await prisma.modelos.findUnique({
      where: { id: modeloId },
      select: { _count: { select: { equipos: true, piezas: true } } },
    });
    if (!uso) {
      return Response.json({ message: "El modelo no existe" }, { status: 404 });
    }
    if (uso._count.equipos > 0 || uso._count.piezas > 0) {
      return Response.json(
        {
          message:
            "No se puede eliminar: el modelo tiene equipos o piezas en su catálogo. Desactívalo en su lugar.",
        },
        { status: 409 }
      );
    }
    await prisma.modelos.delete({ where: { id: modeloId } });
    return Response.json({ message: "Modelo eliminado" });
  } catch {
    return Response.json(
      { message: "Error al eliminar el modelo" },
      { status: 500 }
    );
  }
}
