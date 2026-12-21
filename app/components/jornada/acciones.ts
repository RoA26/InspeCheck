import { descartarJornada, sincronizar } from "@/lib/borradores";

export type JornadaInspeccion = {
  id: number;
  usuarioId: number;
  ubicacionId: number;
  estado: string;
  fecha: string;
  equipoActualId: number | null;
  ubicacion: { id: number; nombre: string };
  usuario: { id: number; user: string };
};

export type JornadaAbierta = JornadaInspeccion & {
  updatedAt: string;
  equipoActual: { id: number; codigo: string } | null;
  equiposCompletos: number;
  equiposTotal: number;
};

async function cambiarEstado(id: number, cuerpo: Record<string, unknown>): Promise<JornadaInspeccion> {
  let res: Response;
  try {
    res = await fetch(`/api/jornadas/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
  } catch {
    throw new Error("Sin conexión. Inténtalo de nuevo cuando vuelva la señal.");
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(datos.message || "No se pudo actualizar la jornada");
  return datos;
}

/** Envía lo pendiente; si no se puede, lanza el motivo. */
async function asegurarGuardado() {
  const r = await sincronizar();
  if (!r.ok) throw new Error(r.mensaje);
}

export async function pausarJornada(id: number, equipoActualId: number | null) {
  await asegurarGuardado();
  return cambiarEstado(id, { accion: "pausar", equipoActualId });
}

export function continuarJornada(id: number) {
  return cambiarEstado(id, { accion: "continuar" });
}

export async function cancelarJornada(id: number, motivo: string) {
  // Lo respondido se conserva en la jornada cancelada; si no hay señal, se cancela igual
  await sincronizar();
  const r = await cambiarEstado(id, { accion: "cancelar", motivo });
  descartarJornada(id);
  return r;
}

export async function listarJornadasAbiertas(): Promise<JornadaAbierta[]> {
  const res = await fetch("/api/jornadas?abiertas=1");
  if (!res.ok) throw new Error("No se pudieron cargar las jornadas abiertas");
  return res.json();
}

/** Cómo va cada equipo en la jornada; sin entrada, pendiente. */
export type EstadoEquipoJornada = "completa" | "borrador" | "na";

/** Estado de cada equipo según las inspecciones de la jornada. */
export function estadosDeInspecciones(
  inspecciones: { equipoId: number; completa: boolean; noAplica?: boolean; motivoNoAplica?: string | null }[]
) {
  const estados: Record<number, EstadoEquipoJornada> = {};
  const motivos: Record<number, string> = {};
  for (const i of inspecciones) {
    estados[i.equipoId] = i.noAplica ? "na" : i.completa ? "completa" : "borrador";
    if (i.noAplica) motivos[i.equipoId] = i.motivoNoAplica ?? "";
  }
  return { estados, motivos };
}

/** Equipos que faltan para poder finalizar: ni completos ni «no aplica». */
export function equiposFaltantes<T extends { id: number }>(equipos: T[], estados: Record<number, EstadoEquipoJornada>) {
  return equipos.filter((e) => estados[e.id] !== "completa" && estados[e.id] !== "na");
}

/**
 * Marca (con motivo) o desmarca un equipo como «no aplica». Antes envía lo
 * pendiente del dispositivo, para que un autoguardado viejo no le quite la
 * marca después. Devuelve cómo quedó el equipo.
 */
export async function marcarNoAplica(
  jornadaId: number,
  equipoId: number,
  motivo: string | null
): Promise<EstadoEquipoJornada | null> {
  await asegurarGuardado();
  let res: Response;
  try {
    res = await fetch("/api/inspecciones", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jornadaId, equipoId, noAplica: motivo !== null, motivo }),
    });
  } catch {
    throw new Error("Sin conexión. Inténtalo de nuevo cuando vuelva la señal.");
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(datos.message || "No se pudo marcar el equipo");
  return datos.estado === "pendiente" ? null : datos.estado;
}
