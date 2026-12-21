import prisma from "@/lib/prisma";
import { exigirRol, ROLES_ORDENES } from "@/lib/sesion";
import { idDeRuta } from "@/lib/catalogos";
import { cargarOrden, congelarLineas, crearOrdenNumerada, leerLineas } from "@/lib/ordenes";
import { fechaHoyBogota } from "@/lib/jornadas";

type Ctx = { params: Promise<{ id: string }> };
const SIN_PERMISO = "Solo administradores e ingenieros modifican órdenes de compra";

export async function GET(_request: Request, { params }: Ctx) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const id = idDeRuta((await params).id);
  if (!id) return Response.json({ message: "Orden no válida" }, { status: 400 });
  const orden = await cargarOrden(id);
  if (!orden) return Response.json({ message: "La orden no existe" }, { status: 404 });
  return Response.json(orden);
}

// Edita un borrador: encabezado y todas sus líneas
export async function PUT(request: Request, { params }: Ctx) {
  const { error } = await exigirRol(ROLES_ORDENES, SIN_PERMISO);
  if (error) return error;
  const id = idDeRuta((await params).id);
  if (!id) return Response.json({ message: "Orden no válida" }, { status: 400 });
  const actual = await prisma.ordenCompra.findUnique({ where: { id }, select: { estado: true, anio: true } });
  if (!actual) return Response.json({ message: "La orden no existe" }, { status: 404 });
  if (actual.estado !== "BORRADOR") {
    return Response.json({ message: "Solo se edita una orden en borrador" }, { status: 409 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const leidas = await leerLineas(body.lineas ?? []);
  if ("error" in leidas) return Response.json({ message: leidas.error }, { status: 400 });

  const datos: { catalogoClienteId?: number; ubicacionId?: number | null; observacion?: string | null; fecha?: Date } = {};
  if (body.catalogoClienteId !== undefined) {
    const catalogoClienteId = Number(body.catalogoClienteId);
    const cat = await prisma.catalogoCodigos.findUnique({ where: { id: catalogoClienteId }, select: { activo: true } });
    if (!cat?.activo) return Response.json({ message: "El catálogo de códigos no existe o está inactivo" }, { status: 400 });
    datos.catalogoClienteId = catalogoClienteId;
  }
  if (body.ubicacionId !== undefined) {
    const ubicacionId = body.ubicacionId ? Number(body.ubicacionId) : null;
    if (ubicacionId && !(await prisma.ubicaciones.findUnique({ where: { id: ubicacionId }, select: { id: true } }))) {
      return Response.json({ message: "La ubicación no existe" }, { status: 400 });
    }
    datos.ubicacionId = ubicacionId;
  }
  if (body.observacion !== undefined) datos.observacion = String(body.observacion ?? "").trim().slice(0, 1000) || null;
  if (typeof body.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.fecha)) {
    const fecha = new Date(`${body.fecha}T00:00:00.000Z`);
    // El número ya tiene el año: la fecha no puede salirse de él
    if (fecha.getUTCFullYear() !== actual.anio) {
      return Response.json({ message: `La fecha debe ser de ${actual.anio}, el año del número de la orden` }, { status: 400 });
    }
    datos.fecha = fecha;
  }

  await prisma.$transaction(async (tx) => {
    await tx.ordenCompra.update({ where: { id }, data: datos });
    await tx.ordenCompraLinea.deleteMany({ where: { ordenId: id } });
    await tx.ordenCompraLinea.createMany({ data: leidas.lineas.map((l, i) => ({ ...l, ordenId: id, posicion: i })) });
  });
  return Response.json(await cargarOrden(id));
}

/**
 * Acciones: emitir (congela las líneas), anular (con motivo; congela si era
 * borrador) y duplicar (nuevo borrador con las mismas líneas).
 */
export async function PATCH(request: Request, { params }: Ctx) {
  const { sesion, error } = await exigirRol(ROLES_ORDENES, SIN_PERMISO);
  if (error) return error;
  const id = idDeRuta((await params).id);
  if (!id) return Response.json({ message: "Orden no válida" }, { status: 400 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const orden = await prisma.ordenCompra.findUnique({
    where: { id },
    include: { lineas: { orderBy: [{ posicion: "asc" }, { id: "asc" }] } },
  });
  if (!orden) return Response.json({ message: "La orden no existe" }, { status: 404 });

  switch (body.accion) {
    case "emitir": {
      if (orden.estado !== "BORRADOR") return Response.json({ message: "Solo se emite una orden en borrador" }, { status: 409 });
      if (orden.lineas.length === 0) return Response.json({ message: "Agrega al menos una pieza antes de emitir" }, { status: 400 });
      await prisma.$transaction(async (tx) => {
        await congelarLineas(tx, id);
        await tx.ordenCompra.update({ where: { id }, data: { estado: "EMITIDA", emitidaAt: new Date(), emitidaPorId: sesion.id } });
      });
      return Response.json(await cargarOrden(id));
    }
    case "anular": {
      if (orden.estado === "ANULADA") return Response.json({ message: "La orden ya está anulada" }, { status: 409 });
      const motivo = String(body.motivo ?? "").trim().slice(0, 500);
      if (!motivo) return Response.json({ message: "Escribe el motivo de la anulación" }, { status: 400 });
      await prisma.$transaction(async (tx) => {
        if (orden.estado === "BORRADOR") await congelarLineas(tx, id);
        await tx.ordenCompra.update({
          where: { id },
          data: { estado: "ANULADA", anuladaAt: new Date(), anuladaPorId: sesion.id, motivoAnulacion: motivo },
        });
      });
      return Response.json(await cargarOrden(id));
    }
    case "duplicar": {
      const nueva = await crearOrdenNumerada(
        {
          fecha: fechaHoyBogota(),
          catalogoClienteId: orden.catalogoClienteId,
          ubicacionId: orden.ubicacionId,
          jornadaId: null,
          creadaPorId: sesion.id,
          observacion: orden.observacion,
        },
        orden.lineas.map((l) => ({ piezaId: l.piezaId, cantidad: l.cantidad, observacion: l.observacion })),
      );
      return Response.json(nueva, { status: 201 });
    }
    default:
      return Response.json({ message: "Acción no válida" }, { status: 400 });
  }
}
