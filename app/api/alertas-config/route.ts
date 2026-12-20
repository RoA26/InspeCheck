import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// GET: Listar configuraciones de alertas
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const canonId = url.searchParams.get("canonId");
    const itemId = url.searchParams.get("itemId");

    const where: any = {};
    if (canonId) where.canonId = Number(canonId);
    if (itemId) where.itemId = Number(itemId);

    const configs = await prisma.alertasConfig.findMany({
      where,
      include: {
        canon: {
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
    const { canonId, itemId, valorFalla, critico, activo } = body;

    if (!canonId || !itemId || valorFalla === undefined) {
      return NextResponse.json(
        { message: "Los campos canonId, itemId y valorFalla son obligatorios" },
        { status: 400 }
      );
    }

    const config = await prisma.alertasConfig.upsert({
      where: {
        canonId_itemId: {
          canonId: Number(canonId),
          itemId: Number(itemId),
        },
      },
      update: {
        valorFalla: String(valorFalla),
        critico: critico ?? false,
        activo: activo ?? true,
      },
      create: {
        canonId: Number(canonId),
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
