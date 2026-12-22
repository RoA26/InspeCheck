import prisma from "@/lib/prisma";
import { noAutorizado, type Sesion } from "@/lib/sesion";

export { sesion, noAutorizado, type Sesion } from "@/lib/sesion";

/** Estados de una jornada (la base los restringe con un CHECK). */
export const ESTADO_JORNADA = {
  enProgreso: "en_progreso",
  pausada: "pausada",
  finalizada: "finalizado",
  cancelada: "cancelada",
} as const;

/** Jornadas que se pueden retomar, pausar o cancelar. */
export const ESTADOS_ABIERTOS: string[] = [ESTADO_JORNADA.enProgreso, ESTADO_JORNADA.pausada];

/**
 * Inspecciones que cuentan en el dashboard, el historial del equipo y los
 * informes: guardadas completas y de jornadas no canceladas.
 */
export const INSPECCION_VALIDA = {
  completa: true,
  jornada: { estado: { not: ESTADO_JORNADA.cancelada } },
};

/** Equipos que entran en el recorrido de una ubicación: todos menos los inactivos. */
export const EQUIPO_EN_RECORRIDO = { NOT: { estado: { equals: "inactivo", mode: "insensitive" as const } } };

/** Inspección que ya resuelve el equipo en su jornada: completa o marcada «no aplica». */
export const EQUIPO_RESUELTO = { OR: [{ completa: true }, { noAplica: true }] };

/** Equipos del recorrido de la jornada que todavía no están completos ni marcados «no aplica». */
export async function equiposSinResolver(jornada: { id: number; ubicacionId: number }) {
  return prisma.equipo.findMany({
    where: {
      ubicacionId: jornada.ubicacionId,
      ...EQUIPO_EN_RECORRIDO,
      inspecciones: { none: { jornadaId: jornada.id, ...EQUIPO_RESUELTO } },
    },
    select: { id: true, codigo: true },
    orderBy: [{ orden: "asc" }, { codigo: "asc" }],
  });
}

// Lo que necesita la pantalla de inspección para abrir una jornada
export const JORNADA_PARA_INSPECCION = {
  ubicacion: { select: { id: true, nombre: true } },
  usuario: { select: { id: true, user: true } },
} as const;

/**
 * La jornada si la sesión puede trabajar en ella (es suya o es admin);
 * si no, la respuesta de error lista para devolver.
 */
export async function jornadaDeSesion(jornadaId: number, s: Sesion | null) {
  if (!s) return { error: noAutorizado() };
  if (!Number.isInteger(jornadaId)) {
    return { error: Response.json({ message: "Jornada no válida" }, { status: 400 }) };
  }
  const jornada = await prisma.jornadasInspeccion.findUnique({ where: { id: jornadaId } });
  if (!jornada) return { error: Response.json({ message: "La jornada no existe" }, { status: 404 }) };
  if (jornada.usuarioId !== s.id && !s.admin) {
    return { error: Response.json({ message: "Esta jornada es de otro técnico" }, { status: 403 }) };
  }
  return { jornada };
}

export function jornadaCerrada(estado: string) {
  const texto = estado === ESTADO_JORNADA.cancelada ? "fue cancelada" : "ya se finalizó";
  return Response.json({ message: `La jornada ${texto}; ya no admite cambios`, estado }, { status: 409 });
}

/** Fecha de hoy en Bogotá, como la guarda la columna date. */
export function fechaHoyBogota() {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const v = (t: string) => partes.find((p) => p.type === t)?.value;
  return new Date(`${v("year")}-${v("month")}-${v("day")}T00:00:00.000Z`);
}
