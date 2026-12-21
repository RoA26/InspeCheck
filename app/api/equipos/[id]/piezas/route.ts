import prisma from "@/lib/prisma";
import { INSPECCION_VALIDA } from "@/lib/jornadas";
import { nivelPorPalabras, peorNivel, piezaResuelveFalla, type NivelSalud } from "@/lib/salud-piezas";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const equipoId = Number(id);

    if (isNaN(equipoId)) {
      return Response.json({ message: "ID de equipo inválido" }, { status: 400 });
    }

    // Obtener las piezas instaladas actualmente (activas)
    const piezasInstaladas = await prisma.equipoPiezaInstalada.findMany({
      where: {
        equipoId,
        activa: true,
      },
      include: {
        pieza: true,
      },
      orderBy: {
        pieza: {
          itemNumero: "asc",
        },
      },
    });

    // Obtener el último mantenimiento registrado para este equipo
    const ultimoMantenimiento = await prisma.mantenimientos.findFirst({
      where: { equipoId },
      orderBy: { fecha: "desc" },
    });

    // Obtener la última inspección diaria realizada por los operadores
    const ultimaInspeccion = await prisma.inspecciones.findFirst({
      where: { equipoId, ...INSPECCION_VALIDA },
      orderBy: { createdAt: "desc" },
      include: {
        respuestas: {
          include: {
            item: true,
          },
        },
      },
    });

    // La falla de inspección está activa si la última inspección es más reciente que el último mantenimiento
    const tieneFallaActivaDeInspeccion =
      ultimaInspeccion &&
      (!ultimoMantenimiento ||
        new Date(ultimaInspeccion.createdAt).getTime() > new Date(ultimoMantenimiento.fecha).getTime());

    // Obtener todos los mapeos de checklist a piezas
    const mapeosChecklistPiezas = await prisma.checklistItemPieza.findMany();

    // Último registro de hoja de vida: sus fallas marcadas e ítems en FALLA
    const ultimoRegistro = await prisma.hojaVidaRegistro.findFirst({
      where: { equipoId },
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
      include: {
        fallas: { include: { falla: { select: { nombre: true } } } },
        items: { where: { estado: "FALLA" }, include: { item: { select: { nombre: true } } } },
      },
    });

    // Una falla de la hoja de vida deja de contar si después se intervino una
    // pieza de la misma familia (antes el mantenimiento borraba la casilla).
    let fallasHojaVida: string[] = [];
    if (ultimoRegistro) {
      const intervenidasDespues = await prisma.mantenimientoDetalle.findMany({
        where: { mantenimiento: { equipoId, fecha: { gt: ultimoRegistro.fecha } } },
        select: { pieza: { select: { nombre: true } } },
      });
      fallasHojaVida = [
        ...ultimoRegistro.fallas.map((f) => f.falla.nombre),
        ...ultimoRegistro.items.map((i) => i.item.nombre),
      ].filter(
        (texto) => !intervenidasDespues.some((d) => piezaResuelveFalla(d.pieza.nombre, texto))
      );
    }

    const ahora = new Date();

    const resultado = piezasInstaladas.map((inst) => {
      const duracion = inst.duracionDiasOverride || inst.pieza.duracionDias || 0;
      const fechaInst = new Date(inst.fechaInstalacion);
      const diferenciaMs = ahora.getTime() - fechaInst.getTime();
      const diasTranscurridos = Math.max(0, Math.floor(diferenciaMs / (1000 * 60 * 60 * 24)));
      const diasRestantes = duracion > 0 ? Math.max(0, duracion - diasTranscurridos) : 9999;
      
      let porcentajeUso = 0;
      if (duracion > 0) {
        porcentajeUso = Math.min(100, Math.round((diasTranscurridos / duracion) * 100));
      }

      let estadoSalud: NivelSalud = "correcto";
      if (duracion > 0) {
        if (porcentajeUso >= 100) {
          estadoSalud = "critico";
        } else if (porcentajeUso >= 75) {
          estadoSalud = "advertencia";
        }
      }

      // 1. Fallas activas de la última INSPECCIÓN DIARIA
      if (tieneFallaActivaDeInspeccion && ultimaInspeccion) {
        const respuestasFallidas = ultimaInspeccion.respuestas.filter((resp) => {
          const est = resp.estado.toLowerCase().trim();
          if (resp.item.critico) {
            return est === "si" || est === "malo" || est === "x" || est === "defectuoso";
          }
          return est === "no" || est === "malo" || est === "x" || est === "defectuoso";
        });

        // A. Mapeo manual ítem → pieza
        const tieneMapeoFallido = respuestasFallidas.some((resp) =>
          mapeosChecklistPiezas.some((m) => m.itemId === resp.itemId && m.piezaId === inst.piezaId)
        );

        if (tieneMapeoFallido) {
          estadoSalud = "critico";
        } else {
          // B. Respaldo por palabras clave
          for (const falla of respuestasFallidas) {
            estadoSalud = peorNivel(estadoSalud, nivelPorPalabras(falla.item.nombre, inst.pieza.nombre));
          }
        }
      }

      // 2. Fallas del último registro de hoja de vida que siguen sin resolver
      for (const texto of fallasHojaVida) {
        estadoSalud = peorNivel(estadoSalud, nivelPorPalabras(texto, inst.pieza.nombre));
      }

      return {
        id: inst.id,
        piezaId: inst.piezaId,
        nombre: inst.pieza.nombre,
        codigoParte: inst.pieza.codigoParte,
        itemNumero: inst.pieza.itemNumero,
        fechaInstalacion: inst.fechaInstalacion,
        duracionDias: duracion,
        diasTranscurridos,
        diasRestantes,
        porcentajeUso,
        estadoSalud,
      };
    });

    return Response.json(resultado);
  } catch (error: any) {
    return Response.json(
      { message: "Error al obtener las piezas instaladas", error: error.message },
      { status: 500 }
    );
  }
}

// POST: Inicializar/sincronizar las piezas del equipo desde el catálogo del modelo
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const equipoId = Number(id);

    if (isNaN(equipoId)) {
      return Response.json({ message: "ID de equipo inválido" }, { status: 400 });
    }

    // 1. Obtener el equipo y su modelo
    const equipo = await prisma.equipo.findUnique({
      where: { id: equipoId },
      select: { modeloId: true },
    });

    if (!equipo) {
      return Response.json({ message: "El equipo no existe" }, { status: 404 });
    }

    // 2. Obtener todas las piezas activas en el catálogo para este modelo
    const piezasCatalogo = await prisma.piezas.findMany({
      where: {
        modeloId: equipo.modeloId,
        activo: true,
      },
    });

    if (piezasCatalogo.length === 0) {
      return Response.json(
        { message: "No hay piezas registradas en el catálogo para el modelo de este equipo." },
        { status: 400 }
      );
    }

    // 3. Obtener piezas que ya están instaladas y activas para evitar duplicarlas
    const yaInstaladas = await prisma.equipoPiezaInstalada.findMany({
      where: {
        equipoId,
        activa: true,
      },
      select: { piezaId: true },
    });

    const yaInstaladasIds = new Set(yaInstaladas.map((p) => p.piezaId));

    // 4. Instalar las piezas faltantes
    const piezasAInstalar = piezasCatalogo.filter((p) => !yaInstaladasIds.has(p.id));

    if (piezasAInstalar.length === 0) {
      return Response.json({ message: "Todas las piezas del catálogo ya están instaladas." });
    }

    const creadas = await prisma.equipoPiezaInstalada.createMany({
      data: piezasAInstalar.map((p) => ({
        equipoId,
        piezaId: p.id,
        fechaInstalacion: new Date(),
        activa: true,
      })),
    });

    return Response.json({
      message: `${creadas.count} piezas instaladas/sincronizadas correctamente.`,
      count: creadas.count,
    });
  } catch (error: any) {
    return Response.json(
      { message: "Error al sincronizar piezas", error: error.message },
      { status: 500 }
    );
  }
}
