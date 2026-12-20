import prisma from "@/lib/prisma";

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
      where: { equipoId },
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

    // Obtener última hoja de vida (parámetros administrativos)
    const hojaVida = await prisma.hojaVidaEquipo.findUnique({
      where: { equipoId },
    });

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

      let estadoSalud = "correcto";
      if (duracion > 0) {
        if (porcentajeUso >= 100) {
          estadoSalud = "critico";
        } else if (porcentajeUso >= 75) {
          estadoSalud = "advertencia";
        }
      }

      // 1. Sincronización con fallas activas de la última INSPECCIÓN DIARIA
      if (tieneFallaActivaDeInspeccion && ultimaInspeccion) {
        const respuestasFallidas = ultimaInspeccion.respuestas.filter((resp) => {
          const est = resp.estado.toLowerCase().trim();
          const critico = resp.item.critico;
          if (critico) {
            return est === "si" || est === "malo" || est === "x" || est === "defectuoso";
          } else {
            return est === "no" || est === "malo" || est === "x" || est === "defectuoso";
          }
        });

        // A. Verificar mapeo manual (Opción A)
        const tieneMapeoFallido = respuestasFallidas.some((resp) =>
          mapeosChecklistPiezas.some((m) => m.itemId === resp.itemId && m.piezaId === inst.piezaId)
        );

        if (tieneMapeoFallido) {
          estadoSalud = "critico";
        } else if (respuestasFallidas.length > 0) {
          // B. Respaldo por palabras clave (Opción B)
          const nombrePiezaUpper = inst.pieza.nombre.toUpperCase();

          respuestasFallidas.forEach((falla) => {
            const nombreFallaUpper = falla.item.nombre.toUpperCase();

            if (nombreFallaUpper.includes("SOLENOIDE") || nombreFallaUpper.includes("BOBINA")) {
              if (nombrePiezaUpper.includes("SOLENOIDE") || nombrePiezaUpper.includes("BOBINA")) {
                estadoSalud = "critico";
              }
            }
            if (nombreFallaUpper.includes("FUGA") || nombreFallaUpper.includes("MANGUERA") || nombreFallaUpper.includes("ACOPLE")) {
              if (nombrePiezaUpper.includes("MANGUERA") || nombrePiezaUpper.includes("ACOPLE") || nombrePiezaUpper.includes("CONECTOR") || nombrePiezaUpper.includes("TUBO")) {
                estadoSalud = "critico";
              }
            }
            if (nombreFallaUpper.includes("MANÓMETRO") || nombreFallaUpper.includes("MANOMETRO") || nombreFallaUpper.includes("PRESIÓN") || nombreFallaUpper.includes("PRESION")) {
              if (nombrePiezaUpper.includes("MANOMETRO") || nombrePiezaUpper.includes("PRESION")) {
                estadoSalud = "critico";
              }
            }
            if (nombreFallaUpper.includes("SILENCIADOR")) {
              if (nombrePiezaUpper.includes("SILENCIADOR")) {
                estadoSalud = "critico";
              }
            }
            if (nombreFallaUpper.includes("TORNILLO") || nombreFallaUpper.includes("PERNO") || nombreFallaUpper.includes("ANCLAJE")) {
              if (nombrePiezaUpper.includes("TORNILLO") || nombrePiezaUpper.includes("PERNO") || nombrePiezaUpper.includes("ANCLAJE")) {
                if (estadoSalud !== "critico") {
                  estadoSalud = "advertencia";
                }
              }
            }
          });
        }
      }

      // 2. Sincronización secundaria con la hoja de vida administrativa (por compatibilidad)
      if (hojaVida) {
        const nombrePiezaUpper = inst.pieza.nombre.toUpperCase();

        if (hojaVida.solenoideSinRespuesta && (nombrePiezaUpper.includes("SOLENOIDE") || nombrePiezaUpper.includes("BOBINA"))) {
          estadoSalud = "critico";
        }
        if (hojaVida.fugasNeumaticas && (nombrePiezaUpper.includes("MANGUERA") || nombrePiezaUpper.includes("ACOPLE") || nombrePiezaUpper.includes("CONECTOR") || nombrePiezaUpper.includes("TUBO"))) {
          estadoSalud = "critico";
        }
        if (hojaVida.manometroDañado && (nombrePiezaUpper.includes("MANOMETRO") || nombrePiezaUpper.includes("PRESION"))) {
          estadoSalud = "critico";
        }
        if (hojaVida.silenciadorDañado && nombrePiezaUpper.includes("SILENCIADOR")) {
          estadoSalud = "critico";
        }
        if (hojaVida.tornillosSueltos && (nombrePiezaUpper.includes("TORNILLO") || nombrePiezaUpper.includes("PERNO") || nombrePiezaUpper.includes("ANCLAJE"))) {
          if (estadoSalud !== "critico") {
            estadoSalud = "advertencia";
          }
        }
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
