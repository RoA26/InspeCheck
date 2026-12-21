import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// GET /api/dashboard/stats (opcional: ?tipoEquipoId=1 para ver un solo tipo de equipo)
export async function GET(request: Request) {
  try {
    const tipoParam = new URL(request.url).searchParams.get("tipoEquipoId");
    const tipoEquipoId = tipoParam ? Number(tipoParam) : undefined;
    const filtroEquipo = tipoEquipoId ? { tipoEquipoId } : {};

    // 1. Obtener total de equipos
    const totalEquipos = await prisma.equipo.count({ where: filtroEquipo });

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
    const [ubicacionesCount, modelosCount, tiposEquipo] = await Promise.all([
      prisma.ubicaciones.count(),
      prisma.modelos.count({ where: filtroEquipo }),
      prisma.tipoEquipo.findMany({
        where: { activo: true },
        select: { id: true, nombre: true, icono: true },
        orderBy: { nombre: "asc" },
      }),
    ]);

    // 4. Obtener todos los equipos con su última inspección
    // para calcular la salud general, fallas activas y distribución
    const equiposConInspecciones = await prisma.equipo.findMany({
      where: filtroEquipo,
      include: {
        tipoEquipo: { select: { nombre: true } },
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
      mapaConfigAlertas[`${c.equipoId}_${c.itemId}`] = {
        valorFalla: c.valorFalla.toLowerCase().trim(),
        critico: c.critico,
      };
    });

    // Función unificada para determinar si una respuesta es una falla (respetando alertas personalizadas y criticidades)
    const evaluarRespuestaEsFalla = (equipoId: number, itemId: number, estado: string, criticoPorDefecto: boolean) => {
      const key = `${equipoId}_${itemId}`;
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
    const equiposConProblemas: any[] = [];
    const fallasPorItem: Record<string, number> = {};

    equiposConInspecciones.forEach((equipo) => {
      const ultimaInsp = equipo.inspecciones[0];
      if (!ultimaInsp) {
        sinInspeccionar++;
        return;
      }

      // Filtrar respuestas que indican falla
      const fallas = ultimaInsp.respuestas.filter((resp) => 
        evaluarRespuestaEsFalla(equipo.id, resp.itemId, resp.estado, resp.item.critico)
      );

      if (fallas.length > 0) {
        enFalla++;
        equiposConProblemas.push({
          id: equipo.id,
          codigo: equipo.codigo,
          tipoEquipo: equipo.tipoEquipo.nombre,
          modelo: equipo.modelo.nombre,
          ubicacion: equipo.ubicacion.nombre,
          fecha: ultimaInsp.createdAt,
          inspector: ultimaInsp.jornada.usuario.user,
          observacion: ultimaInsp.observacion,
          itemsFallidos: fallas.map(f => {
            const key = `${equipo.id}_${f.itemId}`;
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
    // Con filtro de tipo: solo jornadas que inspeccionaron equipos de ese tipo, contando solo esos
    const ultimasJornadasRaw = await prisma.jornadasInspeccion.findMany({
      where: tipoEquipoId ? { inspecciones: { some: { equipo: { tipoEquipoId } } } } : undefined,
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        usuario: true,
        ubicacion: true,
        inspecciones: {
          where: tipoEquipoId ? { equipo: { tipoEquipoId } } : undefined,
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
      // Calcular equipos con fallas en esta jornada
      let fallasDetectadas = 0;
      j.inspecciones.forEach(insp => {
        const tieneFallas = insp.respuestas.some(resp => 
          evaluarRespuestaEsFalla(insp.equipoId, resp.itemId, resp.estado, resp.item.critico)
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
        equiposInspeccionados: j.inspecciones.length,
        fallasDetectadas
      };
    });

    // Calcular piezas vencidas (alerta de mantenimiento)
    const piezasActivas = await prisma.equipoPiezaInstalada.findMany({
      where: { activa: true, ...(tipoEquipoId ? { equipo: { tipoEquipoId } } : {}) },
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
        totalEquipos,
        saludables,
        enFalla,
        sinInspeccionar,
        jornadasHoy,
        indiceSalud,
        totalUbicaciones: ubicacionesCount,
        totalModelos: modelosCount,
        piezasVencidas: piezasVencidasCount
      },
      equiposConProblemas,
      fallasComunes,
      ultimasJornadas,
      tiposEquipo
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al cargar estadísticas del dashboard: " + error.message },
      { status: 500 }
    );
  }
}
