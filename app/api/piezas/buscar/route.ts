import prisma from "@/lib/prisma";
import { exigirRol } from "@/lib/sesion";
import type { PiezaBuscada } from "@/lib/ordenes-tipos";
import type { EstadoCodigo } from "@/lib/codigos";

/**
 * Búsqueda de piezas para las órdenes: por nombre, SKU Poliway o código del
 * catálogo de cliente (?q=, ?catalogoId=). Hasta 25 resultados.
 */
export async function GET(request: Request) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim().slice(0, 80);
  const catalogoId = Number(params.get("catalogoId")) || null;
  if (q.length < 2) return Response.json([]);

  const piezas = await prisma.piezas.findMany({
    where: {
      OR: [
        { nombre: { contains: q, mode: "insensitive" } },
        { codigoParte: { contains: q, mode: "insensitive" } },
        { modelo: { nombre: { contains: q, mode: "insensitive" } } },
        ...(catalogoId ? [{ codigos: { some: { catalogoId, codigo: { contains: q, mode: "insensitive" as const } } } }] : []),
      ],
    },
    orderBy: [{ activo: "desc" }, { modelo: { nombre: "asc" } }, { itemNumero: { sort: "asc", nulls: "last" } }],
    take: 25,
    select: {
      id: true,
      nombre: true,
      codigoParte: true,
      itemNumero: true,
      activo: true,
      modelo: { select: { nombre: true } },
      codigos: { where: { catalogoId: catalogoId ?? -1 }, select: { codigo: true, estado: true } },
    },
  });
  const resultado: PiezaBuscada[] = piezas.map((p) => ({
    piezaId: p.id,
    nombrePieza: p.nombre,
    modeloNombre: p.modelo.nombre,
    itemNumero: p.itemNumero,
    skuPoliway: p.codigoParte,
    codigoCliente: p.codigos[0]?.codigo ?? null,
    estadoCodigo: (p.codigos[0]?.estado ?? null) as EstadoCodigo | null,
    piezaActiva: p.activo,
  }));
  return Response.json(resultado);
}
