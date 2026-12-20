import prisma from "@/lib/prisma";
import { equipoIdDeQuery } from "@/lib/params";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const equipoId = equipoIdDeQuery(url.searchParams);
    const fechaInicio = url.searchParams.get("fechaInicio");
    const fechaFin = url.searchParams.get("fechaFin");

    const where: any = {};
    if (equipoId) {
      where.equipoId = Number(equipoId);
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
        equipo: {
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
    const { usuarioId, tipo, observacionGeneral, fecha, detalles } = body;
    // "canonId": nombre anterior, por si llega una pestaña con la versión previa
    const equipoId = body.equipoId ?? body.canonId;

    if (!equipoId || !usuarioId || !tipo || !detalles || !Array.isArray(detalles)) {
      return Response.json(
        { message: "El equipo, usuario, tipo y detalles de mantenimiento son obligatorios" },
        { status: 400 }
      );
    }

    const mantenimientoFecha = fecha ? new Date(fecha) : new Date();

    const resultado = await prisma.$transaction(async (tx) => {
      // 1. Crear la cabecera del mantenimiento
      const mantenimiento = await tx.mantenimientos.create({
        data: {
          equipoId: Number(equipoId),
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
          // Desactivar pieza(s) activa(s) previa(s) para este equipo y tipo de pieza
          await tx.equipoPiezaInstalada.updateMany({
            where: {
              equipoId: Number(equipoId),
              piezaId,
              activa: true,
            },
            data: {
              activa: false,
            },
          });

          // Insertar la nueva instalación con la fecha de la intervención
          await tx.equipoPiezaInstalada.create({
            data: {
              equipoId: Number(equipoId),
              piezaId,
              fechaInstalacion: mantenimientoFecha,
              activa: true,
            },
          });
        }
      }

      // 3. Limpiar las alarmas correspondientes en HojaVidaEquipo
      const hojaVida = await tx.hojaVidaEquipo.findUnique({
        where: { equipoId: Number(equipoId) },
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
          await tx.hojaVidaEquipo.update({
            where: { equipoId: Number(equipoId) },
            data: updateData,
          });
        }
      }

      // Cambiar estado del equipo si es necesario. Si fue reparado/mantenido y estaba en "mantenimiento", podemos regresarlo a "activo"
      await tx.equipo.update({
        where: { id: Number(equipoId) },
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
