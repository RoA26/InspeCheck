import prisma from "@/lib/prisma";
import { INSPECCION_VALIDA } from "@/lib/jornadas";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const equipoId = Number(id);

    if (isNaN(equipoId)) {
      return NextResponse.json({ message: "ID de equipo inválido" }, { status: 400 });
    }

    // 1. Obtener todas las inspecciones para este equipo
    const inspections = await prisma.inspecciones.findMany({
      where: { equipoId, ...INSPECCION_VALIDA },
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

    // 2. Obtener todos los mantenimientos para este equipo
    const maintenances = await prisma.mantenimientos.findMany({
      where: { equipoId },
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

    // 3. Registros de hoja de vida, con sus ítems en falla y fallas marcadas
    const registrosHojaVida = await prisma.hojaVidaRegistro.findMany({
      where: { equipoId },
      include: {
        items: { where: { estado: "FALLA" }, include: { item: { select: { codigo: true, nombre: true } } } },
        fallas: { include: { falla: { select: { nombre: true } } } },
      },
      orderBy: { fecha: "desc" },
    });

    // 4. Formatear y consolidar en una sola línea de tiempo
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

    const hojaVidaTimeline = registrosHojaVida.map((r) => ({
      id: `hojaVida-${r.id}`,
      tipo: "hojaVida",
      fecha: r.fecha.toISOString(),
      usuario: r.inspector || r.tecnico || "Sin inspector",
      observacion: r.observaciones || "Registro de hoja de vida sin observaciones.",
      detalles: [
        ...r.fallas.map((f) => `Falla: ${f.falla.nombre}`),
        ...r.items.map(
          (i) => `${i.item.codigo} ${i.item.nombre}: FALLA${i.observacion ? ` (${i.observacion})` : ""}`
        ),
      ],
    }));

    // Combinar y ordenar por fecha descendente (más reciente primero)
    const timeline = [...inspTimeline, ...maintTimeline, ...hojaVidaTimeline].sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
    );

    return NextResponse.json(timeline);
  } catch (error: any) {
    console.error("Error timeline equipo:", error);
    return NextResponse.json(
      { message: "Error al obtener la línea de tiempo del equipo", error: error.message },
      { status: 500 }
    );
  }
}
