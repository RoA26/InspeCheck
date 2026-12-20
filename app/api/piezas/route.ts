import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const modeloId = url.searchParams.get("modeloId");

    const where: any = { activo: true };
    if (modeloId) {
      where.modeloId = Number(modeloId);
    }

    const piezas = await prisma.piezas.findMany({
      where,
      include: {
        modelo: { select: { nombre: true } },
      },
      orderBy: [
        { modeloId: "asc" },
        { itemNumero: "asc" },
        { nombre: "asc" },
      ],
    });

    return Response.json(piezas);
  } catch (error: any) {
    return Response.json(
      { message: "Error al obtener las piezas del catálogo", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { modeloId, nombre, codigoParte, itemNumero, duracionDias } = body;

    if (!modeloId || !nombre || !codigoParte) {
      return Response.json(
        { message: "El modelo, nombre y código de parte son obligatorios" },
        { status: 400 }
      );
    }

    const nuevaPieza = await prisma.piezas.create({
      data: {
        modeloId: Number(modeloId),
        nombre: nombre.trim(),
        codigoParte: codigoParte.trim(),
        itemNumero: itemNumero ? Number(itemNumero) : null,
        duracionDias: duracionDias ? Number(duracionDias) : null,
      },
    });

    return Response.json(nuevaPieza, { status: 201 });
  } catch (error: any) {
    return Response.json(
      { message: "Error al crear la pieza", error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, modeloId, nombre, codigoParte, itemNumero, duracionDias, activo } = body;

    if (!id) {
      return Response.json(
        { message: "El ID de la pieza es obligatorio" },
        { status: 400 }
      );
    }

    const datosActualizar: any = {};
    if (modeloId !== undefined) datosActualizar.modeloId = Number(modeloId);
    if (nombre !== undefined) datosActualizar.nombre = nombre.trim();
    if (codigoParte !== undefined) datosActualizar.codigoParte = codigoParte.trim();
    if (itemNumero !== undefined) datosActualizar.itemNumero = itemNumero ? Number(itemNumero) : null;
    if (duracionDias !== undefined) datosActualizar.duracionDias = duracionDias ? Number(duracionDias) : null;
    if (activo !== undefined) datosActualizar.activo = Boolean(activo);

    const piezaActualizada = await prisma.piezas.update({
      where: { id: Number(id) },
      data: datosActualizar,
    });

    return Response.json(piezaActualizada);
  } catch (error: any) {
    return Response.json(
      { message: "Error al actualizar la pieza", error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return Response.json(
        { message: "El ID de la pieza es obligatorio" },
        { status: 400 }
      );
    }

    // Hacemos un soft delete marcando activo = false
    const piezaDesactivada = await prisma.piezas.update({
      where: { id: Number(id) },
      data: { activo: false },
    });

    return Response.json({ message: "Pieza eliminada correctamente", pieza: piezaDesactivada });
  } catch (error: any) {
    return Response.json(
      { message: "Error al eliminar la pieza", error: error.message },
      { status: 500 }
    );
  }
}
