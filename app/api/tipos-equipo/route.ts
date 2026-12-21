import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";

// GET: tipos de equipo con sus modelos y la cantidad de equipos
// ?activos=true devuelve solo los activos
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const soloActivos = url.searchParams.get("activos") === "true";

    const tipos = await prisma.tipoEquipo.findMany({
      where: soloActivos ? { activo: true } : undefined,
      include: {
        modelos: {
          orderBy: { nombre: "asc" },
          include: { _count: { select: { equipos: true, piezas: true, despieces: true } } },
        },
        _count: { select: { equipos: true } },
        plantillaHojaVida: { select: { id: true } },
      },
      orderBy: { nombre: "asc" },
    });
    return Response.json(tipos);
  } catch {
    return Response.json(
      { message: "Error al listar los tipos de equipo" },
      { status: 500 }
    );
  }
}

function datosTipo(body: Record<string, unknown>) {
  return {
    nombre: String(body.nombre ?? "").trim(),
    descripcion: body.descripcion ? String(body.descripcion).trim() : null,
    icono: body.icono ? String(body.icono).trim() : null,
    activo: body.activo !== undefined ? Boolean(body.activo) : true,
  };
}

// Nombre único sin importar mayúsculas
async function nombreRepetido(nombre: string, exceptoId?: number) {
  const otro = await prisma.tipoEquipo.findFirst({
    where: {
      nombre: { equals: nombre, mode: "insensitive" },
      NOT: exceptoId ? { id: exceptoId } : undefined,
    },
    select: { id: true },
  });
  return Boolean(otro);
}

// POST: crear un tipo de equipo
export async function POST(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const data = datosTipo(await request.json());
    if (!data.nombre) {
      return Response.json({ message: "El nombre es obligatorio" }, { status: 400 });
    }
    if (await nombreRepetido(data.nombre)) {
      return Response.json(
        { message: "Ya existe un tipo de equipo con ese nombre" },
        { status: 409 }
      );
    }
    const tipo = await prisma.tipoEquipo.create({ data });
    return Response.json(tipo, { status: 201 });
  } catch {
    return Response.json(
      { message: "Error al crear el tipo de equipo" },
      { status: 500 }
    );
  }
}

// PUT: actualizar un tipo de equipo
export async function PUT(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const body = await request.json();
    const id = Number(body.id);
    const data = datosTipo(body);
    if (!id || !data.nombre) {
      return Response.json(
        { message: "El ID y el nombre son obligatorios" },
        { status: 400 }
      );
    }
    if (await nombreRepetido(data.nombre, id)) {
      return Response.json(
        { message: "Ya existe un tipo de equipo con ese nombre" },
        { status: 409 }
      );
    }
    const tipo = await prisma.tipoEquipo.update({ where: { id }, data });
    return Response.json(tipo);
  } catch {
    return Response.json(
      { message: "Error al actualizar el tipo de equipo" },
      { status: 500 }
    );
  }
}

// DELETE: eliminar un tipo sin modelos ni equipos
export async function DELETE(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const { id } = await request.json();
    const tipoId = Number(id);
    if (!tipoId) {
      return Response.json({ message: "El ID es obligatorio" }, { status: 400 });
    }
    const uso = await prisma.tipoEquipo.findUnique({
      where: { id: tipoId },
      select: { _count: { select: { modelos: true, equipos: true } } },
    });
    if (!uso) {
      return Response.json({ message: "El tipo de equipo no existe" }, { status: 404 });
    }
    if (uso._count.modelos > 0 || uso._count.equipos > 0) {
      return Response.json(
        {
          message:
            "No se puede eliminar: el tipo tiene modelos o equipos. Desactívalo o elimina primero sus modelos.",
        },
        { status: 409 }
      );
    }
    await prisma.tipoEquipo.delete({ where: { id: tipoId } });
    return Response.json({ message: "Tipo de equipo eliminado" });
  } catch {
    return Response.json(
      { message: "Error al eliminar el tipo de equipo" },
      { status: 500 }
    );
  }
}
