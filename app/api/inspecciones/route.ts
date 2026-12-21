import prisma from "@/lib/prisma";
import { equipoIdDeQuery } from "@/lib/params";
import { RUTA_FOTO, borrarArchivo } from "@/lib/almacenamiento";
import { ESTADOS_ABIERTOS, jornadaCerrada, jornadaDeSesion, sesion } from "@/lib/jornadas";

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

type RespuestaEntrada = { itemId: number; estado: string; observacion: string | null };

function leerRespuestas(entrada: unknown): RespuestaEntrada[] | string {
  if (!Array.isArray(entrada)) return "Formato de respuestas inválido";
  const filas = entrada.map((r: Record<string, unknown>) => ({
    itemId: Number(r?.itemId),
    estado: String(r?.estado ?? ""),
    observacion: r?.observacion ? String(r.observacion) : null,
  }));
  if (filas.some((r) => !Number.isInteger(r.itemId))) return "Respuesta sin ítem";
  if (new Set(filas.map((r) => r.itemId)).size !== filas.length) return "Ítem repetido en las respuestas";
  return filas;
}

/**
 * Guarda la inspección de un equipo en su jornada, creándola o actualizándola
 * en su lugar: lo usan el autoguardado (borrador) y "Guardar y siguiente".
 * Queda completa solo si se pide y están respondidos los obligatorios del
 * checklist de la ubicación; la respuesta dice cómo quedó.
 */
async function guardarInspeccion(request: Request, completaPorDefecto: boolean) {
  try {
    const body = await request.json();
    // "canonId": nombre anterior, por si llega una pestaña con la versión previa
    const equipoId = Number(body.equipoId ?? body.canonId);

    const { jornada, error } = await jornadaDeSesion(Number(body.jornadaId), await sesion());
    if (error) return error;
    if (!ESTADOS_ABIERTOS.includes(jornada.estado)) return jornadaCerrada(jornada.estado);

    const equipo = await prisma.equipo.findUnique({ where: { id: equipoId }, select: { ubicacionId: true } });
    if (!equipo || equipo.ubicacionId !== jornada.ubicacionId) {
      return Response.json({ message: "El equipo no es de la ubicación de la jornada" }, { status: 400 });
    }

    const respuestas = leerRespuestas(body.respuestas);
    if (typeof respuestas === "string") {
      return Response.json({ message: respuestas }, { status: 400 });
    }

    const piezasFalla = await validarPiezasFalla(
      body.piezasFalla,
      equipoId,
      new Set<number>(respuestas.map((r) => r.itemId))
    );
    if (typeof piezasFalla === "string") {
      return Response.json({ message: piezasFalla }, { status: 400 });
    }

    // Completa: pedida por el cliente y con los obligatorios respondidos
    let completa = typeof body.completa === "boolean" ? body.completa : completaPorDefecto;
    if (completa) {
      const obligatorios = await prisma.ubicacionChecklist.findMany({
        where: { ubicacionId: jornada.ubicacionId, item: { obligatorio: true, tipo: { not: "text" } } },
        select: { itemId: true },
      });
      const respondidos = new Set(respuestas.filter((r) => r.estado.trim()).map((r) => r.itemId));
      completa = obligatorios.every((o) => respondidos.has(o.itemId));
    }

    let fotosAnteriores: string[] = [];
    const ahora = new Date();

    const res = await prisma.$transaction(async (tx) => {
      const inspeccion = await tx.inspecciones.upsert({
        where: { jornadaId_equipoId: { jornadaId: jornada.id, equipoId } },
        create: {
          jornadaId: jornada.id,
          equipoId,
          horaInicio: ahora,
          horaFin: completa ? ahora : null,
          observacion: body.observacion || null,
          completa,
        },
        // Responder el equipo le quita la marca «no aplica»
        update: {
          horaFin: completa ? ahora : null,
          observacion: body.observacion || null,
          completa,
          noAplica: false,
          motivoNoAplica: null,
        },
      });

      // Fotos que tenía: las que ya no se usen se borran del disco al final
      fotosAnteriores = (
        await tx.inspeccionPiezaFalla.findMany({
          where: { inspeccionId: inspeccion.id, foto: { not: null } },
          select: { foto: true },
        })
      ).map((f) => f.foto!);

      // Respuestas y piezas en falla se reemplazan por las recibidas
      await tx.inspeccionPiezaFalla.deleteMany({ where: { inspeccionId: inspeccion.id } });
      await tx.respuestasChecklist.deleteMany({ where: { inspeccionId: inspeccion.id } });
      if (respuestas.length > 0) {
        await tx.respuestasChecklist.createMany({
          data: respuestas.map((r) => ({ ...r, inspeccionId: inspeccion.id })),
        });
      }
      if (piezasFalla.length > 0) {
        await tx.inspeccionPiezaFalla.createMany({
          data: piezasFalla.map((f) => ({ ...f, inspeccionId: inspeccion.id })),
        });
      }

      // Para retomar la jornada en este equipo
      await tx.jornadasInspeccion.update({ where: { id: jornada.id }, data: { equipoActualId: equipoId } });

      return inspeccion;
    });

    const fotosVigentes = new Set(piezasFalla.map((f) => f.foto).filter(Boolean));
    for (const foto of fotosAnteriores) if (!fotosVigentes.has(foto)) await borrarArchivo(foto);

    return Response.json({ id: res.id, completa: res.completa, actualizada: res.updatedAt });
  } catch {
    return Response.json(
      { message: "Error al registrar la inspección del equipo" },
      { status: 500 }
    );
  }
}

// Guardado al terminar el equipo (completa salvo que falten obligatorios)
export async function POST(request: Request) {
  return guardarInspeccion(request, true);
}

// Autoguardado: borrador, o completa si el cliente lo indica
export async function PUT(request: Request) {
  return guardarInspeccion(request, false);
}

/**
 * Marca o desmarca un equipo como «no aplica» en la jornada (fuera de
 * servicio, sin acceso…). Con motivo obligatorio; lo ya respondido se
 * conserva, pero la inspección deja de estar completa. Al quitar la marca, si
 * el equipo no tenía nada respondido vuelve a quedar pendiente.
 * Cuerpo: { jornadaId, equipoId, noAplica: boolean, motivo? }
 */
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const equipoId = Number(body.equipoId);
    const { jornada, error } = await jornadaDeSesion(Number(body.jornadaId), await sesion());
    if (error) return error;
    if (!ESTADOS_ABIERTOS.includes(jornada.estado)) return jornadaCerrada(jornada.estado);

    const equipo = await prisma.equipo.findUnique({ where: { id: equipoId }, select: { ubicacionId: true } });
    if (!equipo || equipo.ubicacionId !== jornada.ubicacionId) {
      return Response.json({ message: "El equipo no es de la ubicación de la jornada" }, { status: 400 });
    }
    if (typeof body.noAplica !== "boolean") {
      return Response.json({ message: "Indica si el equipo aplica o no" }, { status: 400 });
    }
    const clave = { jornadaId_equipoId: { jornadaId: jornada.id, equipoId } };

    if (body.noAplica) {
      const motivo = String(body.motivo ?? "").trim().slice(0, 500);
      if (!motivo) return Response.json({ message: "Escribe por qué no aplica" }, { status: 400 });
      await prisma.$transaction([
        prisma.inspecciones.upsert({
          where: clave,
          create: { jornadaId: jornada.id, equipoId, horaInicio: new Date(), noAplica: true, motivoNoAplica: motivo },
          update: { completa: false, horaFin: null, noAplica: true, motivoNoAplica: motivo },
        }),
        prisma.jornadasInspeccion.update({ where: { id: jornada.id }, data: { equipoActualId: equipoId } }),
      ]);
      return Response.json({ estado: "na", motivo });
    }

    const actual = await prisma.inspecciones.findUnique({
      where: clave,
      select: {
        id: true,
        observacion: true,
        _count: {
          select: {
            // El autoguardado manda todos los ítems, también los vacíos
            respuestas: { where: { OR: [{ estado: { not: "" } }, { observacion: { not: null } }] } },
            piezasFalla: true,
          },
        },
      },
    });
    if (!actual) return Response.json({ estado: "pendiente" });
    // Sin nada respondido, la fila solo existía por la marca: se quita
    if (actual._count.respuestas === 0 && actual._count.piezasFalla === 0 && !actual.observacion) {
      await prisma.$transaction([
        prisma.respuestasChecklist.deleteMany({ where: { inspeccionId: actual.id } }),
        prisma.inspecciones.delete({ where: { id: actual.id } }),
      ]);
      return Response.json({ estado: "pendiente" });
    }
    await prisma.inspecciones.update({ where: { id: actual.id }, data: { noAplica: false, motivoNoAplica: null } });
    return Response.json({ estado: "borrador" });
  } catch {
    return Response.json({ message: "Error al marcar el equipo" }, { status: 500 });
  }
}
