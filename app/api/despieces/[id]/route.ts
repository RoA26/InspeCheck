import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";
import {
  MAX_BYTES_PLANO,
  borrarArchivo,
  detectarImagen,
  dimensionesImagen,
  guardarArchivo,
} from "@/lib/almacenamiento";
import { planoAJson } from "@/lib/despiece-db";

type Params = { params: Promise<{ id: string }> };

const incluir = { marcadores: { orderBy: { id: "asc" as const } } };

// Borra el archivo solo si ningún otro plano lo usa (los planos heredados pueden compartirlo)
async function soltarArchivo(ruta: string, planoId: number) {
  const otros = await prisma.despiece.count({ where: { archivo: ruta, id: { not: planoId } } });
  if (otros === 0) await borrarArchivo(ruta);
}

/**
 * PUT: con JSON cambia nombre, orden y/o globos del plano
 *   { nombre?, orden?, marcadores?: [{ piezaId, x, y }] }  (los globos se reemplazan)
 * con multipart (campo archivo) reemplaza la imagen y conserva los globos.
 */
export async function PUT(request: Request, { params }: Params) {
  if (!(await esAdmin())) return soloAdmin();
  const id = Number((await params).id);
  try {
    const plano = await prisma.despiece.findUnique({ where: { id } });
    if (!plano) return Response.json({ message: "El plano no existe" }, { status: 404 });

    if ((request.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
      const archivo = (await request.formData()).get("archivo");
      if (!(archivo instanceof File) || archivo.size === 0) {
        return Response.json({ message: "Selecciona la imagen del plano" }, { status: 400 });
      }
      if (archivo.size > MAX_BYTES_PLANO) {
        return Response.json({ message: "El plano no puede pasar de 10 MB" }, { status: 413 });
      }
      const datos = Buffer.from(await archivo.arrayBuffer());
      const tipo = detectarImagen(datos);
      const medidas = tipo && dimensionesImagen(datos, tipo.mime);
      if (!tipo || !medidas) {
        return Response.json({ message: "El plano debe ser PNG, JPG o SVG con tamaño legible" }, { status: 415 });
      }
      const ruta = await guardarArchivo(`despieces/${plano.modeloId}`, tipo.ext, datos);
      const actualizado = await prisma.despiece.update({
        where: { id },
        data: { archivo: ruta, mime: tipo.mime, ancho: medidas.ancho, alto: medidas.alto },
        include: incluir,
      });
      await soltarArchivo(plano.archivo, id);
      return Response.json(planoAJson(actualizado));
    }

    const body = await request.json();
    const data: { nombre?: string; orden?: number } = {};
    if (body.nombre !== undefined) {
      const nombre = String(body.nombre).trim();
      if (!nombre) return Response.json({ message: "El plano necesita un nombre" }, { status: 400 });
      data.nombre = nombre;
    }
    if (body.orden !== undefined && Number.isInteger(Number(body.orden))) data.orden = Number(body.orden);

    let marcadores: { piezaId: number; x: number; y: number }[] | null = null;
    if (body.marcadores !== undefined) {
      if (!Array.isArray(body.marcadores)) {
        return Response.json({ message: "Formato de globos inválido" }, { status: 400 });
      }
      const acotar = (v: unknown) => Math.round(Math.min(100, Math.max(0, Number(v))) * 100) / 100;
      marcadores = body.marcadores.map((m: Record<string, unknown>) => ({
        piezaId: Number(m.piezaId),
        x: acotar(m.x),
        y: acotar(m.y),
      }));
      if (marcadores!.some((m) => !Number.isInteger(m.piezaId) || Number.isNaN(m.x) || Number.isNaN(m.y))) {
        return Response.json({ message: "Hay globos con datos inválidos" }, { status: 400 });
      }
      const ids = [...new Set(marcadores!.map((m) => m.piezaId))];
      const delModelo = await prisma.piezas.count({ where: { id: { in: ids }, modeloId: plano.modeloId } });
      if (delModelo !== ids.length) {
        return Response.json({ message: "Algún globo apunta a una pieza de otro modelo" }, { status: 400 });
      }
    }

    const actualizado = await prisma.$transaction(async (tx) => {
      if (marcadores) {
        await tx.despieceMarcador.deleteMany({ where: { despieceId: id } });
        await tx.despieceMarcador.createMany({
          data: marcadores.map((m) => ({ ...m, despieceId: id, modeloId: plano.modeloId })),
        });
      }
      return tx.despiece.update({ where: { id }, data, include: incluir });
    });
    return Response.json(planoAJson(actualizado));
  } catch {
    return Response.json({ message: "Error al guardar el plano" }, { status: 500 });
  }
}

// DELETE: borra el plano, sus globos y la imagen
export async function DELETE(_request: Request, { params }: Params) {
  if (!(await esAdmin())) return soloAdmin();
  const id = Number((await params).id);
  try {
    const plano = await prisma.despiece.findUnique({ where: { id } });
    if (!plano) return Response.json({ message: "El plano no existe" }, { status: 404 });
    await prisma.despiece.delete({ where: { id } });
    await soltarArchivo(plano.archivo, id);
    return Response.json({ message: "Plano eliminado" });
  } catch {
    return Response.json({ message: "Error al eliminar el plano" }, { status: 500 });
  }
}
