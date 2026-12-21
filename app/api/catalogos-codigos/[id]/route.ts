import prisma from "@/lib/prisma";
import { exigirRol } from "@/lib/sesion";
import { datosCatalogo, errorPrisma, idDeRuta } from "@/lib/catalogos";

type Ctx = { params: Promise<{ id: string }> };

// Catálogo con todos sus códigos (pieza, modelo, SKU Poliway)
export async function GET(_request: Request, { params }: Ctx) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const id = idDeRuta((await params).id);
  if (!id) return Response.json({ message: "Catálogo no válido" }, { status: 400 });
  const catalogo = await prisma.catalogoCodigos.findUnique({
    where: { id },
    include: {
      _count: { select: { ordenes: true } },
      codigos: {
        include: {
          pieza: {
            select: { id: true, nombre: true, codigoParte: true, itemNumero: true, activo: true, modelo: { select: { id: true, nombre: true } } },
          },
        },
        orderBy: [{ pieza: { modelo: { nombre: "asc" } } }, { pieza: { itemNumero: { sort: "asc", nulls: "last" } } }],
      },
    },
  });
  if (!catalogo) return Response.json({ message: "El catálogo no existe" }, { status: 404 });
  return Response.json(catalogo);
}

export async function PUT(request: Request, { params }: Ctx) {
  const { error } = await exigirRol(["admin"], "Solo un administrador puede editar catálogos de códigos");
  if (error) return error;
  const id = idDeRuta((await params).id);
  if (!id) return Response.json({ message: "Catálogo no válido" }, { status: 400 });
  const datos = datosCatalogo(await request.json().catch(() => null));
  if ("error" in datos) return datos.error;
  if (datos.nombre !== undefined && !datos.nombre) {
    return Response.json({ message: "El nombre no puede quedar vacío" }, { status: 400 });
  }
  try {
    return Response.json(await prisma.catalogoCodigos.update({ where: { id }, data: datos }));
  } catch (e) {
    return errorPrisma(e, "No se pudo guardar el catálogo");
  }
}

// Borra el catálogo y sus códigos; si ya tiene órdenes, solo se puede desactivar
export async function DELETE(_request: Request, { params }: Ctx) {
  const { error } = await exigirRol(["admin"], "Solo un administrador puede borrar catálogos de códigos");
  if (error) return error;
  const id = idDeRuta((await params).id);
  if (!id) return Response.json({ message: "Catálogo no válido" }, { status: 400 });
  const ordenes = await prisma.ordenCompra.count({ where: { catalogoClienteId: id } });
  if (ordenes > 0) {
    return Response.json(
      { message: `El catálogo se usa en ${ordenes === 1 ? "1 orden" : `${ordenes} órdenes`} de compra: desactívalo en su lugar` },
      { status: 409 },
    );
  }
  try {
    await prisma.catalogoCodigos.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch (e) {
    return errorPrisma(e, "No se pudo borrar el catálogo");
  }
}
