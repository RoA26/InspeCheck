import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const canonId = Number(id);

    if (isNaN(canonId)) {
      return NextResponse.json({ message: "ID de cañón inválido" }, { status: 400 });
    }

    // 1. Obtener todas las inspecciones para este cañón
    const inspections = await prisma.inspecciones.findMany({
      where: { canonId },
      include: {
        jornada: {
          include: {
            usuario: { select: { user: true } },
          },
        },
        respuestas: {
          include: {
            item: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // 2. Obtener todos los mantenimientos para este cañón
    const maintenances = await prisma.mantenimientos.findMany({
      where: { canonId },
      include: {
        usuario: { select: { user: true } },
        detalles: {
          include: {
            pieza: true,
          },
        },
      },
      orderBy: { fecha: "desc" },
    });

    // 3. Formatear y consolidar en una sola línea de tiempo
    const inspTimeline = inspections.map((i) => ({
      id: `inspeccion-${i.id}`,
      tipo: "inspeccion",
      fecha: i.createdAt.toISOString(),
      usuario: i.jornada.usuario.user,
      observacion: i.observacion || "Inspección diaria rutinaria sin observaciones adicionales.",
      detalles: i.respuestas
        .filter((r) => {
          const est = r.estado.toLowerCase().trim();
          const critico = r.item.critico;
          if (critico) {
            return est === "si" || est === "malo" || est === "x" || est === "defectuoso";
          } else {
            return est === "no" || est === "malo" || est === "x" || est === "defectuoso";
          }
        })
        .map((r) => `${r.item.nombre}: ${r.estado.toUpperCase()}${r.observacion ? ` (${r.observacion})` : ""}`),
    }));

    const maintTimeline = maintenances.map((m) => ({
      id: `mantenimiento-${m.id}`,
      tipo: "mantenimiento",
      fecha: m.fecha.toISOString(),
      usuario: m.usuario.user,
      observacion: m.observacionGeneral || `Intervención de tipo: ${m.tipo.toUpperCase()}`,
      detalles: m.detalles.map(
        (d) =>
          `${d.pieza.nombre} (${d.pieza.codigoParte}) ➔ Acción: ${d.accion.toUpperCase()}${
            d.observacion ? ` - Nota: ${d.observacion}` : ""
          }`
      ),
    }));

    // Combinar y ordenar por fecha descendente (más reciente primero)
    const timeline = [...inspTimeline, ...maintTimeline].sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
    );

    return NextResponse.json(timeline);
  } catch (error: any) {
    console.error("Error timeline cañon:", error);
    return NextResponse.json(
      { message: "Error al obtener la línea de tiempo del cañón", error: error.message },
      { status: 500 }
    );
  }
}
