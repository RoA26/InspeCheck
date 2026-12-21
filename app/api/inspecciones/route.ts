import prisma from "@/lib/prisma";
import { equipoIdDeQuery } from "@/lib/params";
import { RUTA_FOTO, borrarArchivo } from "@/lib/almacenamiento";

type PiezaFallaEntrada = { itemId: number; piezaId: number; observacion: string | null; foto: string | null };

// Piezas en falla recibidas: deben ser del modelo del equipo y de un ítem respondido
async function validarPiezasFalla(
  entrada: unknown,
  equipoId: number,
  itemIds: Set<number>
): Promise<PiezaFallaEntrada[] | string> {
  if (entrada === undefined || entrada === null) return [];
  if (!Array.isArray(entrada)) return "Formato de piezas en falla inválido";
  const filas = entrada.map((f: Record<string, unknown>) => ({
    itemId: Number(f.itemId),
    piezaId: Number(f.piezaId),
    observacion: String(f.observacion ?? "").trim() || null,
    foto: f.foto ? String(f.foto) : null,
  }));
  const vistas = new Set<string>();
  for (const f of filas) {
    if (!itemIds.has(f.itemId)) return "Una pieza en falla apunta a un ítem sin respuesta";
    if (f.foto && !RUTA_FOTO.test(f.foto)) return "Foto de pieza no válida";
    const clave = `${f.itemId}-${f.piezaId}`;
    if (vistas.has(clave)) return "Pieza en falla repetida";
    vistas.add(clave);
  }
  if (filas.length === 0) return [];
  const equipo = await prisma.equipo.findUnique({ where: { id: equipoId }, select: { modeloId: true } });
  const piezaIds = [...new Set(filas.map((f) => f.piezaId))];
  const delModelo = await prisma.piezas.count({ where: { id: { in: piezaIds }, modeloId: equipo?.modeloId ?? -1 } });
  if (delModelo !== piezaIds.length) return "Alguna pieza en falla no es del modelo del equipo";
  return filas;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const jornadaId = url.searchParams.get("jornadaId");
    const equipoId = equipoIdDeQuery(url.searchParams);

    if (!jornadaId) {
      return Response.json(
        { message: "El ID de jornada es obligatorio" },
        { status: 400 }
      );
    }

    if (equipoId) {
      const inspeccion = await prisma.inspecciones.findFirst({
        where: {
          jornadaId: Number(jornadaId),
          equipoId: Number(equipoId),
        },
        include: {
          respuestas: true,
          piezasFalla: true,
        },
      });

      return Response.json(inspeccion || null);
    }

    // Listar todas las inspecciones de la jornada con equipos y respuestas
    const inspecciones = await prisma.inspecciones.findMany({
      where: {
        jornadaId: Number(jornadaId),
      },
      include: {
        equipo: {
          include: {
            modelo: { select: { nombre: true } },
            tipoEquipo: { select: { nombre: true } },
          },
        },
        respuestas: {
          include: {
            item: {
              select: {
                nombre: true,
                descripcion: true,
                tipo: true,
                critico: true,
              },
            },
          },
        },
        piezasFalla: {
          include: { pieza: { select: { nombre: true, codigoParte: true, itemNumero: true } } },
          orderBy: { id: "asc" },
        },
      },
      orderBy: {
        equipo: {
          orden: "asc",
        },
      },
    });

    return Response.json(inspecciones);
  } catch {
    return Response.json(
      { message: "Error al obtener las inspecciones de la jornada" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { jornadaId, observacion, respuestas } = body;
    // "canonId": nombre anterior, por si llega una pestaña con la versión previa
    const equipoId = body.equipoId ?? body.canonId;

    if (!jornadaId || !equipoId || !respuestas) {
      return Response.json(
        { message: "El ID de jornada, equipo y respuestas son obligatorios" },
        { status: 400 }
      );
    }

    const piezasFalla = await validarPiezasFalla(
      body.piezasFalla,
      Number(equipoId),
      new Set<number>(respuestas.map((r: { itemId: unknown }) => Number(r.itemId)))
    );
    if (typeof piezasFalla === "string") {
      return Response.json({ message: piezasFalla }, { status: 400 });
    }
    let fotosAnteriores: string[] = [];

    const res = await prisma.$transaction(async (tx) => {
      // 1. Buscar si ya existe una inspección previa para este equipo en esta jornada
      const inspeccionExistente = await tx.inspecciones.findFirst({
        where: {
          jornadaId: Number(jornadaId),
          equipoId: Number(equipoId),
        },
      });

      if (inspeccionExistente) {
        // Fotos que tenía: las que ya no se usen se borran del disco al final
        fotosAnteriores = (
          await tx.inspeccionPiezaFalla.findMany({
            where: { inspeccionId: inspeccionExistente.id, foto: { not: null } },
            select: { foto: true },
          })
        ).map((f) => f.foto!);
        // Eliminar respuestas anteriores (las piezas en falla se van en cascada)
        await tx.respuestasChecklist.deleteMany({
          where: { inspeccionId: inspeccionExistente.id },
        });
        // Eliminar inspección anterior
        await tx.inspecciones.delete({
          where: { id: inspeccionExistente.id },
        });
      }

      // 2. Crear nueva inspección
      const nuevaInspeccion = await tx.inspecciones.create({
        data: {
          jornadaId: Number(jornadaId),
          equipoId: Number(equipoId),
          horaInicio: new Date(),
          horaFin: new Date(),
          observacion: observacion || null,
        },
      });

      // 3. Crear respuestas del checklist
      if (respuestas.length > 0) {
        await tx.respuestasChecklist.createMany({
          data: respuestas.map((r: any) => ({
            inspeccionId: nuevaInspeccion.id,
            itemId: Number(r.itemId),
            estado: String(r.estado), // Ej: "bueno", "malo", "si", "no", "texto"
            observacion: r.observacion || null,
          })),
        });
      }

      // 4. Piezas que fallaron
      if (piezasFalla.length > 0) {
        await tx.inspeccionPiezaFalla.createMany({
          data: piezasFalla.map((f) => ({ ...f, inspeccionId: nuevaInspeccion.id })),
        });
      }

      return nuevaInspeccion;
    });

    const fotosVigentes = new Set(piezasFalla.map((f) => f.foto).filter(Boolean));
    for (const foto of fotosAnteriores) if (!fotosVigentes.has(foto)) await borrarArchivo(foto);

    return Response.json(res, { status: 201 });
  } catch (error) {
    return Response.json(
      { message: "Error al registrar la inspección del equipo" },
      { status: 500 }
    );
  }
}
