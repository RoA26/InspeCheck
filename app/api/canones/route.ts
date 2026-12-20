import prisma from "@/lib/prisma";

// Función auxiliar para reordenar secuencialmente los cañones de una ubicación (1, 2, 3, ...)
// y desplazar los elementos para acomodar una inserción o actualización
async function reordenarCanones(
  ubicacionId: number,
  exceptCanonId?: number,
  insertCanon?: {
    id?: number;
    codigo: string;
    serie?: string | null;
    modeloId: number;
    estado: string;
    descripcion?: string | null;
    orden: number;
  }
) {
  // 1. Obtener cañones existentes ordenados por orden
  const canonesExistentes = await prisma.canones.findMany({
    where: {
      ubicacionId,
      NOT: exceptCanonId ? { id: exceptCanonId } : undefined,
    },
    orderBy: {
      orden: "asc",
    },
  });

  // 2. Colocar el nuevo/actualizado en la posición correspondiente
  const resultado: any[] = [...canonesExistentes];
  if (insertCanon) {
    const targetIdx = Math.max(0, insertCanon.orden - 1);
    // Inserta en la posición deseada
    resultado.splice(targetIdx, 0, insertCanon);
  }

  // 3. Guardar en base de datos los nuevos órdenes consecutivos
  for (let i = 0; i < resultado.length; i++) {
    const canon = resultado[i];
    const nuevoOrden = i + 1;
    if (canon.id) {
      await prisma.canones.update({
        where: { id: canon.id },
        data: { orden: nuevoOrden, ubicacionId },
      });
    } else {
      // Guardar el orden definitivo calculado para la operación de creación posterior
      insertCanon!.orden = nuevoOrden;
    }
  }
}

// GET: Listar cañones con opción de incluir modelos y ubicaciones
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const includeOptions = url.searchParams.get("options") === "true";

    const canones = await prisma.canones.findMany({
      include: {
        modelo: { select: { nombre: true } },
        ubicacion: { select: { nombre: true } },
      },
      orderBy: [
        { ubicacionId: "asc" },
        { orden: "asc" },
      ],
    });

    if (includeOptions) {
      const modelos = await prisma.modelos.findMany({
        where: { activo: true },
        select: { id: true, nombre: true },
        orderBy: { nombre: "asc" },
      });
      const ubicaciones = await prisma.ubicaciones.findMany({
        where: { activo: true },
        select: { id: true, nombre: true },
        orderBy: { nombre: "asc" },
      });
      return Response.json({ canones, modelos, ubicaciones });
    }

    return Response.json(canones);
  } catch {
    return Response.json(
      { message: "Error al listar los cañones" },
      { status: 500 }
    );
  }
}

// POST: Crear un cañón
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.codigo || !body.modeloId || !body.ubicacionId) {
      return Response.json(
        { message: "El código, modelo y ubicación son obligatorios" },
        { status: 400 }
      );
    }

    const requestedOrden = body.orden !== undefined ? Math.max(1, Number(body.orden)) : 1;
    const tempCanon = {
      codigo: body.codigo,
      serie: body.serie || null,
      modeloId: Number(body.modeloId),
      estado: body.estado || "activo",
      descripcion: body.descripcion || null,
      orden: requestedOrden,
    };

    // Reordenar y obtener el orden definitivo asignado
    await reordenarCanones(Number(body.ubicacionId), undefined, tempCanon);

    const canon = await prisma.canones.create({
      data: {
        codigo: tempCanon.codigo,
        serie: tempCanon.serie,
        modeloId: tempCanon.modeloId,
        ubicacionId: Number(body.ubicacionId),
        estado: tempCanon.estado,
        descripcion: tempCanon.descripcion,
        orden: tempCanon.orden,
      },
    });

    return Response.json(canon, { status: 201 });
  } catch (error) {
    return Response.json(
      { message: "Error al crear el cañón" },
      { status: 500 }
    );
  }
}

// PUT: Actualizar un cañón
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
    const requestedOrden = body.orden !== undefined ? Math.max(1, Number(body.orden)) : 1;

    // Obtener el cañón actual antes de la actualización
    const canonActual = await prisma.canones.findUnique({
      where: { id },
    });

    if (!canonActual) {
      return Response.json(
        { message: "El cañón no existe" },
        { status: 404 }
      );
    }

    // Si cambió de ubicación, sanamos la ubicación anterior
    if (canonActual.ubicacionId !== targetUbicacionId) {
      await reordenarCanones(canonActual.ubicacionId, id);
    }

    const updatedCanonData = {
      id,
      codigo: body.codigo,
      serie: body.serie || null,
      modeloId: Number(body.modeloId),
      estado: body.estado,
      descripcion: body.descripcion || null,
      orden: requestedOrden,
    };

    // Reordenar en la ubicación de destino
    await reordenarCanones(targetUbicacionId, id, updatedCanonData);

    const canon = await prisma.canones.update({
      where: { id },
      data: {
        codigo: updatedCanonData.codigo,
        serie: updatedCanonData.serie,
        modeloId: updatedCanonData.modeloId,
        ubicacionId: targetUbicacionId,
        estado: updatedCanonData.estado,
        descripcion: updatedCanonData.descripcion,
        orden: updatedCanonData.orden,
      },
    });

    return Response.json(canon);
  } catch (error) {
    return Response.json(
      { message: "Error al actualizar el cañón" },
      { status: 500 }
    );
  }
}

// DELETE: Eliminar un cañón
export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    if (!body.id) {
      return Response.json(
        { message: "El ID es obligatorio" },
        { status: 400 }
      );
    }

    const id = Number(body.id);
    const canonAEliminar = await prisma.canones.findUnique({
      where: { id },
    });

    await prisma.canones.delete({
      where: { id },
    });

    // Reordenar para cerrar la secuencia en la ubicación
    if (canonAEliminar) {
      await reordenarCanones(canonAEliminar.ubicacionId);
    }

    return Response.json({ message: "Cañón eliminado correctamente" });
  } catch {
    return Response.json(
      { message: "Error al eliminar el cañón" },
      { status: 500 }
    );
  }
}
