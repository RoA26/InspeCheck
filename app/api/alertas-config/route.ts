import { NextResponse } from "next/server";
import { equipoIdDeQuery } from "@/lib/params";
import prisma from "@/lib/prisma";

// GET: Listar configuraciones de alertas
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const equipoId = equipoIdDeQuery(url.searchParams);
    const itemId = url.searchParams.get("itemId");

    const where: any = {};
    if (equipoId) where.equipoId = Number(equipoId);
    if (itemId) where.itemId = Number(itemId);

    const configs = await prisma.alertasConfig.findMany({
      where,
      include: {
        equipo: {
          select: {
            id: true,
            codigo: true,
            modelo: { select: { nombre: true } },
            ubicacion: { select: { nombre: true } },
          },
        },
        item: {
          select: {
            id: true,
            nombre: true,
            tipo: true,
            critico: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(configs);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al listar configuraciones de alertas: " + error.message },
      { status: 500 }
    );
  }
}

// POST: Crear o actualizar (Upsert) una regla de alerta
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { itemId, valorFalla, critico, activo } = body;
    // "canonId": nombre anterior, por si llega una pestaña con la versión previa
    const equipoId = body.equipoId ?? body.canonId;

    if (!equipoId || !itemId || valorFalla === undefined) {
      return NextResponse.json(
        { message: "Los campos equipoId, itemId y valorFalla son obligatorios" },
        { status: 400 }
      );
    }

    const config = await prisma.alertasConfig.upsert({
      where: {
        equipoId_itemId: {
          equipoId: Number(equipoId),
          itemId: Number(itemId),
        },
      },
      update: {
        valorFalla: String(valorFalla),
        critico: critico ?? false,
        activo: activo ?? true,
      },
      create: {
        equipoId: Number(equipoId),
        itemId: Number(itemId),
        valorFalla: String(valorFalla),
        critico: critico ?? false,
        activo: activo ?? true,
      },
    });

    return NextResponse.json(config);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al guardar la regla de alerta: " + error.message },
      { status: 500 }
    );
  }
}

// DELETE: Eliminar una regla de alerta
export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "El ID de la regla es obligatorio" },
        { status: 400 }
      );
    }

    await prisma.alertasConfig.delete({
      where: {
        id: Number(id),
      },
    });

    return NextResponse.json({ message: "Regla de alerta eliminada correctamente" });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al eliminar la regla de alerta: " + error.message },
      { status: 500 }
    );
  }
}
