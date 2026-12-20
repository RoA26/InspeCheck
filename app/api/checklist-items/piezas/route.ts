import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// GET: Obtener todos los mapeos actuales
export async function GET() {
  try {
    const mappings = await prisma.checklistItemPieza.findMany({
      include: {
        pieza: {
          select: {
            nombre: true,
            codigoParte: true,
            modelo: { select: { nombre: true } },
          },
        },
        item: {
          select: {
            nombre: true,
          },
        },
      },
    });
    return NextResponse.json(mappings);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al obtener mapeos de checklist-piezas: " + error.message },
      { status: 500 }
    );
  }
}

// POST: Actualizar los mapeos para un ítem del checklist
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { itemId, piezaIds } = body; // piezaIds es un array de numbers

    if (!itemId || !Array.isArray(piezaIds)) {
      return NextResponse.json(
        { message: "El itemId y un array de piezaIds son obligatorios." },
        { status: 400 }
      );
    }

    const res = await prisma.$transaction(async (tx) => {
      // 1. Eliminar mapeos existentes para este ítem
      await tx.checklistItemPieza.deleteMany({
        where: { itemId: Number(itemId) },
      });

      // 2. Insertar nuevos mapeos
      if (piezaIds.length > 0) {
        await tx.checklistItemPieza.createMany({
          data: piezaIds.map((pId: number) => ({
            itemId: Number(itemId),
            piezaId: Number(pId),
          })),
        });
      }

      return { success: true };
    });

    return NextResponse.json(res);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al actualizar mapeos: " + error.message },
      { status: 500 }
    );
  }
}
