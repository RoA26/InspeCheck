import prisma from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { CATALOGO_CLIENTE_PREDETERMINADO, type EstadoCodigo } from "@/lib/codigos";
import { ESTADO_JORNADA } from "@/lib/jornadas";
import type { LineaOrden, OrdenCompraJson } from "@/lib/ordenes-tipos";

/**
 * Órdenes de compra: numeración, lectura de líneas (en vivo en borrador,
 * congeladas al emitir o anular) y sugerencia de líneas desde una jornada.
 * Solo piezas, códigos y cantidades: no hay precios.
 */

export const numeroOrden = (anio: number, secuencia: number) => `OC-${anio}-${String(secuencia).padStart(4, "0")}`;

// Todo lo que hace falta para mostrar, exportar o congelar una orden
export const INCLUIR_ORDEN = {
  catalogoCliente: { select: { id: true, nombre: true, tipo: true, activo: true } },
  ubicacion: { select: { id: true, nombre: true } },
  jornada: { select: { id: true, fecha: true, estado: true, ubicacion: { select: { nombre: true } } } },
  creadaPor: { select: { id: true, user: true } },
  emitidaPor: { select: { id: true, user: true } },
  anuladaPor: { select: { id: true, user: true } },
  lineas: {
    orderBy: [{ posicion: "asc" }, { id: "asc" }],
    include: {
      pieza: {
        select: {
          id: true,
          nombre: true,
          codigoParte: true,
          itemNumero: true,
          activo: true,
          modelo: { select: { nombre: true } },
          codigos: { select: { catalogoId: true, codigo: true, estado: true } },
        },
      },
    },
  },
} satisfies Prisma.OrdenCompraInclude;

type OrdenConTodo = Prisma.OrdenCompraGetPayload<{ include: typeof INCLUIR_ORDEN }>;

/** Datos vivos de la pieza para una línea: nombre, modelo, SKU y código del catálogo. */
function datosVivos(pieza: OrdenConTodo["lineas"][number]["pieza"], catalogoId: number) {
  const codigo = pieza.codigos.find((c) => c.catalogoId === catalogoId);
  return {
    nombrePieza: pieza.nombre,
    modeloNombre: pieza.modelo.nombre,
    itemNumero: pieza.itemNumero,
    skuPoliway: pieza.codigoParte,
    codigoCliente: codigo?.codigo ?? null,
    estadoCodigo: (codigo?.estado ?? null) as EstadoCodigo | null,
  };
}

export function ordenAJson(o: OrdenConTodo): OrdenCompraJson {
  const congelada = o.estado !== "BORRADOR";
  const lineas: LineaOrden[] = o.lineas.map((l, i) => {
    const datos = congelada
      ? {
          nombrePieza: l.nombrePieza ?? l.pieza.nombre,
          modeloNombre: l.modeloNombre ?? l.pieza.modelo.nombre,
          itemNumero: l.itemNumero,
          skuPoliway: l.skuPoliway,
          codigoCliente: l.codigoCliente,
          estadoCodigo: l.estadoCodigo,
        }
      : datosVivos(l.pieza, o.catalogoClienteId);
    return {
      id: l.id,
      item: i + 1,
      piezaId: l.piezaId,
      cantidad: l.cantidad,
      observacion: l.observacion,
      piezaActiva: l.pieza.activo,
      ...datos,
    };
  });
  return {
    id: o.id,
    numero: o.numero,
    fecha: o.fecha.toISOString(),
    estado: o.estado,
    congelada,
    catalogoCliente: o.catalogoCliente,
    ubicacion: o.ubicacion,
    jornada: o.jornada
      ? { id: o.jornada.id, fecha: o.jornada.fecha.toISOString(), estado: o.jornada.estado, ubicacion: o.jornada.ubicacion.nombre }
      : null,
    creadaPor: o.creadaPor,
    emitidaPor: o.emitidaPor,
    emitidaAt: o.emitidaAt?.toISOString() ?? null,
    anuladaPor: o.anuladaPor,
    anuladaAt: o.anuladaAt?.toISOString() ?? null,
    motivoAnulacion: o.motivoAnulacion,
    observacion: o.observacion,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    lineas,
    totalUnidades: lineas.reduce((s, l) => s + l.cantidad, 0),
  };
}

export async function cargarOrden(id: number) {
  const o = await prisma.ordenCompra.findUnique({ where: { id }, include: INCLUIR_ORDEN });
  return o ? ordenAJson(o) : null;
}

/** Copia en las líneas los datos que hoy tiene la pieza, para que la orden ya no cambie. */
export async function congelarLineas(tx: Prisma.TransactionClient, ordenId: number) {
  const o = await tx.ordenCompra.findUniqueOrThrow({ where: { id: ordenId }, include: INCLUIR_ORDEN });
  for (const l of o.lineas) {
    await tx.ordenCompraLinea.update({ where: { id: l.id }, data: datosVivos(l.pieza, o.catalogoClienteId) });
  }
}

/** Catálogo de cliente por defecto: "Argos (Martin)" si está activo; si no, el primero activo de tipo cliente. */
export async function catalogoPredeterminado(): Promise<number | null> {
  const argos = await prisma.catalogoCodigos.findFirst({
    where: { nombre: CATALOGO_CLIENTE_PREDETERMINADO, activo: true },
    select: { id: true },
  });
  if (argos) return argos.id;
  const otro = await prisma.catalogoCodigos.findFirst({
    where: { tipo: "CLIENTE", activo: true },
    orderBy: { nombre: "asc" },
    select: { id: true },
  });
  return otro?.id ?? null;
}

/**
 * Crea la orden con el siguiente número del año. Si dos órdenes se crean a la
 * vez y chocan en el número, reintenta.
 */
export async function crearOrdenNumerada(
  datos: Omit<Prisma.OrdenCompraUncheckedCreateInput, "numero" | "anio" | "secuencia" | "lineas">,
  lineas: LineaEntrada[],
) {
  const anio = new Date(datos.fecha as Date).getUTCFullYear();
  for (let intento = 0; intento < 5; intento++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const ultima = await tx.ordenCompra.aggregate({ where: { anio }, _max: { secuencia: true } });
        const secuencia = (ultima._max.secuencia ?? 0) + 1;
        return tx.ordenCompra.create({
          data: {
            ...datos,
            anio,
            secuencia,
            numero: numeroOrden(anio, secuencia),
            lineas: { create: lineas.map((l, i) => ({ ...l, posicion: i })) },
          },
          select: { id: true, numero: true },
        });
      });
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002" || intento === 4) throw e;
    }
  }
  throw new Error("No se pudo numerar la orden");
}

export type LineaEntrada = { piezaId: number; cantidad: number; observacion: string | null };

/**
 * Valida las líneas que manda el formulario: piezas que existen, cantidades
 * enteras > 0 y sin repetir pieza (si se repite, se suman).
 */
export async function leerLineas(crudas: unknown): Promise<{ lineas: LineaEntrada[] } | { error: string }> {
  if (!Array.isArray(crudas)) return { error: "Las líneas no son válidas" };
  const porPieza = new Map<number, LineaEntrada>();
  for (const c of crudas as Record<string, unknown>[]) {
    const piezaId = Number(c?.piezaId);
    const cantidad = Number(c?.cantidad);
    if (!Number.isInteger(piezaId)) return { error: "Hay una línea sin pieza" };
    if (!Number.isInteger(cantidad) || cantidad <= 0 || cantidad > 100000) {
      return { error: "Cada cantidad debe ser un número entero mayor que cero" };
    }
    const observacion = String(c?.observacion ?? "").trim().slice(0, 300) || null;
    const previa = porPieza.get(piezaId);
    if (previa) previa.cantidad += cantidad;
    else porPieza.set(piezaId, { piezaId, cantidad, observacion });
  }
  const lineas = [...porPieza.values()];
  if (lineas.length > 500) return { error: "Una orden admite hasta 500 líneas" };
  const existen = await prisma.piezas.count({ where: { id: { in: lineas.map((l) => l.piezaId) } } });
  if (existen !== lineas.length) return { error: "Alguna pieza de la orden ya no existe" };
  return { lineas };
}

/** Jornadas (no canceladas) que tienen piezas en falla en inspecciones completas. */
export async function jornadasConFallas() {
  const jornadas = await prisma.jornadasInspeccion.findMany({
    where: {
      estado: { not: ESTADO_JORNADA.cancelada },
      inspecciones: { some: { completa: true, piezasFalla: { some: {} } } },
    },
    orderBy: [{ fecha: "desc" }, { id: "desc" }],
    take: 100,
    select: {
      id: true,
      fecha: true,
      estado: true,
      ubicacion: { select: { id: true, nombre: true } },
      usuario: { select: { user: true } },
      inspecciones: { where: { completa: true }, select: { piezasFalla: { select: { piezaId: true } } } },
      _count: { select: { ordenes: true } },
    },
  });
  return jornadas.map((j) => ({
    id: j.id,
    fecha: j.fecha.toISOString(),
    estado: j.estado,
    ubicacion: j.ubicacion,
    usuario: j.usuario.user,
    piezas: new Set(j.inspecciones.flatMap((i) => i.piezasFalla.map((f) => f.piezaId))).size,
    ordenes: j._count.ordenes,
  }));
}

/**
 * Una línea por pieza con falla en la jornada. La cantidad es el número de
 * equipos (inspecciones) en que falló: si una pieza falla en dos ítems del
 * mismo equipo, cuenta una vez.
 */
export async function sugerenciaDesdeJornada(jornadaId: number, catalogoId: number | null) {
  const jornada = await prisma.jornadasInspeccion.findUnique({
    where: { id: jornadaId },
    select: { id: true, fecha: true, estado: true, ubicacion: { select: { id: true, nombre: true } } },
  });
  if (!jornada) return null;
  const fallas = await prisma.inspeccionPiezaFalla.findMany({
    where: { inspeccion: { jornadaId, completa: true, jornada: { estado: { not: ESTADO_JORNADA.cancelada } } } },
    select: {
      inspeccionId: true,
      inspeccion: { select: { equipo: { select: { codigo: true } } } },
      pieza: {
        select: {
          id: true,
          nombre: true,
          codigoParte: true,
          itemNumero: true,
          activo: true,
          modelo: { select: { nombre: true } },
          codigos: { where: catalogoId ? { catalogoId } : { id: -1 }, select: { codigo: true, estado: true } },
        },
      },
    },
  });

  const porPieza = new Map<number, { pieza: (typeof fallas)[number]["pieza"]; inspecciones: Set<number>; equipos: Set<string> }>();
  for (const f of fallas) {
    const g = porPieza.get(f.pieza.id) ?? { pieza: f.pieza, inspecciones: new Set(), equipos: new Set() };
    g.inspecciones.add(f.inspeccionId);
    g.equipos.add(f.inspeccion.equipo.codigo);
    porPieza.set(f.pieza.id, g);
  }
  const lineas = [...porPieza.values()]
    .sort(
      (a, b) =>
        a.pieza.modelo.nombre.localeCompare(b.pieza.modelo.nombre, "es") ||
        (a.pieza.itemNumero ?? 9999) - (b.pieza.itemNumero ?? 9999) ||
        a.pieza.nombre.localeCompare(b.pieza.nombre, "es"),
    )
    .map((g) => ({
      piezaId: g.pieza.id,
      cantidad: g.inspecciones.size,
      equipos: [...g.equipos].sort(),
      nombrePieza: g.pieza.nombre,
      modeloNombre: g.pieza.modelo.nombre,
      itemNumero: g.pieza.itemNumero,
      skuPoliway: g.pieza.codigoParte,
      codigoCliente: g.pieza.codigos[0]?.codigo ?? null,
      estadoCodigo: (g.pieza.codigos[0]?.estado ?? null) as EstadoCodigo | null,
      piezaActiva: g.pieza.activo,
    }));
  return {
    jornada: { id: jornada.id, fecha: jornada.fecha.toISOString(), estado: jornada.estado, ubicacion: jornada.ubicacion },
    lineas,
  };
}
