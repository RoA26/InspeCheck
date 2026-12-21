import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

/**
 * PUT: ítems del checklist que revisan una pieza del modelo.
 * Body: { piezaId, itemIds: number[] }. Reemplaza los vínculos de esa pieza.
 */
export async function PUT(request: Request, { params }: Params) {
  if (!(await esAdmin())) return soloAdmin();
  const modeloId = Number((await params).id);
  try {
    const body = await request.json();
    const piezaId = Number(body.piezaId);
    const itemIds: number[] = Array.isArray(body.itemIds)
      ? [...new Set<number>(body.itemIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0))]
      : [];

    const pieza = await prisma.piezas.findFirst({ where: { id: piezaId, modeloId }, select: { id: true } });
    if (!pieza) {
      return Response.json({ message: "La pieza no es de este modelo" }, { status: 404 });
    }
    const existentes = await prisma.checklistItems.count({ where: { id: { in: itemIds } } });
    if (existentes !== itemIds.length) {
      return Response.json({ message: "Algún ítem del checklist no existe" }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.checklistItemPieza.deleteMany({ where: { piezaId } }),
      prisma.checklistItemPieza.createMany({ data: itemIds.map((itemId) => ({ itemId, piezaId })) }),
    ]);
    return Response.json({ piezaId, itemIds });
  } catch {
    return Response.json({ message: "Error al guardar los ítems de la pieza" }, { status: 500 });
  }
}
