import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const canonId = url.searchParams.get("canonId");
    const fechaInicio = url.searchParams.get("fechaInicio");
    const fechaFin = url.searchParams.get("fechaFin");

    const where: any = {};
    if (canonId) {
      where.canonId = Number(canonId);
    }
    if (fechaInicio || fechaFin) {
      where.fecha = {};
      if (fechaInicio) {
        where.fecha.gte = new Date(fechaInicio);
      }
      if (fechaFin) {
        where.fecha.lte = new Date(fechaFin);
      }
    }

    const mantenimientos = await prisma.mantenimientos.findMany({
      where,
      include: {
        canon: {
          select: {
            codigo: true,
            modeloId: true,
            ubicacionId: true,
            modelo: { select: { nombre: true } },
            ubicacion: { select: { nombre: true } },
          },
        },
        usuario: {
          select: {
            user: true,
          },
        },
        detalles: {
          include: {
            pieza: {
              select: {
                nombre: true,
                codigoParte: true,
              },
            },
          },
        },
      },
      orderBy: {
        fecha: "desc",
      },
    });

    return Response.json(mantenimientos);
  } catch (error: any) {
    return Response.json(
      { message: "Error al obtener historial de mantenimientos", error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { canonId, usuarioId, tipo, observacionGeneral, fecha, detalles } = body;

    if (!canonId || !usuarioId || !tipo || !detalles || !Array.isArray(detalles)) {
      return Response.json(
        { message: "El cañón, usuario, tipo y detalles de mantenimiento son obligatorios" },
        { status: 400 }
      );
    }

    const mantenimientoFecha = fecha ? new Date(fecha) : new Date();

    const resultado = await prisma.$transaction(async (tx) => {
      // 1. Crear la cabecera del mantenimiento
      const mantenimiento = await tx.mantenimientos.create({
        data: {
          canonId: Number(canonId),
          usuarioId: Number(usuarioId),
          fecha: mantenimientoFecha,
          tipo,
          observacionGeneral,
        },
      });

      // 2. Crear los detalles del mantenimiento y aplicar cambios físicos a las piezas
      for (const det of detalles) {
        const piezaId = Number(det.piezaId);
        const accion = det.accion; // "cambio", "reparacion", "limpieza", "ajuste", "revision"
        const observacion = det.observacion || "";

        // Registrar detalle
        await tx.mantenimientoDetalle.create({
          data: {
            mantenimientoId: mantenimiento.id,
            piezaId,
            accion,
            observacion,
          },
        });

        // Si la acción es cambio, marcar la pieza instalada anterior como inactiva e instalar una nueva
        if (accion === "cambio") {
          // Desactivar pieza(s) activa(s) previa(s) para este cañón y tipo de pieza
          await tx.canonPiezaInstalada.updateMany({
            where: {
              canonId: Number(canonId),
              piezaId,
              activa: true,
            },
            data: {
              activa: false,
            },
          });

          // Insertar la nueva instalación con la fecha de la intervención
          await tx.canonPiezaInstalada.create({
            data: {
              canonId: Number(canonId),
              piezaId,
              fechaInstalacion: mantenimientoFecha,
              activa: true,
            },
          });
        }
      }

      // 3. Limpiar las alarmas correspondientes en HojaVidaCanon
      const hojaVida = await tx.hojaVidaCanon.findUnique({
        where: { canonId: Number(canonId) },
      });

      if (hojaVida) {
        const updateData: any = {};
        for (const det of detalles) {
          const pieza = await tx.piezas.findUnique({
            where: { id: Number(det.piezaId) },
            select: { nombre: true },
          });
          if (pieza) {
            const nombreUpper = pieza.nombre.toUpperCase();
            if (nombreUpper.includes("SOLENOIDE") || nombreUpper.includes("BOBINA")) {
              updateData.solenoideSinRespuesta = false;
            }
            if (nombreUpper.includes("MANGUERA") || nombreUpper.includes("ACOPLE") || nombreUpper.includes("CONECTOR") || nombreUpper.includes("TUBO")) {
              updateData.fugasNeumaticas = false;
            }
            if (nombreUpper.includes("MANOMETRO") || nombreUpper.includes("PRESION")) {
              updateData.manometroDañado = false;
            }
            if (nombreUpper.includes("SILENCIADOR")) {
              updateData.silenciadorDañado = false;
            }
            if (nombreUpper.includes("TORNILLO") || nombreUpper.includes("PERNO") || nombreUpper.includes("ANCLAJE")) {
              updateData.tornillosSueltos = false;
            }
          }
        }
        if (Object.keys(updateData).length > 0) {
          await tx.hojaVidaCanon.update({
            where: { canonId: Number(canonId) },
            data: updateData,
          });
        }
      }

      // Cambiar estado del cañón si es necesario. Si fue reparado/mantenido y estaba en "mantenimiento", podemos regresarlo a "activo"
      await tx.canones.update({
        where: { id: Number(canonId) },
        data: { estado: "activo" },
      });

      return mantenimiento;
    });

    return Response.json(resultado, { status: 201 });
  } catch (error: any) {
    return Response.json(
      { message: "Error al registrar el mantenimiento", error: error.message },
      { status: 500 }
    );
  }
}
