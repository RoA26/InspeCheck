import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";
import { sesionValida, sinSesion } from "@/lib/despiece-db";
import { ErrorLogo, MAX_LOGOS, borrarArchivosLogo, guardarImagenLogo, listarLogos, logoAJson } from "@/lib/logos";

// GET: logos de los documentos, en orden
export async function GET() {
  if (!(await sesionValida())) return sinSesion();
  try {
    return Response.json((await listarLogos()).map(logoAJson));
  } catch {
    return Response.json({ message: "Error al cargar los logos" }, { status: 500 });
  }
}

/** POST (multipart, solo admin): agrega un logo. Campos: archivo (PNG o SVG) y nombre. */
export async function POST(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  let guardado: Awaited<ReturnType<typeof guardarImagenLogo>> | null = null;
  try {
    const cuantos = await prisma.logo.count();
    if (cuantos >= MAX_LOGOS) {
      return Response.json({ message: `Puedes tener hasta ${MAX_LOGOS} logos; quita uno para agregar otro` }, { status: 409 });
    }
    const form = await request.formData();
    const archivo = form.get("archivo");
    if (!(archivo instanceof File)) return Response.json({ message: "Elige la imagen del logo" }, { status: 400 });
    const nombre = String(form.get("nombre") ?? "").trim().slice(0, 60) || `Logo ${cuantos + 1}`;

    guardado = await guardarImagenLogo(archivo);
    const logo = await prisma.logo.create({ data: { nombre, orden: cuantos, ...guardado } });
    return Response.json(logoAJson(logo), { status: 201 });
  } catch (error) {
    if (guardado) await borrarArchivosLogo(guardado);
    if (error instanceof ErrorLogo) return Response.json({ message: error.message }, { status: error.status });
    return Response.json({ message: "No se pudo guardar el logo" }, { status: 500 });
  }
}
