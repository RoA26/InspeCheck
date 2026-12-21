import { DIAGRAMAS_DESPIECE } from "@/lib/despiece-data";
import { PLANTILLA_CANON_AIRE } from "@/lib/hoja-vida";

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

// Columnas de la hoja de vida fija anterior, en el orden de PLANTILLA_CANON_AIRE
const CAMPOS_HEREDADOS = ["presionSET", "presionREAL", "tiempoLlenado", "temperaturaAmb"];
const FALLAS_HEREDADAS = [
  "disparoDebil",
  "presionFueraRango",
  "fugasNeumaticas",
  "tiempoLlenadoExcesivo",
  "solenoideSinRespuesta",
  "tornillosSueltos",
  "manometroDañado",
  "silenciadorDañado",
];

/**
 * Convierte las hojas de vida fijas (una fila por equipo, columnas a1..d3 y
 * casillas de fallas) en plantillas por tipo y registros, igual que la
 * migración 20261220190000_hoja_vida_por_tipo.
 */
function convertirHojasHeredadas(hojas: Fila[], tiposEquipo: Fila[], equipos: Fila[]) {
  const tipoPorEquipo = new Map<number, number>(equipos.map((e) => [Number(e.id), Number(e.tipoEquipoId)]));
  const tipos = new Set<number>(
    tiposEquipo.filter((t) => t.nombre === TIPO_HEREDADO.nombre).map((t) => Number(t.id))
  );
  for (const h of hojas) {
    const tipo = tipoPorEquipo.get(Number(h.equipoId));
    if (tipo) tipos.add(tipo);
  }

  const ahora = new Date().toISOString();
  const r: Record<string, Fila[]> = {
    hojaVidaPlantillas: [], hojaVidaSecciones: [], hojaVidaItems: [], hojaVidaCampos: [], hojaVidaFallas: [],
    hojaVidaRegistros: [], hojaVidaRegistroItems: [], hojaVidaRegistroCampos: [], hojaVidaRegistroFallas: [],
  };
  // Por tipo: ids del ítem (por código), campo y falla (por posición)
  const ids = new Map<number, { items: Map<string, number>; campos: number[]; fallas: number[] }>();

  for (const tipoEquipoId of tipos) {
    const plantillaId = r.hojaVidaPlantillas.length + 1;
    r.hojaVidaPlantillas.push({ id: plantillaId, tipoEquipoId, createdAt: ahora, updatedAt: ahora });
    const mapa = { items: new Map<string, number>(), campos: [] as number[], fallas: [] as number[] };
    PLANTILLA_CANON_AIRE.secciones.forEach((s, si) => {
      const seccionId = r.hojaVidaSecciones.length + 1;
      r.hojaVidaSecciones.push({ id: seccionId, plantillaId, codigo: s.codigo, nombre: s.nombre, orden: si + 1 });
      s.items.forEach((i, ii) => {
        const id = r.hojaVidaItems.length + 1;
        r.hojaVidaItems.push({ id, seccionId, codigo: i.codigo, nombre: i.nombre, criterio: i.criterio, metodo: i.metodo, orden: ii + 1, activo: true });
        mapa.items.set(i.codigo.toLowerCase(), id);
      });
    });
    PLANTILLA_CANON_AIRE.campos.forEach((c, ci) => {
      const id = r.hojaVidaCampos.length + 1;
      r.hojaVidaCampos.push({ id, plantillaId, nombre: c.nombre, unidad: c.unidad, tipo: c.tipo, orden: ci + 1, activo: true });
      mapa.campos.push(id);
    });
    PLANTILLA_CANON_AIRE.fallas.forEach((f, fi) => {
      const id = r.hojaVidaFallas.length + 1;
      r.hojaVidaFallas.push({ id, plantillaId, nombre: f.nombre, orden: fi + 1, activo: true });
      mapa.fallas.push(id);
    });
    ids.set(tipoEquipoId, mapa);
  }

  for (const h of hojas) {
    const mapa = ids.get(tipoPorEquipo.get(Number(h.equipoId)) ?? -1);
    if (!mapa) continue; // equipo inexistente en el respaldo
    const registroId = r.hojaVidaRegistros.length + 1;
    const fecha = h.fecha ?? h.createdAt ?? ahora;
    r.hojaVidaRegistros.push({
      id: registroId,
      equipoId: h.equipoId,
      fecha,
      hrsOperacion: h.hrsOperacion ?? null,
      inspector: h.inspector ?? null,
      turno: h.turno ?? null,
      planta: h.planta ?? null,
      codigoEquipo: h.codigoEquipo ?? null,
      modelo: h.modelo ?? null,
      ubicacion: h.ubicacion ?? null,
      observaciones: h.observaciones ?? null,
      tecnico: h.tecnico ?? null,
      firma: h.firma ?? null,
      hora: h.hora ?? null,
      createdAt: fecha,
      updatedAt: ahora,
    });
    for (const [codigo, itemId] of mapa.items) {
      const estado = h[`${codigo}Estado`] ?? null;
      const observacion = h[`${codigo}Observacion`] ?? null;
      if (estado !== null || observacion !== null) {
        r.hojaVidaRegistroItems.push({ registroId, itemId, estado, observacion });
      }
    }
    CAMPOS_HEREDADOS.forEach((col, k) => {
      if (h[col] !== null && h[col] !== undefined) {
        r.hojaVidaRegistroCampos.push({ registroId, campoId: mapa.campos[k], valor: String(h[col]) });
      }
    });
    FALLAS_HEREDADAS.forEach((col, k) => {
      if (h[col] === true) r.hojaVidaRegistroFallas.push({ registroId, fallaId: mapa.fallas[k] });
    });
  }
  return r;
}

/**
 * Lleva un respaldo al formato actual. Acepta los respaldos anteriores a los
 * tipos de equipo (claves "canones", "canonPiezaInstalada", campos "canonId"):
 * en ese caso todos los modelos y equipos quedan en el tipo "Cañón de aire".
 * También acepta la hoja de vida fija ("hojaVidaCanon" / "hojaVidaEquipo"),
 * que se convierte en plantillas y registros.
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

  const hojaVida = data.hojaVidaPlantillas
    ? {}
    : convertirHojasHeredadas(
        renombrar(
          renombrar(data.hojaVidaEquipo ?? data.hojaVidaCanon, "canonId", "equipoId"),
          "codigoCanon",
          "codigoEquipo"
        ),
        tiposEquipo,
        equipos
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

  // Las tablas fijas anteriores ya quedaron convertidas
  const resto = { ...data };
  delete resto.hojaVidaEquipo;
  delete resto.hojaVidaCanon;
  return {
    ...resto,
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
    ...hojaVida,
    despieceCoordenadas,
  };
}
