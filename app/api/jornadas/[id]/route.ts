import prisma from "@/lib/prisma";
import {
  ESTADO_JORNADA,
  ESTADOS_ABIERTOS,
  JORNADA_PARA_INSPECCION,
  jornadaCerrada,
  jornadaDeSesion,
  sesion,
} from "@/lib/jornadas";

/**
 * Cambia el estado de una jornada abierta. Acciones:
 * - pausar: guarda el equipo donde quedó y la deja pausada.
 * - continuar: la deja en progreso (pausa la otra que tuviera en progreso su técnico).
 * - cancelar: la deja cancelada con motivo opcional y quién la canceló.
 * El técnico solo puede tocar las suyas; el admin, las de cualquiera.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const s = await sesion();
    const { jornada, error } = await jornadaDeSesion(Number((await params).id), s);
    if (error) return error;
    if (!ESTADOS_ABIERTOS.includes(jornada.estado)) return jornadaCerrada(jornada.estado);

    const body = await request.json();
    const accion = String(body.accion ?? "");

    if (accion === "pausar") {
      let equipoActualId = jornada.equipoActualId;
      if (body.equipoActualId != null) {
        const equipo = await prisma.equipo.findFirst({
          where: { id: Number(body.equipoActualId), ubicacionId: jornada.ubicacionId },
          select: { id: true },
        });
        equipoActualId = equipo?.id ?? equipoActualId;
      }
      const r = await prisma.jornadasInspeccion.update({
        where: { id: jornada.id },
        data: { estado: ESTADO_JORNADA.pausada, equipoActualId },
        include: JORNADA_PARA_INSPECCION,
      });
      return Response.json(r);
    }

    if (accion === "continuar") {
      const r = await prisma.$transaction(async (tx) => {
        await tx.jornadasInspeccion.updateMany({
          where: { usuarioId: jornada.usuarioId, estado: ESTADO_JORNADA.enProgreso, id: { not: jornada.id } },
          data: { estado: ESTADO_JORNADA.pausada },
        });
        return tx.jornadasInspeccion.update({
          where: { id: jornada.id },
          data: { estado: ESTADO_JORNADA.enProgreso },
          include: JORNADA_PARA_INSPECCION,
        });
      });
      return Response.json(r);
    }

    if (accion === "cancelar") {
      const motivo = String(body.motivo ?? "").trim().slice(0, 500);
      const r = await prisma.jornadasInspeccion.update({
        where: { id: jornada.id },
        data: {
          estado: ESTADO_JORNADA.cancelada,
          horaFin: new Date(),
          motivoCancelacion: motivo || null,
          canceladaPorId: s!.id,
        },
        include: JORNADA_PARA_INSPECCION,
      });
      return Response.json(r);
    }

    return Response.json({ message: "Acción no válida" }, { status: 400 });
  } catch {
    return Response.json({ message: "Error al actualizar la jornada" }, { status: 500 });
  }
}
