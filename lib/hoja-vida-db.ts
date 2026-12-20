import prisma from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import {
  ESTADOS_ITEM,
  incluirPlantilla,
  plantillaAJson,
  type EstadoItem,
  type Plantilla,
  type RegistroHojaVida,
} from "@/lib/hoja-vida";

export const incluirRegistro = {
  items: true,
  campos: true,
  fallas: true,
} satisfies Prisma.HojaVidaRegistroInclude;

type RegistroDb = Prisma.HojaVidaRegistroGetPayload<{ include: typeof incluirRegistro }>;

export function registroAJson(r: RegistroDb): RegistroHojaVida {
  return {
    id: r.id,
    fecha: r.fecha.toISOString(),
    hrsOperacion: r.hrsOperacion,
    inspector: r.inspector,
    turno: r.turno,
    planta: r.planta,
    observaciones: r.observaciones,
    tecnico: r.tecnico,
    firma: r.firma,
    hora: r.hora ? r.hora.toISOString() : null,
    codigoEquipo: r.codigoEquipo,
    modelo: r.modelo,
    ubicacion: r.ubicacion,
    items: r.items.map((i) => ({ itemId: i.itemId, estado: i.estado, observacion: i.observacion })),
    campos: r.campos.map((c) => ({ campoId: c.campoId, valor: c.valor })),
    fallas: r.fallas.map((f) => f.fallaId),
  };
}

// Equipo con su tipo, modelo, ubicación y la plantilla del tipo (o null)
export async function cargarEquipoConPlantilla(equipoId: number) {
  const equipo = await prisma.equipo.findUnique({
    where: { id: equipoId },
    include: {
      modelo: { select: { nombre: true } },
      ubicacion: { select: { nombre: true } },
      tipoEquipo: {
        select: {
          id: true,
          nombre: true,
          plantillaHojaVida: { include: incluirPlantilla },
        },
      },
    },
  });
  if (!equipo) return null;
  const plantillaDb = equipo.tipoEquipo.plantillaHojaVida;
  return {
    equipo: {
      id: equipo.id,
      codigo: equipo.codigo,
      modelo: equipo.modelo.nombre,
      ubicacion: equipo.ubicacion.nombre,
      tipoEquipo: { id: equipo.tipoEquipo.id, nombre: equipo.tipoEquipo.nombre },
    },
    plantilla: plantillaDb ? plantillaAJson(plantillaDb) : null,
  };
}

const texto = (v: unknown) => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};

const fechaValida = (v: unknown) => {
  if (!v) return null;
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? null : d;
};

export class ErrorValidacion extends Error {}

/**
 * Valida el cuerpo de un registro contra la plantilla del tipo del equipo y
 * devuelve los datos listos para Prisma. Descarta ítems, campos y fallas que
 * no pertenecen a la plantilla.
 */
export function datosRegistro(body: Record<string, unknown>, plantilla: Plantilla) {
  const fecha = fechaValida(body.fecha);
  if (!fecha) throw new ErrorValidacion("La fecha del registro no es válida");

  const hrs = body.hrsOperacion;
  let hrsOperacion: number | null = null;
  if (hrs !== null && hrs !== undefined && hrs !== "") {
    hrsOperacion = Number(hrs);
    if (!Number.isInteger(hrsOperacion) || hrsOperacion < 0) {
      throw new ErrorValidacion("Las horas de operación deben ser un número entero positivo");
    }
  }

  const itemIds = new Set(plantilla.secciones.flatMap((s) => s.items.map((i) => i.id)));
  const campos = new Map(plantilla.campos.map((c) => [c.id, c]));
  const fallaIds = new Set(plantilla.fallas.map((f) => f.id));

  const items = (Array.isArray(body.items) ? body.items : [])
    .map((i: Record<string, unknown>) => ({
      itemId: Number(i?.itemId),
      estado: ESTADOS_ITEM.includes(i?.estado as EstadoItem) ? (i.estado as EstadoItem) : null,
      observacion: texto(i?.observacion),
    }))
    .filter((i) => itemIds.has(i.itemId) && (i.estado || i.observacion));

  const valores = (Array.isArray(body.campos) ? body.campos : [])
    .map((c: Record<string, unknown>) => ({ campoId: Number(c?.campoId), valor: texto(c?.valor) }))
    .filter((c): c is { campoId: number; valor: string } => campos.has(c.campoId) && c.valor !== null);
  for (const v of valores) {
    if (campos.get(v.campoId)?.tipo === "numero" && isNaN(Number(v.valor.replace(",", ".")))) {
      throw new ErrorValidacion(`"${campos.get(v.campoId)?.nombre}" debe ser un número`);
    }
  }

  const fallas = [...new Set((Array.isArray(body.fallas) ? body.fallas : []).map(Number))].filter(
    (id) => fallaIds.has(id)
  );

  return {
    fecha,
    hrsOperacion,
    inspector: texto(body.inspector),
    turno: texto(body.turno),
    planta: texto(body.planta),
    observaciones: texto(body.observaciones),
    tecnico: texto(body.tecnico),
    firma: texto(body.firma),
    hora: fechaValida(body.hora),
    items: { create: items },
    campos: {
      create: valores.map((v) => ({
        campoId: v.campoId,
        valor: campos.get(v.campoId)?.tipo === "numero" ? v.valor.replace(",", ".") : v.valor,
      })),
    },
    fallas: { create: fallas.map((fallaId) => ({ fallaId })) },
  };
}
