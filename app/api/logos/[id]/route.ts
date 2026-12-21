import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";
import { ErrorLogo, borrarArchivosLogo, guardarImagenLogo, logoAJson, renumerarLogos } from "@/lib/logos";

type Params = { params: Promise<{ id: string }> };

async function buscar(params: Params["params"]) {
  const id = Number((await params).id);
  return Number.isInteger(id) ? prisma.logo.findUnique({ where: { id } }) : null;
}

/**
 * PUT (solo admin): cambia el nombre y/o la imagen del logo («Cambiar logo»).
 * Multipart con nombre y, opcional, archivo; o JSON con { nombre }.
 */
export async function PUT(request: Request, { params }: Params) {
  if (!(await esAdmin())) return soloAdmin();
  let guardado: Awaited<ReturnType<typeof guardarImagenLogo>> | null = null;
  try {
    const logo = await buscar(params);
    if (!logo) return Response.json({ message: "El logo no existe" }, { status: 404 });

    let nombre: string | undefined;
    let archivo: File | null = null;
    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await request.formData();
      if (form.has("nombre")) nombre = String(form.get("nombre"));
      const a = form.get("archivo");
      if (a instanceof File) archivo = a;
    } else {
      const body = (await request.json().catch(() => ({}))) as { nombre?: unknown };
      if (typeof body.nombre === "string") nombre = body.nombre;
    }
    if (nombre !== undefined) {
      nombre = nombre.trim().slice(0, 60);
      if (!nombre) return Response.json({ message: "Escribe un nombre para el logo" }, { status: 400 });
    }

    if (archivo) guardado = await guardarImagenLogo(archivo);
    const actualizado = await prisma.logo.update({
      where: { id: logo.id },
      data: { ...(nombre !== undefined ? { nombre } : {}), ...(guardado ?? {}) },
    });
    // La imagen anterior ya no se usa
    if (guardado) await borrarArchivosLogo(logo);
    return Response.json(logoAJson(actualizado));
  } catch (error) {
    if (guardado) await borrarArchivosLogo(guardado);
    if (error instanceof ErrorLogo) return Response.json({ message: error.message }, { status: error.status });
    return Response.json({ message: "No se pudo actualizar el logo" }, { status: 500 });
  }
}

// DELETE (solo admin): «Quitar logo». Borra la fila y sus archivos.
export async function DELETE(_request: Request, { params }: Params) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const logo = await buscar(params);
    if (!logo) return Response.json({ message: "El logo no existe" }, { status: 404 });
    await prisma.logo.delete({ where: { id: logo.id } });
    await borrarArchivosLogo(logo);
    await renumerarLogos();
    return Response.json({ message: "Logo quitado" });
  } catch {
    return Response.json({ message: "No se pudo quitar el logo" }, { status: 500 });
  }
}
