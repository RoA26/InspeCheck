import prisma from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { exigirRol, ROLES_ORDENES } from "@/lib/sesion";
import { fechaHoyBogota } from "@/lib/jornadas";
import { esEstadoOrden } from "@/lib/ordenes-tipos";
import { catalogoPredeterminado, crearOrdenNumerada, leerLineas } from "@/lib/ordenes";

const fechaDeTexto = (t: string | null) => (t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(`${t}T00:00:00.000Z`) : null);

// Lista de órdenes con filtros: ?estado=, ?desde=aaaa-mm-dd, ?hasta=, ?ubicacionId=
export async function GET(request: Request) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const q = new URL(request.url).searchParams;
  const where: Prisma.OrdenCompraWhereInput = {};
  const estado = q.get("estado");
  if (esEstadoOrden(estado)) where.estado = estado;
  const desde = fechaDeTexto(q.get("desde"));
  const hasta = fechaDeTexto(q.get("hasta"));
  if (desde || hasta) where.fecha = { ...(desde && { gte: desde }), ...(hasta && { lte: hasta }) };
  const ubicacionId = Number(q.get("ubicacionId"));
  if (Number.isInteger(ubicacionId) && ubicacionId > 0) where.ubicacionId = ubicacionId;

  const ordenes = await prisma.ordenCompra.findMany({
    where,
    orderBy: [{ fecha: "desc" }, { secuencia: "desc" }],
    take: 300,
    select: {
      id: true,
      numero: true,
      fecha: true,
      estado: true,
      observacion: true,
      catalogoCliente: { select: { nombre: true } },
      ubicacion: { select: { id: true, nombre: true } },
      jornadaId: true,
      creadaPor: { select: { user: true } },
      lineas: { select: { cantidad: true } },
    },
  });
  return Response.json(
    ordenes.map(({ lineas, ...o }) => ({
      ...o,
      lineas: lineas.length,
      unidades: lineas.reduce((s, l) => s + l.cantidad, 0),
    })),
  );
}

// Crea una orden en borrador (vacía, a mano o desde una jornada)
export async function POST(request: Request) {
  const { sesion, error } = await exigirRol(ROLES_ORDENES, "Solo administradores e ingenieros crean órdenes de compra");
  if (error) return error;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  const catalogoClienteId = body.catalogoClienteId ? Number(body.catalogoClienteId) : await catalogoPredeterminado();
  if (!catalogoClienteId) {
    return Response.json(
      { message: "Primero crea un catálogo de códigos de cliente (Configuración → Códigos de piezas)" },
      { status: 400 },
    );
  }
  const catalogo = await prisma.catalogoCodigos.findUnique({ where: { id: catalogoClienteId }, select: { activo: true } });
  if (!catalogo?.activo) return Response.json({ message: "El catálogo de códigos no existe o está inactivo" }, { status: 400 });

  let ubicacionId = body.ubicacionId ? Number(body.ubicacionId) : null;
  const jornadaId = body.jornadaId ? Number(body.jornadaId) : null;
  if (jornadaId) {
    const jornada = await prisma.jornadasInspeccion.findUnique({ where: { id: jornadaId }, select: { ubicacionId: true } });
    if (!jornada) return Response.json({ message: "La jornada no existe" }, { status: 400 });
    ubicacionId ??= jornada.ubicacionId;
  }
  if (ubicacionId && !(await prisma.ubicaciones.findUnique({ where: { id: ubicacionId }, select: { id: true } }))) {
    return Response.json({ message: "La ubicación no existe" }, { status: 400 });
  }

  const leidas = await leerLineas(body.lineas ?? []);
  if ("error" in leidas) return Response.json({ message: leidas.error }, { status: 400 });

  const fecha = fechaDeTexto(typeof body.fecha === "string" ? body.fecha : null) ?? fechaHoyBogota();
  const orden = await crearOrdenNumerada(
    {
      fecha,
      catalogoClienteId,
      ubicacionId,
      jornadaId,
      creadaPorId: sesion.id,
      observacion: String(body.observacion ?? "").trim().slice(0, 1000) || null,
    },
    leidas.lineas,
  );
  return Response.json(orden, { status: 201 });
}
