import prisma from "@/lib/prisma";
import {
  EQUIPO_EN_RECORRIDO,
  EQUIPO_RESUELTO,
  ESTADO_JORNADA,
  ESTADOS_ABIERTOS,
  JORNADA_PARA_INSPECCION,
  equiposSinResolver,
  fechaHoyBogota,
  jornadaCerrada,
  jornadaDeSesion,
  noAutorizado,
  sesion,
} from "@/lib/jornadas";

// Jornadas en progreso o pausadas: las propias, o las de todos si es admin
async function jornadasAbiertas(usuarioId: number | null) {
  const jornadas = await prisma.jornadasInspeccion.findMany({
    where: { estado: { in: ESTADOS_ABIERTOS }, ...(usuarioId != null ? { usuarioId } : {}) },
    include: {
      ...JORNADA_PARA_INSPECCION,
      equipoActual: { select: { id: true, codigo: true } },
      // Equipos resueltos: completos o marcados «no aplica»
      _count: { select: { inspecciones: { where: EQUIPO_RESUELTO } } },
    },
    orderBy: { updatedAt: "desc" },
  });
  // Equipos activos por ubicación: el total del recorrido
  const totales = await prisma.equipo.groupBy({
    by: ["ubicacionId"],
    where: {
      ubicacionId: { in: [...new Set(jornadas.map((j) => j.ubicacionId))] },
      ...EQUIPO_EN_RECORRIDO,
    },
    _count: { _all: true },
  });
  const totalPorUbicacion = new Map(totales.map((t) => [t.ubicacionId, t._count._all]));
  return jornadas.map(({ _count, ...j }) => ({
    ...j,
    equiposCompletos: _count.inspecciones,
    equiposTotal: totalPorUbicacion.get(j.ubicacionId) ?? 0,
  }));
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);

    if (url.searchParams.get("abiertas") === "1") {
      const s = await sesion();
      if (!s) return noAutorizado();
      return Response.json(await jornadasAbiertas(s.admin ? null : s.id));
    }

    // Listado general de jornadas (historial de reportes)
    const jornadas = await prisma.jornadasInspeccion.findMany({
      include: {
        usuario: { select: { user: true } },
        canceladaPor: { select: { user: true } },
        ubicacion: { select: { nombre: true } },
        inspecciones: { select: { equipo: { select: { tipoEquipoId: true } } } },
      },
      orderBy: {
        fecha: "desc",
      },
    });

    // Tipos de equipo inspeccionados en cada jornada (para filtrar reportes por tipo)
    return Response.json(
      jornadas.map(({ inspecciones, ...jornada }) => ({
        ...jornada,
        tiposEquipoIds: [...new Set(inspecciones.map((i) => i.equipo.tipoEquipoId))],
      }))
    );
  } catch {
    return Response.json(
      { message: "Error al listar las jornadas" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const s = await sesion();
    if (!s) return noAutorizado();
    const body = await request.json();
    const ubicacionId = Number(body.ubicacionId);

    if (!Number.isInteger(ubicacionId)) {
      return Response.json(
        { message: "La ubicación es obligatoria" },
        { status: 400 }
      );
    }
    const ubicacion = await prisma.ubicaciones.findUnique({ where: { id: ubicacionId }, select: { activo: true } });
    if (!ubicacion?.activo) {
      return Response.json({ message: "La ubicación no existe o está inactiva" }, { status: 400 });
    }

    // Una sola jornada en progreso por técnico: la que tuviera abierta queda pausada
    const jornada = await prisma.$transaction(async (tx) => {
      await tx.jornadasInspeccion.updateMany({
        where: { usuarioId: s.id, estado: ESTADO_JORNADA.enProgreso },
        data: { estado: ESTADO_JORNADA.pausada },
      });
      return tx.jornadasInspeccion.create({
        data: {
          usuarioId: s.id,
          ubicacionId,
          fecha: fechaHoyBogota(),
          horaInicio: new Date(),
          estado: ESTADO_JORNADA.enProgreso,
        },
        include: JORNADA_PARA_INSPECCION,
      });
    });

    return Response.json(jornada, { status: 201 });
  } catch {
    return Response.json(
      { message: "Error al crear la jornada de inspección" },
      { status: 500 }
    );
  }
}

// Finalizar la jornada
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { jornada, error } = await jornadaDeSesion(Number(body.id), await sesion());
    if (error) return error;
    if (!ESTADOS_ABIERTOS.includes(jornada.estado)) return jornadaCerrada(jornada.estado);

    // Solo se cierra con todos los equipos del recorrido completos o marcados «no aplica»
    const faltan = await equiposSinResolver(jornada);
    if (faltan.length > 0) {
      const lista = faltan.slice(0, 5).map((e) => e.codigo).join(", ") + (faltan.length > 5 ? "…" : "");
      return Response.json(
        {
          message: `Falta${faltan.length === 1 ? "" : "n"} ${faltan.length} equipo${faltan.length === 1 ? "" : "s"} por inspeccionar o marcar «no aplica»: ${lista}`,
          faltan: faltan.map((e) => e.id),
        },
        { status: 409 }
      );
    }

    const actualizada = await prisma.jornadasInspeccion.update({
      where: { id: jornada.id },
      data: {
        estado: ESTADO_JORNADA.finalizada,
        horaFin: new Date(),
        observacionGeneral: body.observacionGeneral || null,
      },
    });

    return Response.json(actualizada);
  } catch {
    return Response.json(
      { message: "Error al finalizar la jornada de inspección" },
      { status: 500 }
    );
  }
}
