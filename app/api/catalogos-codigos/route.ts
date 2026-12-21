import prisma from "@/lib/prisma";
import { exigirRol } from "@/lib/sesion";
import { esTipoCatalogo } from "@/lib/codigos";
import { datosCatalogo, errorPrisma } from "@/lib/catalogos";

// Catálogos de códigos con cuántos códigos tienen por estado. Cualquier sesión (las órdenes eligen catálogo).
export async function GET(request: Request) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const soloActivos = new URL(request.url).searchParams.get("activos") === "1";
  const catalogos = await prisma.catalogoCodigos.findMany({
    where: soloActivos ? { activo: true } : undefined,
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
    include: { _count: { select: { codigos: true, ordenes: true } } },
  });
  const porEstado = await prisma.piezaCodigo.groupBy({ by: ["catalogoId", "estado"], _count: { _all: true } });
  return Response.json(
    catalogos.map((c) => ({
      ...c,
      estados: Object.fromEntries(porEstado.filter((e) => e.catalogoId === c.id).map((e) => [e.estado, e._count._all])),
    })),
  );
}

export async function POST(request: Request) {
  const { error } = await exigirRol(["admin"], "Solo un administrador puede crear catálogos de códigos");
  if (error) return error;
  const datos = datosCatalogo(await request.json().catch(() => null));
  if ("error" in datos) return datos.error;
  if (!datos.nombre || !esTipoCatalogo(datos.tipo)) {
    return Response.json({ message: "El catálogo necesita nombre y tipo (cliente o proveedor)" }, { status: 400 });
  }
  try {
    const creado = await prisma.catalogoCodigos.create({
      data: { nombre: datos.nombre, tipo: datos.tipo, descripcion: datos.descripcion ?? null, activo: datos.activo ?? true },
    });
    return Response.json(creado, { status: 201 });
  } catch (e) {
    return errorPrisma(e, "No se pudo crear el catálogo");
  }
}
