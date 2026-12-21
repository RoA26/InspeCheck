import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";
import {
  crearPlantillaData,
  plantillaAJson,
  type Plantilla,
} from "@/lib/hoja-vida";
import { NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

class Conflicto extends Error {}

const texto = (v: unknown) => String(v ?? "").trim();
const textoONull = (v: unknown) => texto(v) || null;

// Limpia y valida la plantilla recibida
function normalizar(body: unknown): Plantilla {
  const p = (body ?? {}) as Record<string, unknown>;
  const lista = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  const id = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined);

  const plantilla: Plantilla = {
    secciones: lista(p.secciones).map((s) => ({
      id: id(s.id),
      codigo: texto(s.codigo),
      nombre: texto(s.nombre),
      items: lista(s.items).map((i) => ({
        id: id(i.id),
        codigo: texto(i.codigo),
        nombre: texto(i.nombre),
        criterio: textoONull(i.criterio),
        metodo: textoONull(i.metodo),
        activo: i.activo !== false,
      })),
    })),
    campos: lista(p.campos).map((c) => ({
      id: id(c.id),
      nombre: texto(c.nombre),
      unidad: textoONull(c.unidad),
      tipo: c.tipo === "texto" ? "texto" : "numero",
      activo: c.activo !== false,
    })),
    fallas: lista(p.fallas).map((f) => ({ id: id(f.id), nombre: texto(f.nombre), activo: f.activo !== false })),
  };

  if (plantilla.secciones.length === 0) throw new Conflicto("La hoja de vida necesita al menos una sección");
  for (const s of plantilla.secciones) {
    if (!s.nombre) throw new Conflicto("Todas las secciones necesitan un nombre");
    if (s.items.length === 0) throw new Conflicto(`La sección "${s.nombre}" no tiene ítems`);
    for (const i of s.items) {
      if (!i.nombre) throw new Conflicto(`Hay un ítem sin nombre en "${s.nombre}"`);
    }
  }
  const codigos = plantilla.secciones.flatMap((s) => s.items.map((i) => i.codigo).filter(Boolean));
  const repetido = codigos.find((c, i) => codigos.indexOf(c) !== i);
  if (repetido) throw new Conflicto(`El código de ítem "${repetido}" está repetido`);
  if (plantilla.campos.some((c) => !c.nombre)) throw new Conflicto("Hay una medición sin nombre");
  if (plantilla.fallas.some((f) => !f.nombre)) throw new Conflicto("Hay una falla sin nombre");
  return plantilla;
}

// Plantilla con la marca enUso en lo que ya tiene datos en algún registro
async function plantillaConUso(tipoEquipoId: number) {
  const p = await prisma.hojaVidaPlantilla.findUnique({
    where: { tipoEquipoId },
    include: {
      secciones: {
        orderBy: { orden: "asc" },
        include: { items: { orderBy: { orden: "asc" }, include: { _count: { select: { respuestas: true } } } } },
      },
      campos: { orderBy: { orden: "asc" }, include: { _count: { select: { valores: true } } } },
      fallas: { orderBy: { orden: "asc" }, include: { _count: { select: { marcas: true } } } },
    },
  });
  if (!p) return null;
  const base = plantillaAJson(p);
  const usoItem = new Map(p.secciones.flatMap((s) => s.items.map((i) => [i.id, i._count.respuestas > 0])));
  const usoCampo = new Map(p.campos.map((c) => [c.id, c._count.valores > 0]));
  const usoFalla = new Map(p.fallas.map((f) => [f.id, f._count.marcas > 0]));
  return {
    secciones: base.secciones.map((s) => {
      const items = s.items.map((i) => ({ ...i, enUso: usoItem.get(i.id!) ?? false }));
      return { ...s, items, enUso: items.some((i) => i.enUso) };
    }),
    campos: base.campos.map((c) => ({ ...c, enUso: usoCampo.get(c.id!) ?? false })),
    fallas: base.fallas.map((f) => ({ ...f, enUso: usoFalla.get(f.id!) ?? false })),
  } satisfies Plantilla;
}

// GET /api/tipos-equipo/1/hoja-vida → plantilla del tipo (o null)
export async function GET(_request: Request, { params }: Params) {
  const tipoEquipoId = Number((await params).id);
  const tipo = await prisma.tipoEquipo.findUnique({
    where: { id: tipoEquipoId },
    select: { id: true, nombre: true },
  });
  if (!tipo) return NextResponse.json({ message: "Tipo de equipo no encontrado" }, { status: 404 });
  return NextResponse.json({ tipoEquipo: tipo, plantilla: await plantillaConUso(tipoEquipoId) });
}

// PUT /api/tipos-equipo/1/hoja-vida → crea o sincroniza la plantilla completa
export async function PUT(request: Request, { params }: Params) {
  if (!(await esAdmin())) return soloAdmin();
  const tipoEquipoId = Number((await params).id);
  try {
    const tipo = await prisma.tipoEquipo.findUnique({ where: { id: tipoEquipoId } });
    if (!tipo) return NextResponse.json({ message: "Tipo de equipo no encontrado" }, { status: 404 });
    const nueva = normalizar(await request.json());

    await prisma.$transaction(async (tx) => {
      const actual = await tx.hojaVidaPlantilla.findUnique({
        where: { tipoEquipoId },
        include: {
          secciones: { include: { items: { include: { _count: { select: { respuestas: true } } } } } },
          campos: { include: { _count: { select: { valores: true } } } },
          fallas: { include: { _count: { select: { marcas: true } } } },
        },
      });

      if (!actual) {
        // Plantilla nueva: los ids recibidos (por ejemplo, copiados de otro tipo) no aplican
        await tx.hojaVidaPlantilla.create({ data: { tipoEquipoId, ...crearPlantillaData(nueva) } });
        return;
      }

      const itemsActuales = actual.secciones.flatMap((s) => s.items);
      const ids = <T extends { id?: number }>(xs: T[]) => new Set(xs.map((x) => x.id).filter(Boolean));
      const seccionesNuevas = ids(nueva.secciones);
      const itemsNuevos = ids(nueva.secciones.flatMap((s) => s.items));
      const camposNuevos = ids(nueva.campos);
      const fallasNuevas = ids(nueva.fallas);

      // Lo que se quita no puede tener datos en registros: se desactiva en su lugar
      const itemsQuitados = itemsActuales.filter((i) => !itemsNuevos.has(i.id));
      const quitadoEnUso =
        itemsQuitados.find((i) => i._count.respuestas > 0)?.nombre ??
        actual.campos.find((c) => !camposNuevos.has(c.id) && c._count.valores > 0)?.nombre ??
        actual.fallas.find((f) => !fallasNuevas.has(f.id) && f._count.marcas > 0)?.nombre;
      if (quitadoEnUso) {
        throw new Conflicto(`"${quitadoEnUso}" ya tiene datos en registros: desactívalo en lugar de eliminarlo`);
      }

      const propio = (id: number | undefined, conjunto: { id: number }[]) =>
        id !== undefined && conjunto.some((x) => x.id === id);

      for (const [si, s] of nueva.secciones.entries()) {
        const datosSeccion = { codigo: s.codigo, nombre: s.nombre, orden: si + 1 };
        const seccionId = propio(s.id, actual.secciones)
          ? (await tx.hojaVidaSeccion.update({ where: { id: s.id }, data: datosSeccion })).id
          : (await tx.hojaVidaSeccion.create({ data: { plantillaId: actual.id, ...datosSeccion } })).id;

        for (const [ii, i] of s.items.entries()) {
          const datosItem = {
            seccionId,
            codigo: i.codigo,
            nombre: i.nombre,
            criterio: i.criterio,
            metodo: i.metodo,
            activo: i.activo,
            orden: ii + 1,
          };
          if (propio(i.id, itemsActuales)) {
            await tx.hojaVidaItem.update({ where: { id: i.id }, data: datosItem });
          } else {
            await tx.hojaVidaItem.create({ data: datosItem });
          }
        }
      }
      for (const [ci, c] of nueva.campos.entries()) {
        const datos = { nombre: c.nombre, unidad: c.unidad, tipo: c.tipo, activo: c.activo, orden: ci + 1 };
        if (propio(c.id, actual.campos)) await tx.hojaVidaCampo.update({ where: { id: c.id }, data: datos });
        else await tx.hojaVidaCampo.create({ data: { plantillaId: actual.id, ...datos } });
      }
      for (const [fi, f] of nueva.fallas.entries()) {
        const datos = { nombre: f.nombre, activo: f.activo, orden: fi + 1 };
        if (propio(f.id, actual.fallas)) await tx.hojaVidaFalla.update({ where: { id: f.id }, data: datos });
        else await tx.hojaVidaFalla.create({ data: { plantillaId: actual.id, ...datos } });
      }

      await tx.hojaVidaItem.deleteMany({ where: { id: { in: itemsQuitados.map((i) => i.id) } } });
      await tx.hojaVidaSeccion.deleteMany({
        where: { id: { in: actual.secciones.filter((s) => !seccionesNuevas.has(s.id)).map((s) => s.id) } },
      });
      await tx.hojaVidaCampo.deleteMany({
        where: { id: { in: actual.campos.filter((c) => !camposNuevos.has(c.id)).map((c) => c.id) } },
      });
      await tx.hojaVidaFalla.deleteMany({
        where: { id: { in: actual.fallas.filter((f) => !fallasNuevas.has(f.id)).map((f) => f.id) } },
      });
    });

    return NextResponse.json({ tipoEquipo: { id: tipo.id, nombre: tipo.nombre }, plantilla: await plantillaConUso(tipoEquipoId) });
  } catch (error) {
    if (error instanceof Conflicto) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    console.error("Error PUT plantilla de hoja de vida:", error);
    return NextResponse.json({ message: "Error al guardar la plantilla" }, { status: 500 });
  }
}
