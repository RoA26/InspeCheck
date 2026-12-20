import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

// GET: Obtener mapeo de columnas para todos los items
export async function GET() {
  try {
    const mappings = await prisma.columnMapping.findMany({
      include: {
        item: true,
      },
    });
    return NextResponse.json(mappings);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al obtener mapeos de columnas: " + error.message },
      { status: 500 }
    );
  }
}

// POST: Crear o actualizar mapeo de columnas para un item
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { itemId, column } = body;

    if (!itemId || !column) {
      return NextResponse.json(
        { message: "El itemId y la columna son obligatorios" },
        { status: 400 }
      );
    }

    const mapping = await prisma.columnMapping.upsert({
      where: {
        itemId: Number(itemId),
      },
      update: {
        column: String(column).toUpperCase().trim(),
      },
      create: {
        itemId: Number(itemId),
        column: String(column).toUpperCase().trim(),
      },
    });

    return NextResponse.json(mapping);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al guardar mapeo de columnas: " + error.message },
      { status: 500 }
    );
  }
}

// DELETE: Eliminar mapeo de columnas para un item
export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    const itemId = url.searchParams.get("itemId");

    if (!itemId) {
      return NextResponse.json(
        { message: "El itemId es obligatorio" },
        { status: 400 }
      );
    }

    await prisma.columnMapping.delete({
      where: {
        itemId: Number(itemId),
      },
    });

    return NextResponse.json({ message: "Mapeo de columna eliminado correctamente" });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al eliminar mapeo de columna: " + error.message },
      { status: 500 }
    );
  }
}
