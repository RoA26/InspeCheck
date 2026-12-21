import { sesionValida, sinSesion } from "@/lib/despiece-db";
import { respuestaPdf } from "@/lib/pdf/documento";
import { ColaLlena } from "@/lib/cola";
import { ErrorFicha, fichaEquipo } from "@/lib/pdf/fichas";

type Params = { params: Promise<{ id: string }> };

// GET: ficha PDF del equipo (la del modelo más datos del equipo, fallas, inspecciones y mantenimientos)
export async function GET(_request: Request, { params }: Params) {
  if (!(await sesionValida())) return sinSesion();
  try {
    const { pdf, archivo } = await fichaEquipo(Number((await params).id));
    return respuestaPdf(pdf, archivo);
  } catch (error) {
    if (error instanceof ErrorFicha) return Response.json({ message: error.message }, { status: error.status });
    if (error instanceof ColaLlena) {
      return Response.json({ message: error.message }, { status: 503, headers: { "Retry-After": "10" } });
    }
    console.error("Error al generar la ficha del equipo:", error);
    return Response.json({ message: "No se pudo generar la ficha del equipo" }, { status: 500 });
  }
}
