import { sesionValida, sinSesion } from "@/lib/despiece-db";
import { respuestaPdf } from "@/lib/pdf/documento";
import { ColaLlena } from "@/lib/cola";
import { ErrorFicha, fichaModelo } from "@/lib/pdf/fichas";

type Params = { params: Promise<{ id: string }> };

// GET: ficha PDF del modelo (logos, datos, piezas con sus códigos y planos), para verla en el navegador
export async function GET(_request: Request, { params }: Params) {
  if (!(await sesionValida())) return sinSesion();
  try {
    const { pdf, archivo } = await fichaModelo(Number((await params).id));
    return respuestaPdf(pdf, archivo);
  } catch (error) {
    if (error instanceof ErrorFicha) return Response.json({ message: error.message }, { status: error.status });
    if (error instanceof ColaLlena) {
      return Response.json({ message: error.message }, { status: 503, headers: { "Retry-After": "10" } });
    }
    console.error("Error al generar la ficha del modelo:", error);
    return Response.json({ message: "No se pudo generar la ficha del modelo" }, { status: 500 });
  }
}
