import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";
import {
  MAX_BYTES_PLANO,
  detectarImagen,
  dimensionesImagen,
  guardarArchivo,
} from "@/lib/almacenamiento";
import { cargarDespieceModelo, planoAJson, sesionValida, sinSesion } from "@/lib/despiece-db";

type Params = { params: Promise<{ id: string }> };

// GET: planos, piezas y vínculos ítem→pieza del modelo (?activas=1 para la inspección)
export async function GET(request: Request, { params }: Params) {
  if (!(await sesionValida())) return sinSesion();
  const modeloId = Number((await params).id);
  if (!Number.isInteger(modeloId)) {
    return Response.json({ message: "Modelo no válido" }, { status: 400 });
  }
  try {
    const soloActivas = new URL(request.url).searchParams.get("activas") === "1";
    const despiece = await cargarDespieceModelo(modeloId, soloActivas);
    if (!despiece) return Response.json({ message: "El modelo no existe" }, { status: 404 });
    return Response.json(despiece);
  } catch {
    return Response.json({ message: "Error al cargar el despiece" }, { status: 500 });
  }
}

/**
 * POST (multipart): sube un plano nuevo para el modelo.
 * Campos: archivo (PNG, JPG o SVG) y nombre.
 */
export async function POST(request: Request, { params }: Params) {
  if (!(await esAdmin())) return soloAdmin();
  const modeloId = Number((await params).id);
  try {
    const modelo = await prisma.modelos.findUnique({
      where: { id: modeloId },
      select: { id: true, _count: { select: { despieces: true } } },
    });
    if (!modelo) return Response.json({ message: "El modelo no existe" }, { status: 404 });

    const form = await request.formData();
    const archivo = form.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) {
      return Response.json({ message: "Selecciona la imagen del plano" }, { status: 400 });
    }
    if (archivo.size > MAX_BYTES_PLANO) {
      return Response.json({ message: "El plano no puede pasar de 10 MB" }, { status: 413 });
    }
    const datos = Buffer.from(await archivo.arrayBuffer());
    const tipo = detectarImagen(datos);
    if (!tipo) {
      return Response.json({ message: "El plano debe ser PNG, JPG o SVG" }, { status: 415 });
    }
    const medidas = dimensionesImagen(datos, tipo.mime);
    if (!medidas || medidas.ancho <= 0 || medidas.alto <= 0) {
      return Response.json(
        { message: "No se pudo leer el tamaño de la imagen (en un SVG, agrega width/height o viewBox)" },
        { status: 400 }
      );
    }

    const nombre = String(form.get("nombre") ?? "").trim() || `Vista ${modelo._count.despieces + 1}`;
    const ruta = await guardarArchivo(`despieces/${modeloId}`, tipo.ext, datos);
    const plano = await prisma.despiece.create({
      data: {
        modeloId,
        nombre,
        orden: modelo._count.despieces,
        archivo: ruta,
        mime: tipo.mime,
        ancho: medidas.ancho,
        alto: medidas.alto,
      },
      include: { marcadores: true },
    });
    return Response.json(planoAJson(plano), { status: 201 });
  } catch {
    return Response.json({ message: "Error al subir el plano" }, { status: 500 });
  }
}
