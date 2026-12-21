import prisma from "@/lib/prisma";

type EquipoAOrdenar = {
  id?: number;
  orden: number;
};

// Reordena secuencialmente los equipos de una ubicación (1, 2, 3, ...)
// y desplaza los elementos para acomodar una inserción o actualización
async function reordenarEquipos(
  ubicacionId: number,
  exceptEquipoId?: number,
  insertEquipo?: EquipoAOrdenar
) {
  // 1. Equipos existentes ordenados por orden
  const existentes = await prisma.equipo.findMany({
    where: {
      ubicacionId,
      NOT: exceptEquipoId ? { id: exceptEquipoId } : undefined,
    },
    orderBy: { orden: "asc" },
  });

  // 2. Colocar el nuevo/actualizado en la posición correspondiente
  const resultado: EquipoAOrdenar[] = [...existentes];
  if (insertEquipo) {
    const targetIdx = Math.max(0, insertEquipo.orden - 1);
    resultado.splice(targetIdx, 0, insertEquipo);
  }

  // 3. Guardar los nuevos órdenes consecutivos
  for (let i = 0; i < resultado.length; i++) {
    const equipo = resultado[i];
    const nuevoOrden = i + 1;
    if (equipo.id && equipo !== insertEquipo) {
      await prisma.equipo.update({
        where: { id: equipo.id },
        data: { orden: nuevoOrden, ubicacionId },
      });
    } else {
      // Orden definitivo para la creación/actualización posterior
      insertEquipo!.orden = nuevoOrden;
    }
  }
}

// El tipo del equipo siempre es el de su modelo
async function tipoDelModelo(modeloId: number) {
  const modelo = await prisma.modelos.findUnique({
    where: { id: modeloId },
    select: { tipoEquipoId: true },
  });
  return modelo?.tipoEquipoId ?? null;
}

// GET: Listar equipos (opcional: ?tipoEquipoId=1, ?options=true)
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const includeOptions = url.searchParams.get("options") === "true";
    const tipoParam = url.searchParams.get("tipoEquipoId");
    const tipoEquipoId = tipoParam ? Number(tipoParam) : undefined;

    const equipos = await prisma.equipo.findMany({
      where: tipoEquipoId ? { tipoEquipoId } : undefined,
      include: {
        modelo: { select: { nombre: true } },
        ubicacion: { select: { nombre: true } },
        tipoEquipo: { select: { id: true, nombre: true, icono: true } },
      },
      orderBy: [{ ubicacionId: "asc" }, { orden: "asc" }],
    });

    if (includeOptions) {
      const [modelos, ubicaciones, tiposEquipo] = await Promise.all([
        prisma.modelos.findMany({
          where: { activo: true },
          select: { id: true, nombre: true, tipoEquipoId: true },
          orderBy: { nombre: "asc" },
        }),
        prisma.ubicaciones.findMany({
          where: { activo: true },
          select: { id: true, nombre: true },
          orderBy: { nombre: "asc" },
        }),
        prisma.tipoEquipo.findMany({
          where: { activo: true },
          select: { id: true, nombre: true, icono: true },
          orderBy: { nombre: "asc" },
        }),
      ]);
      return Response.json({ equipos, modelos, ubicaciones, tiposEquipo });
    }

    return Response.json(equipos);
  } catch {
    return Response.json(
      { message: "Error al listar los equipos" },
      { status: 500 }
    );
  }
}

// POST: Crear un equipo
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.codigo || !body.modeloId || !body.ubicacionId) {
      return Response.json(
        { message: "El código, modelo y ubicación son obligatorios" },
        { status: 400 }
      );
    }

    const modeloId = Number(body.modeloId);
    const tipoEquipoId = await tipoDelModelo(modeloId);
    if (!tipoEquipoId) {
      return Response.json({ message: "El modelo no existe" }, { status: 400 });
    }

    const nuevo: EquipoAOrdenar = {
      orden: body.orden !== undefined ? Math.max(1, Number(body.orden)) : 1,
    };

    // Reordenar y obtener el orden definitivo asignado
    await reordenarEquipos(Number(body.ubicacionId), undefined, nuevo);

    const equipo = await prisma.equipo.create({
      data: {
        codigo: body.codigo,
        serie: body.serie || null,
        modeloId,
        tipoEquipoId,
        ubicacionId: Number(body.ubicacionId),
        estado: body.estado || "activo",
        descripcion: body.descripcion || null,
        orden: nuevo.orden,
      },
    });

    return Response.json(equipo, { status: 201 });
  } catch {
    return Response.json(
      { message: "Error al crear el equipo" },
      { status: 500 }
    );
  }
}

// PUT: Actualizar un equipo
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    if (!body.id || !body.codigo || !body.modeloId || !body.ubicacionId) {
      return Response.json(
        { message: "El ID, código, modelo y ubicación son obligatorios" },
        { status: 400 }
      );
    }

    const id = Number(body.id);
    const targetUbicacionId = Number(body.ubicacionId);
    const modeloId = Number(body.modeloId);

    const actual = await prisma.equipo.findUnique({ where: { id } });
    if (!actual) {
      return Response.json({ message: "El equipo no existe" }, { status: 404 });
    }

    const tipoEquipoId = await tipoDelModelo(modeloId);
    if (!tipoEquipoId) {
      return Response.json({ message: "El modelo no existe" }, { status: 400 });
    }

    // Si cambió de ubicación, cerramos el hueco en la ubicación anterior
    if (actual.ubicacionId !== targetUbicacionId) {
      await reordenarEquipos(actual.ubicacionId, id);
    }

    const editado: EquipoAOrdenar = {
      id,
      orden: body.orden !== undefined ? Math.max(1, Number(body.orden)) : 1,
    };
    await reordenarEquipos(targetUbicacionId, id, editado);

    const equipo = await prisma.equipo.update({
      where: { id },
      data: {
        codigo: body.codigo,
        serie: body.serie || null,
        modeloId,
        tipoEquipoId,
        ubicacionId: targetUbicacionId,
        estado: body.estado,
        descripcion: body.descripcion || null,
        orden: editado.orden,
      },
    });

    return Response.json(equipo);
  } catch {
    return Response.json(
      { message: "Error al actualizar el equipo" },
      { status: 500 }
    );
  }
}

// DELETE: Eliminar un equipo
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    if (!body.id) {
      return Response.json({ message: "El ID es obligatorio" }, { status: 400 });
    }

    const id = Number(body.id);
    const aEliminar = await prisma.equipo.findUnique({ where: { id } });

    await prisma.equipo.delete({ where: { id } });

    // Cerrar la secuencia en la ubicación
    if (aEliminar) {
      await reordenarEquipos(aEliminar.ubicacionId);
    }

    return Response.json({ message: "Equipo eliminado correctamente" });
  } catch {
    return Response.json(
      { message: "Error al eliminar el equipo" },
      { status: 500 }
    );
  }
}
