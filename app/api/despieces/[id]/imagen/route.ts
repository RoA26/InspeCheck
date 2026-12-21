import prisma from "@/lib/prisma";
import { cabecerasArchivo, leerArchivo } from "@/lib/almacenamiento";
import { sesionValida, sinSesion } from "@/lib/despiece-db";

type Params = { params: Promise<{ id: string }> };

// GET: imagen del plano. La URL lleva ?v=<fecha> para poder guardarla en caché sin vencimiento.
export async function GET(request: Request, { params }: Params) {
  if (!(await sesionValida())) return sinSesion();
  const id = Number((await params).id);
  const plano = Number.isInteger(id)
    ? await prisma.despiece.findUnique({ where: { id }, select: { archivo: true, mime: true } })
    : null;
  if (!plano) return Response.json({ message: "El plano no existe" }, { status: 404 });

  const datos = await leerArchivo(plano.archivo);
  if (!datos) {
    return Response.json(
      { message: "Falta el archivo del plano en el servidor; vuelve a subirlo desde la configuración del modelo" },
      { status: 404 }
    );
  }
  const versionada = new URL(request.url).searchParams.has("v");
  return new Response(new Uint8Array(datos), { headers: cabecerasArchivo(plano.mime, versionada) });
}
