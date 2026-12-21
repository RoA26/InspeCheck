import { esTipoCatalogo, type TipoCatalogo } from "@/lib/codigos";

type DatosCatalogo = { nombre?: string; tipo?: TipoCatalogo; descripcion?: string | null; activo?: boolean };

/** Lee los campos editables de un catálogo; solo los que vienen en el cuerpo. */
export function datosCatalogo(body: unknown): DatosCatalogo | { error: Response } {
  if (!body || typeof body !== "object") {
    return { error: Response.json({ message: "Cuerpo no válido" }, { status: 400 }) };
  }
  const b = body as Record<string, unknown>;
  const datos: DatosCatalogo = {};
  if (b.nombre !== undefined) datos.nombre = String(b.nombre).trim().slice(0, 120);
  if (b.tipo !== undefined) {
    if (!esTipoCatalogo(b.tipo)) return { error: Response.json({ message: "Tipo no válido" }, { status: 400 }) };
    datos.tipo = b.tipo;
  }
  if (b.descripcion !== undefined) datos.descripcion = String(b.descripcion ?? "").trim().slice(0, 500) || null;
  if (b.activo !== undefined) datos.activo = Boolean(b.activo);
  return datos;
}

/** Respuesta para los errores conocidos de Prisma (nombre repetido, no existe, en uso). */
export function errorPrisma(e: unknown, mensaje: string): Response {
  const code = (e as { code?: string })?.code;
  if (code === "P2002") return Response.json({ message: "Ya existe un catálogo con ese nombre" }, { status: 409 });
  if (code === "P2025") return Response.json({ message: "El catálogo no existe" }, { status: 404 });
  if (code === "P2003") return Response.json({ message: "El catálogo está en uso" }, { status: 409 });
  console.error(mensaje, e);
  return Response.json({ message: mensaje }, { status: 500 });
}

export const idDeRuta = (id: string) => {
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
};
