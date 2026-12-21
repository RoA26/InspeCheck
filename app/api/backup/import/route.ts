import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ESTADO_JORNADA } from "@/lib/jornadas";
import { normalizarBackup } from "@/lib/backup";
import { RUTA_PLANO, detectarImagen, escribirArchivo } from "@/lib/almacenamiento";
import type { Prisma } from "@/app/generated/prisma/client";

const ESTADOS_JORNADA: string[] = Object.values(ESTADO_JORNADA);

// Función para manejar la solicitud POST de importación de backup
export async function POST(request: Request) {
  try {
    const recibido = await request.json();

    // Validar estructura básica (acepta respaldos anteriores, con "canones")
    if (!recibido.usuarios || !recibido.ubicaciones || !(recibido.equipos || recibido.canones)) {
      return NextResponse.json(
        { message: "Formato de backup inválido" },
        { status: 400 },
      );
    }
    const data = normalizarBackup(recibido);

    // Imágenes de los planos (respaldos desde la fase 4). Se validan antes de
    // tocar la base y se escriben en disco solo si la restauración salió bien.
    const archivos: { ruta: string; datos: Buffer }[] = [];
    for (const [ruta, a] of Object.entries((recibido.archivosDespiece ?? {}) as Record<string, { base64?: string }>)) {
      const datos = typeof a?.base64 === "string" ? Buffer.from(a.base64, "base64") : null;
      if (!RUTA_PLANO.test(ruta) || !datos || !detectarImagen(datos)) {
        return NextResponse.json({ message: `Imagen de plano no válida en el respaldo: ${ruta}` }, { status: 400 });
      }
      archivos.push({ ruta, datos });
    }

    // Iniciar una transacción para asegurar que todas las operaciones se realicen correctamente (si una falla, se revierte todo)
    await prisma.$transaction(async (tx) => {
      // 1. Eliminar todo en orden inverso de claves foráneas
      await tx.ordenCompraLinea.deleteMany();
      await tx.ordenCompra.deleteMany();
      await tx.piezaCodigo.deleteMany();
      await tx.catalogoCodigos.deleteMany();
      await tx.inspeccionPiezaFalla.deleteMany();
      await tx.despieceMarcador.deleteMany();
      await tx.despiece.deleteMany();
      await tx.checklistItemPieza.deleteMany();
      await tx.mantenimientoDetalle.deleteMany();
      await tx.mantenimientos.deleteMany();
      await tx.equipoPiezaInstalada.deleteMany();
      await tx.piezas.deleteMany();
      await tx.alertasConfig.deleteMany();
      await tx.respuestasChecklist.deleteMany();
      await tx.inspecciones.deleteMany();
      await tx.hojaVidaRegistroItem.deleteMany();
      await tx.hojaVidaRegistroCampo.deleteMany();
      await tx.hojaVidaRegistroFalla.deleteMany();
      await tx.hojaVidaRegistro.deleteMany();
      await tx.hojaVidaItem.deleteMany();
      await tx.hojaVidaSeccion.deleteMany();
      await tx.hojaVidaCampo.deleteMany();
      await tx.hojaVidaFalla.deleteMany();
      await tx.hojaVidaPlantilla.deleteMany();
      await tx.jornadasInspeccion.deleteMany();
      await tx.ubicacionChecklist.deleteMany();
      await tx.equipo.deleteMany();
      await tx.columnMapping.deleteMany();
      await tx.checklistItems.deleteMany();
      await tx.modelos.deleteMany();
      await tx.tipoEquipo.deleteMany();
      await tx.ubicaciones.deleteMany();
      await tx.usuarios.deleteMany();

      // 2. Insertar todos los datos en orden
      if (data.usuarios && data.usuarios.length > 0) {
        await tx.usuarios.createMany({ data: data.usuarios });
      }
      if (data.ubicaciones && data.ubicaciones.length > 0) {
        await tx.ubicaciones.createMany({ data: data.ubicaciones });
      }
      if (data.tiposEquipo.length > 0) {
        await tx.tipoEquipo.createMany({ data: data.tiposEquipo });
      }
      if (data.modelos && data.modelos.length > 0) {
        await tx.modelos.createMany({ data: data.modelos });
      }
      if (data.checklistItems && data.checklistItems.length > 0) {
        await tx.checklistItems.createMany({ data: data.checklistItems });
      }
      if (data.columnMapping && data.columnMapping.length > 0) {
        await tx.columnMapping.createMany({ data: data.columnMapping });
      }
      if (data.equipos && data.equipos.length > 0) {
        await tx.equipo.createMany({ data: data.equipos });
      }
      // Hoja de vida: plantillas por tipo y registros por equipo
      // Devuelve el mismo tipo de fila recibido, con los campos de fecha convertidos
      const conFechas = <T,>(filas: T[] | undefined, campos: string[]): T[] =>
        (filas ?? []).map((f) => {
          const copia = { ...f } as Record<string, unknown>;
          for (const c of campos) if (copia[c]) copia[c] = new Date(String(copia[c]));
          return copia as T;
        });
      const hv = {
        plantillas: conFechas<Prisma.HojaVidaPlantillaCreateManyInput>(data.hojaVidaPlantillas, ["createdAt", "updatedAt"]),
        registros: conFechas<Prisma.HojaVidaRegistroCreateManyInput>(data.hojaVidaRegistros, ["fecha", "hora", "createdAt", "updatedAt"]),
      };
      if (hv.plantillas.length > 0) await tx.hojaVidaPlantilla.createMany({ data: hv.plantillas });
      if (data.hojaVidaSecciones?.length) await tx.hojaVidaSeccion.createMany({ data: data.hojaVidaSecciones });
      if (data.hojaVidaItems?.length) await tx.hojaVidaItem.createMany({ data: data.hojaVidaItems });
      if (data.hojaVidaCampos?.length) await tx.hojaVidaCampo.createMany({ data: data.hojaVidaCampos });
      if (data.hojaVidaFallas?.length) await tx.hojaVidaFalla.createMany({ data: data.hojaVidaFallas });
      if (hv.registros.length > 0) await tx.hojaVidaRegistro.createMany({ data: hv.registros });
      if (data.hojaVidaRegistroItems?.length) await tx.hojaVidaRegistroItem.createMany({ data: data.hojaVidaRegistroItems });
      if (data.hojaVidaRegistroCampos?.length) await tx.hojaVidaRegistroCampo.createMany({ data: data.hojaVidaRegistroCampos });
      if (data.hojaVidaRegistroFallas?.length) await tx.hojaVidaRegistroFalla.createMany({ data: data.hojaVidaRegistroFallas });
      if (data.alertasConfig && data.alertasConfig.length > 0) {
        await tx.alertasConfig.createMany({ data: data.alertasConfig });
      }
      if (data.ubicacionChecklist && data.ubicacionChecklist.length > 0) {
        await tx.ubicacionChecklist.createMany({
          data: data.ubicacionChecklist,
        });
      }
      if (data.jornadasInspeccion && data.jornadasInspeccion.length > 0) {
        const mappedJornadas = data.jornadasInspeccion.map((j: any) => ({
          ...j,
          // Respaldos anteriores a la pausa: otro estado abierto queda pausado
          estado: ESTADOS_JORNADA.includes(j.estado) ? j.estado : ESTADO_JORNADA.pausada,
          fecha: new Date(j.fecha),
          horaInicio: j.horaInicio ? new Date(j.horaInicio) : null,
          horaFin: j.horaFin ? new Date(j.horaFin) : null,
          createdAt: j.createdAt ? new Date(j.createdAt) : new Date(),
          updatedAt: j.updatedAt ? new Date(j.updatedAt) : new Date(),
        }));
        await tx.jornadasInspeccion.createMany({ data: mappedJornadas });
      }
      if (data.inspecciones && data.inspecciones.length > 0) {
        const mappedInspecciones = data.inspecciones.map((i: any) => ({
          ...i,
          // Antes del autoguardado toda inspección guardada estaba completa
          completa: i.completa ?? true,
          horaInicio: i.horaInicio ? new Date(i.horaInicio) : null,
          horaFin: i.horaFin ? new Date(i.horaFin) : null,
          createdAt: i.createdAt ? new Date(i.createdAt) : new Date(),
          updatedAt: i.updatedAt ? new Date(i.updatedAt) : new Date(),
        }));
        await tx.inspecciones.createMany({ data: mappedInspecciones });
      }
      if (data.respuestasChecklist && data.respuestasChecklist.length > 0) {
        await tx.respuestasChecklist.createMany({
          data: data.respuestasChecklist,
        });
      }
      if (data.piezas && data.piezas.length > 0) {
        const mappedPiezas = data.piezas.map((p: any) => ({
          ...p,
          createdAt: p.createdAt ? new Date(p.createdAt) : new Date(),
          updatedAt: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        }));
        await tx.piezas.createMany({ data: mappedPiezas });
      }
      if (data.equipoPiezaInstalada && data.equipoPiezaInstalada.length > 0) {
        const mappedInstaladas = data.equipoPiezaInstalada.map((c: any) => ({
          ...c,
          fechaInstalacion: new Date(c.fechaInstalacion),
          createdAt: c.createdAt ? new Date(c.createdAt) : new Date(),
        }));
        await tx.equipoPiezaInstalada.createMany({ data: mappedInstaladas });
      }
      if (data.mantenimientos && data.mantenimientos.length > 0) {
        const mappedMants = data.mantenimientos.map((m: any) => ({
          ...m,
          fecha: new Date(m.fecha),
          createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
          updatedAt: m.updatedAt ? new Date(m.updatedAt) : new Date(),
        }));
        await tx.mantenimientos.createMany({ data: mappedMants });
      }
      if (data.mantenimientoDetalle && data.mantenimientoDetalle.length > 0) {
        const mappedDetails = data.mantenimientoDetalle.map((d: any) => ({
          ...d,
          createdAt: d.createdAt ? new Date(d.createdAt) : new Date(),
        }));
        await tx.mantenimientoDetalle.createMany({ data: mappedDetails });
      }
      if (data.checklistItemPieza && data.checklistItemPieza.length > 0) {
        const mappedItemPiezas = data.checklistItemPieza.map((cp: any) => ({
          ...cp,
          createdAt: cp.createdAt ? new Date(cp.createdAt) : new Date(),
        }));
        await tx.checklistItemPieza.createMany({ data: mappedItemPiezas });
      }
      // Despiece: planos por modelo, sus globos y las piezas que fallaron en cada inspección
      const despieces = conFechas<Prisma.DespieceCreateManyInput>(data.despieces, ["createdAt", "updatedAt"]);
      if (despieces.length > 0) await tx.despiece.createMany({ data: despieces });
      if (data.despieceMarcadores?.length) await tx.despieceMarcador.createMany({ data: data.despieceMarcadores });
      const piezasFalla = conFechas<Prisma.InspeccionPiezaFallaCreateManyInput>(data.inspeccionPiezaFallas, ["createdAt"]);
      if (piezasFalla.length > 0) await tx.inspeccionPiezaFalla.createMany({ data: piezasFalla });

      // Códigos de piezas por catálogo y órdenes de compra (respaldos desde la fase 6)
      const catalogos = conFechas<Prisma.CatalogoCodigosCreateManyInput>(data.catalogosCodigos, ["createdAt", "updatedAt"]);
      if (catalogos.length > 0) await tx.catalogoCodigos.createMany({ data: catalogos });
      const codigos = conFechas<Prisma.PiezaCodigoCreateManyInput>(data.piezaCodigos, ["createdAt", "updatedAt"]);
      if (codigos.length > 0) await tx.piezaCodigo.createMany({ data: codigos });
      const ordenes = conFechas<Prisma.OrdenCompraCreateManyInput>(data.ordenesCompra, [
        "fecha",
        "emitidaAt",
        "anuladaAt",
        "createdAt",
        "updatedAt",
      ]);
      if (ordenes.length > 0) await tx.ordenCompra.createMany({ data: ordenes });
      const lineas = conFechas<Prisma.OrdenCompraLineaCreateManyInput>(data.ordenCompraLineas, ["createdAt", "updatedAt"]);
      if (lineas.length > 0) await tx.ordenCompraLinea.createMany({ data: lineas });

      // 3. Resetear las secuencias de auto-incremento (SERIAL) de Postgres
      const tablesToReset = [
        "Usuarios",
        "Ubicaciones",
        "TipoEquipo",
        "Modelos",
        "ChecklistItems",
        "ColumnMapping",
        "Equipo",
        "HojaVidaPlantilla",
        "HojaVidaSeccion",
        "HojaVidaItem",
        "HojaVidaCampo",
        "HojaVidaFalla",
        "HojaVidaRegistro",
        "AlertasConfig",
        "JornadasInspeccion",
        "Inspecciones",
        "RespuestasChecklist",
        "Piezas",
        "EquipoPiezaInstalada",
        "Mantenimientos",
        "MantenimientoDetalle",
        "Despiece",
        "DespieceMarcador",
        "InspeccionPiezaFalla",
        "CatalogoCodigos",
        "PiezaCodigo",
        "OrdenCompra",
        "OrdenCompraLinea",
      ];

      for (const table of tablesToReset) {
        await tx.$executeRawUnsafe(
          `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 1))`,
        );
      }
    });

    for (const a of archivos) await escribirArchivo(a.ruta, a.datos);

    return NextResponse.json({
      message:
        archivos.length > 0
          ? `Base de datos restaurada correctamente (${archivos.length} ${archivos.length === 1 ? "imagen de plano" : "imágenes de planos"})`
          : "Base de datos restaurada correctamente",
    });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al restaurar el backup: " + error.message },
      { status: 500 },
    );
  }
}
