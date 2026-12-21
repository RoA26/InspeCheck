import { exigirRol } from "@/lib/sesion";
import { catalogoPredeterminado, jornadasConFallas, sugerenciaDesdeJornada } from "@/lib/ordenes";

/**
 * Sin ?jornadaId: jornadas con piezas en falla, para elegir el origen.
 * Con ?jornadaId (y ?catalogoId): una línea sugerida por pieza con falla.
 */
export async function GET(request: Request) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const q = new URL(request.url).searchParams;
  const jornadaId = Number(q.get("jornadaId"));
  if (!q.get("jornadaId")) return Response.json(await jornadasConFallas());
  if (!Number.isInteger(jornadaId)) return Response.json({ message: "Jornada no válida" }, { status: 400 });
  const catalogoId = Number(q.get("catalogoId")) || (await catalogoPredeterminado());
  const sugerencia = await sugerenciaDesdeJornada(jornadaId, catalogoId);
  if (!sugerencia) return Response.json({ message: "La jornada no existe" }, { status: 404 });
  return Response.json(sugerencia);
}
