import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    // 1. Obtener total de cañones
    const totalCanones = await prisma.canones.count();

    // 2. Obtener jornadas de hoy
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const jornadasHoy = await prisma.jornadasInspeccion.count({
      where: {
        fecha: {
          gte: hoy,
        },
      },
    });

    // 3. Obtener todas las ubicaciones y modelos para mapeos si es necesario
    const [ubicacionesCount, modelosCount] = await Promise.all([
      prisma.ubicaciones.count(),
      prisma.modelos.count(),
    ]);

    // 4. Obtener todos los cañones con su última inspección
    // para calcular la salud general, fallas activas y distribución
    const canonesConInspecciones = await prisma.canones.findMany({
      include: {
        modelo: true,
        ubicacion: true,
        inspecciones: {
          orderBy: { createdAt: "desc" },
          take: 1,
          include: {
            respuestas: {
              include: {
                item: true,
              },
            },
            jornada: {
              include: {
                usuario: true,
              },
            },
          },
        },
      },
    });

    // Cargar configuraciones de alertas personalizadas
    const configAlertas = await prisma.alertasConfig.findMany({
      where: { activo: true },
    });

    const mapaConfigAlertas: Record<string, { valorFalla: string; critico: boolean }> = {};
    configAlertas.forEach((c) => {
      mapaConfigAlertas[`${c.canonId}_${c.itemId}`] = {
        valorFalla: c.valorFalla.toLowerCase().trim(),
        critico: c.critico,
      };
    });

    // Función unificada para determinar si una respuesta es una falla (respetando alertas personalizadas y criticidades)
    const evaluarRespuestaEsFalla = (canonId: number, itemId: number, estado: string, criticoPorDefecto: boolean) => {
      const key = `${canonId}_${itemId}`;
      const config = mapaConfigAlertas[key];
      const est = estado.toLowerCase().trim();

      if (config) {
        if (config.valorFalla === "ignorar" || config.valorFalla === "ninguno") {
          return false; // Ignorar falla
        }
        return est === config.valorFalla;
      }

      // Lógica estándar por defecto
      if (criticoPorDefecto) {
        return est === "si" || est === "malo" || est === "x" || est === "defectuoso";
      } else {
        return est === "no" || est === "malo" || est === "x" || est === "defectuoso";
      }
    };

    let saludables = 0;
    let enFalla = 0;
    let sinInspeccionar = 0;
    const canonesConProblemas: any[] = [];
    const fallasPorItem: Record<string, number> = {};

    canonesConInspecciones.forEach((canon) => {
      const ultimaInsp = canon.inspecciones[0];
      if (!ultimaInsp) {
        sinInspeccionar++;
        return;
      }

      // Filtrar respuestas que indican falla
      const fallas = ultimaInsp.respuestas.filter((resp) => 
        evaluarRespuestaEsFalla(canon.id, resp.itemId, resp.estado, resp.item.critico)
      );

      if (fallas.length > 0) {
        enFalla++;
        canonesConProblemas.push({
          id: canon.id,
          codigo: canon.codigo,
          modelo: canon.modelo.nombre,
          ubicacion: canon.ubicacion.nombre,
          fecha: ultimaInsp.createdAt,
          inspector: ultimaInsp.jornada.usuario.user,
          observacion: ultimaInsp.observacion,
          itemsFallidos: fallas.map(f => {
            const key = `${canon.id}_${f.itemId}`;
            const config = mapaConfigAlertas[key];
            return {
              nombre: f.item.nombre,
              critico: config ? config.critico : f.item.critico,
              estado: f.estado,
              observacion: f.observacion,
              personalizado: !!config
            };
          }),
        });

        // Contabilizar fallas comunes
        fallas.forEach(f => {
          fallasPorItem[f.item.nombre] = (fallasPorItem[f.item.nombre] || 0) + 1;
        });
      } else {
        saludables++;
      }
    });

    // Formatear fallas comunes para gráfico
    const fallasComunes = Object.entries(fallasPorItem)
      .map(([nombre, cantidad]) => ({ nombre, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 5); // top 5 fallas

    // 5. Obtener las últimas 5 jornadas completadas o activas
    const ultimasJornadasRaw = await prisma.jornadasInspeccion.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        usuario: true,
        ubicacion: true,
        inspecciones: {
          include: {
            respuestas: {
              include: {
                item: true
              }
            }
          }
        }
      },
    });

    const ultimasJornadas = ultimasJornadasRaw.map(j => {
      // Calcular cañones con fallas en esta jornada
      let fallasDetectadas = 0;
      j.inspecciones.forEach(insp => {
        const tieneFallas = insp.respuestas.some(resp => 
          evaluarRespuestaEsFalla(insp.canonId, resp.itemId, resp.estado, resp.item.critico)
        );
        if (tieneFallas) fallasDetectadas++;
      });

      return {
        id: j.id,
        fecha: j.fecha,
        horaInicio: j.horaInicio,
        horaFin: j.horaFin,
        estado: j.estado,
        operador: j.usuario.user,
        ubicacion: j.ubicacion.nombre,
        canonesInspeccionados: j.inspecciones.length,
        fallasDetectadas
      };
    });

    // Calcular piezas vencidas (alerta de mantenimiento)
    const piezasActivas = await prisma.canonPiezaInstalada.findMany({
      where: { activa: true },
      include: {
        pieza: true,
      },
    });

    let piezasVencidasCount = 0;
    const ahoraMs = new Date().getTime();
    piezasActivas.forEach((pa) => {
      const duracion = pa.duracionDiasOverride || pa.pieza.duracionDias || 0;
      if (duracion > 0) {
        const fechaInst = new Date(pa.fechaInstalacion);
        const diferenciaMs = ahoraMs - fechaInst.getTime();
        const diasTranscurridos = Math.max(0, Math.floor(diferenciaMs / (1000 * 60 * 60 * 24)));
        if (diasTranscurridos >= duracion) {
          piezasVencidasCount++;
        }
      }
    });

    // Calcular Índice de Salud Global
    const totalInspeccionados = saludables + enFalla;
    const indiceSalud = totalInspeccionados > 0 
      ? Math.round((saludables / totalInspeccionados) * 1000) / 10
      : 100;

    return NextResponse.json({
      kpi: {
        totalCanones,
        saludables,
        enFalla,
        sinInspeccionar,
        jornadasHoy,
        indiceSalud,
        totalUbicaciones: ubicacionesCount,
        totalModelos: modelosCount,
        piezasVencidas: piezasVencidasCount
      },
      canonesConProblemas,
      fallasComunes,
      ultimasJornadas
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al cargar estadísticas del dashboard: " + error.message },
      { status: 500 }
    );
  }
}
