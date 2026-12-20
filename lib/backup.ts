import { DIAGRAMAS_DESPIECE } from "@/lib/despiece-data";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Fila = Record<string, any>;

const TIPO_HEREDADO = {
  nombre: "Cañón de aire",
  descripcion: "Cañones de aire para limpieza de ductos, ciclones y tolvas",
  icono: "wind",
  activo: true,
};

// Renombra una propiedad de cada fila (si existe y la nueva no)
function renombrar(filas: Fila[] | undefined, de: string, a: string): Fila[] {
  return (filas ?? []).map((fila) => {
    if (!(de in fila) || a in fila) return fila;
    const { [de]: valor, ...resto } = fila;
    return { ...resto, [a]: valor };
  });
}

/**
 * Lleva un respaldo al formato actual. Acepta los respaldos anteriores a los
 * tipos de equipo (claves "canones", "canonPiezaInstalada", campos "canonId"):
 * en ese caso todos los modelos y equipos quedan en el tipo "Cañón de aire".
 */
export function normalizarBackup(data: Fila): Fila {
  const esHeredado = !data.tiposEquipo;

  let tiposEquipo: Fila[] = data.tiposEquipo ?? [];
  let modelos: Fila[] = data.modelos ?? [];
  if (esHeredado) {
    const ahora = new Date().toISOString();
    tiposEquipo = [{ id: 1, ...TIPO_HEREDADO, createdAt: ahora, updatedAt: ahora }];
    modelos = modelos.map((m) => ({ ...m, tipoEquipoId: m.tipoEquipoId ?? 1 }));
  }

  // Tipo de cada equipo = tipo de su modelo
  const tipoPorModelo = new Map<number, number>(
    modelos.map((m) => [Number(m.id), Number(m.tipoEquipoId)])
  );
  const equipos = (data.equipos ?? data.canones ?? []).map((e: Fila) => ({
    ...e,
    tipoEquipoId: e.tipoEquipoId ?? tipoPorModelo.get(Number(e.modeloId)),
  }));

  const hojasVida = renombrar(
    renombrar(data.hojaVidaEquipo ?? data.hojaVidaCanon, "canonId", "equipoId"),
    "codigoCanon",
    "codigoEquipo"
  );

  // Despiece: "canonId" era la clave del diagrama
  const modeloPorNombre = new Map<string, number>(
    modelos.map((m) => [String(m.nombre).toLowerCase(), Number(m.id)])
  );
  const despieceCoordenadas = renombrar(data.despieceCoordenadas, "canonId", "clave").map(
    (d) => {
      if (d.modeloId !== undefined) return d;
      const nombre = DIAGRAMAS_DESPIECE[String(d.clave).toLowerCase()]?.modeloNombre;
      return { ...d, modeloId: nombre ? modeloPorNombre.get(nombre.toLowerCase()) ?? null : null };
    }
  );

  return {
    ...data,
    tiposEquipo,
    modelos,
    equipos,
    inspecciones: renombrar(data.inspecciones, "canonId", "equipoId"),
    alertasConfig: renombrar(data.alertasConfig, "canonId", "equipoId"),
    mantenimientos: renombrar(data.mantenimientos, "canonId", "equipoId"),
    equipoPiezaInstalada: renombrar(
      data.equipoPiezaInstalada ?? data.canonPiezaInstalada,
      "canonId",
      "equipoId"
    ),
    hojaVidaEquipo: hojasVida,
    despieceCoordenadas,
  };
}
