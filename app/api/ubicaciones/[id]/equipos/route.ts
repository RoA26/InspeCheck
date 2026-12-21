import prisma from "@/lib/prisma";
import { INSPECCION_VALIDA, noAutorizado, sesion } from "@/lib/jornadas";

/**
 * Equipos de una ubicación, en el orden del recorrido, con la fecha de su
 * última inspección válida (completa y de una jornada no cancelada).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await sesion())) return noAutorizado();
    const id = Number((await params).id);
    if (!Number.isInteger(id)) return Response.json({ message: "Ubicación no válida" }, { status: 400 });

    const equipos = await prisma.equipo.findMany({
      where: { ubicacionId: id },
      select: {
        id: true,
        codigo: true,
        serie: true,
        estado: true,
        orden: true,
        modelo: { select: { nombre: true } },
        tipoEquipo: { select: { nombre: true } },
        inspecciones: {
          where: INSPECCION_VALIDA,
          select: { jornada: { select: { fecha: true } } },
          orderBy: [{ jornada: { fecha: "desc" } }, { horaFin: "desc" }],
          take: 1,
        },
      },
      orderBy: [{ orden: "asc" }, { codigo: "asc" }],
    });

    return Response.json(
      equipos.map(({ inspecciones, ...e }) => ({
        ...e,
        ultimaInspeccion: inspecciones[0]?.jornada.fecha ?? null,
      }))
    );
  } catch {
    return Response.json({ message: "Error al listar los equipos de la ubicación" }, { status: 500 });
  }
}
