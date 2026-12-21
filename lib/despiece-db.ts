import prisma from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import type { DespieceModelo, PlanoDespiece } from "@/lib/despiece";

export function urlPlano(p: { id: number; updatedAt: Date }): string {
  return `/api/despieces/${p.id}/imagen?v=${p.updatedAt.getTime()}`;
}

export function planoAJson(p: {
  id: number;
  nombre: string;
  orden: number;
  ancho: number;
  alto: number;
  updatedAt: Date;
  marcadores: { id: number; piezaId: number; x: number; y: number }[];
}): PlanoDespiece {
  return {
    id: p.id,
    nombre: p.nombre,
    orden: p.orden,
    ancho: p.ancho,
    alto: p.alto,
    url: urlPlano(p),
    marcadores: p.marcadores.map((m) => ({ id: m.id, piezaId: m.piezaId, x: m.x, y: m.y })),
  };
}

/**
 * Planos, piezas y vínculos ítem→pieza de un modelo. Con soloActivas, deja
 * fuera las piezas desactivadas y sus globos (lo que ve el técnico).
 */
export async function cargarDespieceModelo(
  modeloId: number,
  soloActivas = false
): Promise<DespieceModelo | null> {
  const modelo = await prisma.modelos.findUnique({
    where: { id: modeloId },
    select: {
      id: true,
      nombre: true,
      tipoEquipo: { select: { id: true, nombre: true } },
      piezas: {
        where: soloActivas ? { activo: true } : undefined,
        orderBy: [{ itemNumero: { sort: "asc", nulls: "last" } }, { nombre: "asc" }],
        select: {
          id: true,
          nombre: true,
          codigoParte: true,
          itemNumero: true,
          activo: true,
          itemMappings: { select: { itemId: true } },
          codigos: {
            select: { catalogoId: true, codigo: true, estado: true, nota: true, catalogo: { select: { nombre: true } } },
            orderBy: { catalogo: { nombre: "asc" } },
          },
        },
      },
      despieces: {
        orderBy: [{ orden: "asc" }, { id: "asc" }],
        include: {
          marcadores: {
            where: soloActivas ? { pieza: { activo: true } } : undefined,
            orderBy: { id: "asc" },
          },
        },
      },
    },
  });
  if (!modelo) return null;

  const itemPiezas: Record<number, number[]> = {};
  for (const p of modelo.piezas) {
    for (const { itemId } of p.itemMappings) (itemPiezas[itemId] ??= []).push(p.id);
  }
  return {
    modelo: { id: modelo.id, nombre: modelo.nombre, tipoEquipo: modelo.tipoEquipo },
    planos: modelo.despieces.map(planoAJson),
    piezas: modelo.piezas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      codigoParte: p.codigoParte,
      itemNumero: p.itemNumero,
      activo: p.activo,
      codigos: p.codigos.map((c) => ({
        catalogoId: c.catalogoId,
        catalogo: c.catalogo.nombre,
        codigo: c.codigo,
        estado: c.estado,
        nota: c.nota,
      })),
    })),
    itemPiezas,
  };
}

export async function sesionValida(): Promise<boolean> {
  return (await getUser()) !== null;
}

export function sinSesion() {
  return Response.json({ message: "Inicia sesión para continuar" }, { status: 401 });
}
