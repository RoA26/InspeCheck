import prisma from "@/lib/prisma";
import { cabecerasArchivo, leerArchivo } from "@/lib/almacenamiento";
import { sesionValida, sinSesion } from "@/lib/despiece-db";

type Params = { params: Promise<{ id: string }> };

// GET: imagen del logo (?png=1 para la copia de los documentos). ?v=<fecha> permite guardarla en caché.
export async function GET(request: Request, { params }: Params) {
  if (!(await sesionValida())) return sinSesion();
  const id = Number((await params).id);
  const logo = Number.isInteger(id) ? await prisma.logo.findUnique({ where: { id } }) : null;
  if (!logo) return Response.json({ message: "El logo no existe" }, { status: 404 });

  const url = new URL(request.url);
  const png = url.searchParams.get("png") === "1";
  const datos = await leerArchivo(png ? logo.archivoPng : logo.archivo);
  if (!datos) return Response.json({ message: "Falta la imagen del logo en el servidor; vuelve a subirla" }, { status: 404 });
  return new Response(new Uint8Array(datos), {
    headers: cabecerasArchivo(png ? "image/png" : logo.mime, url.searchParams.has("v")),
  });
}
