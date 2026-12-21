import prisma from "@/lib/prisma";
import { exigirRol } from "@/lib/sesion";
import { idDeRuta } from "@/lib/catalogos";
import { esEstadoCodigo } from "@/lib/codigos";

type Ctx = { params: Promise<{ id: string }> };

const incluirCatalogo = { catalogo: { select: { id: true, nombre: true, tipo: true, activo: true } } } as const;

// Códigos de la pieza en cada catálogo
export async function GET(_request: Request, { params }: Ctx) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const piezaId = idDeRuta((await params).id);
  if (!piezaId) return Response.json({ message: "Pieza no válida" }, { status: 400 });
  const codigos = await prisma.piezaCodigo.findMany({
    where: { piezaId },
    include: incluirCatalogo,
    orderBy: { catalogo: { nombre: "asc" } },
  });
  return Response.json(codigos);
}

// Crea o cambia el código de la pieza en un catálogo
export async function PUT(request: Request, { params }: Ctx) {
  const { error } = await exigirRol(["admin"], "Solo un administrador puede editar los códigos de las piezas");
  if (error) return error;
  const piezaId = idDeRuta((await params).id);
  if (!piezaId) return Response.json({ message: "Pieza no válida" }, { status: 400 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const catalogoId = Number(body?.catalogoId);
  const codigo = String(body?.codigo ?? "").trim().slice(0, 80);
  const estado = body?.estado ?? "REVISAR";
  const nota = String(body?.nota ?? "").trim().slice(0, 500) || null;
  if (!Number.isInteger(catalogoId) || !codigo || !esEstadoCodigo(estado)) {
    return Response.json({ message: "Indica el catálogo, el código y un estado válido" }, { status: 400 });
  }
  const [pieza, catalogo] = await Promise.all([
    prisma.piezas.findUnique({ where: { id: piezaId }, select: { id: true } }),
    prisma.catalogoCodigos.findUnique({ where: { id: catalogoId }, select: { id: true } }),
  ]);
  if (!pieza) return Response.json({ message: "La pieza no existe" }, { status: 404 });
  if (!catalogo) return Response.json({ message: "El catálogo no existe" }, { status: 404 });

  const guardado = await prisma.piezaCodigo.upsert({
    where: { catalogoId_piezaId: { catalogoId, piezaId } },
    create: { piezaId, catalogoId, codigo, estado, nota },
    update: { codigo, estado, nota },
    include: incluirCatalogo,
  });
  return Response.json(guardado);
}

// Quita el código de la pieza en un catálogo (?catalogoId=)
export async function DELETE(request: Request, { params }: Ctx) {
  const { error } = await exigirRol(["admin"], "Solo un administrador puede editar los códigos de las piezas");
  if (error) return error;
  const piezaId = idDeRuta((await params).id);
  const catalogoId = Number(new URL(request.url).searchParams.get("catalogoId"));
  if (!piezaId || !Number.isInteger(catalogoId)) {
    return Response.json({ message: "Indica la pieza y el catálogo" }, { status: 400 });
  }
  await prisma.piezaCodigo.deleteMany({ where: { piezaId, catalogoId } });
  return Response.json({ ok: true });
}
