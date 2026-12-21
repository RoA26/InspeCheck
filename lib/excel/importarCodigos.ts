import ExcelJS from "exceljs";
import prisma from "@/lib/prisma";
import { normalizar, type EstadoCodigo } from "@/lib/codigos";
import { COLOR, filaEncabezados, relleno } from "@/lib/excel/estilos";

/**
 * Importación de códigos de cliente desde Excel (hoja Importar_InspeCheck o la
 * primera con la columna codigo_cliente). Cada fila se empareja con una pieza:
 *  a) modelo + item_despiece contra Modelos.nombre + Piezas.itemNumero, con el
 *     mapeo de nombres de modelo que elige el usuario;
 *  b) si no, sku_poliway contra Piezas.codigoParte, solo si el SKU es único.
 * No se crean piezas: lo que no empareja se lista para revisarlo.
 */

export const COLUMNAS_IMPORTACION = [
  "cliente",
  "sistema_codigo",
  "codigo_cliente",
  "sku_poliway",
  "modelo",
  "item_despiece",
  "descripcion",
  "estado",
] as const;

export const HOJA_IMPORTACION = "Importar_InspeCheck";
export const MAX_BYTES_IMPORTACION = 5 * 1024 * 1024;
const MAX_FILAS = 5000;

type Columna = (typeof COLUMNAS_IMPORTACION)[number];
export type FilaImportacion = { fila: number } & Record<Columna, string>;

type PiezaResumen = { id: number; nombre: string; itemNumero: number | null; codigoParte: string; modelo: string };

export type ResultadoFila = {
  fila: number;
  codigo: string;
  modeloExcel: string;
  item: string;
  sku: string;
  descripcion: string;
  estadoExcel: string;
  estado: EstadoCodigo;
  pieza?: PiezaResumen;
  via?: "modelo_item" | "sku";
  anterior?: { codigo: string; estado: EstadoCodigo };
  motivo?: string;
};

export type ModeloExcel = {
  clave: string;
  nombre: string;
  filas: number;
  modeloId: number | null;
  automatico: boolean;
};

export type VistaImportacion = {
  hoja: string;
  total: number;
  modelosExcel: ModeloExcel[];
  modelos: { id: number; nombre: string }[];
  nuevas: ResultadoFila[];
  actualizaciones: ResultadoFila[];
  sinCambios: ResultadoFila[];
  noEmparejadas: ResultadoFila[];
};

export class ErrorImportacion extends Error {}

/** Texto de una celda de ExcelJS (número, texto enriquecido, fórmula, enlace o fecha). */
function textoCelda(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v.trim();
  if (typeof v === "boolean") return v ? "1" : "0";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("").trim();
    if ("result" in v) return textoCelda(v.result as ExcelJS.CellValue);
    if ("text" in v) return String(v.text).trim();
  }
  return String(v).trim();
}

const claveColumna = (t: unknown) => normalizar(t).replace(/[\s-]+/g, "_");

/** Lee las filas del libro. Lanza ErrorImportacion si el formato no sirve. */
export async function leerFilas(buffer: ArrayBuffer): Promise<{ hoja: string; filas: FilaImportacion[] }> {
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(buffer);
  } catch {
    throw new ErrorImportacion("El archivo no es un Excel .xlsx válido");
  }

  const tieneCodigo = (ws: ExcelJS.Worksheet) =>
    (ws.getRow(1).values as ExcelJS.CellValue[]).some((v) => claveColumna(textoCelda(v)) === "codigo_cliente");
  const hoja =
    libro.worksheets.find((w) => normalizar(w.name) === normalizar(HOJA_IMPORTACION) && tieneCodigo(w)) ??
    libro.worksheets.find(tieneCodigo);
  if (!hoja) {
    throw new ErrorImportacion(
      `No se encontró una hoja con la columna codigo_cliente. Usa la plantilla (hoja ${HOJA_IMPORTACION}).`,
    );
  }

  const indice = new Map<Columna, number>();
  hoja.getRow(1).eachCell((celda, col) => {
    const clave = claveColumna(textoCelda(celda.value)) as Columna;
    if ((COLUMNAS_IMPORTACION as readonly string[]).includes(clave) && !indice.has(clave)) indice.set(clave, col);
  });
  const tieneModeloItem = indice.has("modelo") && indice.has("item_despiece");
  if (!tieneModeloItem && !indice.has("sku_poliway")) {
    throw new ErrorImportacion("Faltan columnas para emparejar: modelo + item_despiece, o sku_poliway");
  }

  const filas: FilaImportacion[] = [];
  hoja.eachRow((row, n) => {
    if (n === 1) return;
    const f = { fila: n } as FilaImportacion;
    for (const c of COLUMNAS_IMPORTACION) {
      const col = indice.get(c);
      f[c] = col ? textoCelda(row.getCell(col).value) : "";
    }
    if (f.codigo_cliente || f.sku_poliway || f.modelo || f.descripcion) filas.push(f);
  });
  if (filas.length === 0) throw new ErrorImportacion("La hoja no tiene filas con datos");
  if (filas.length > MAX_FILAS) throw new ErrorImportacion(`La hoja tiene más de ${MAX_FILAS} filas`);
  return { hoja: hoja.name, filas };
}

function estadoDesdeExcel(estado: string): EstadoCodigo {
  const e = normalizar(estado);
  if (e === "confirmado") return "CONFIRMADO";
  if (e === "dudoso") return "DUDOSO";
  // revisar, sin_poliway (emparejada a mano) o vacío
  return "REVISAR";
}

// Qué fila gana cuando varias apuntan a la misma pieza
const PRIORIDAD_ESTADO: Record<string, number> = { confirmado: 0, revisar: 1, dudoso: 2 };
const prioridad = (r: ResultadoFila) =>
  (PRIORIDAD_ESTADO[normalizar(r.estadoExcel)] ?? 3) * 10 + (r.via === "modelo_item" ? 0 : 1);

/**
 * Empareja las filas con las piezas y las compara con los códigos guardados
 * del catálogo. mapeo: clave normalizada del modelo del Excel → modeloId
 * (null = no emparejar por modelo). Sin entrada, vale la coincidencia exacta
 * de nombre (sin tildes ni mayúsculas).
 */
export async function vistaPrevia(
  catalogoId: number,
  hoja: string,
  filas: FilaImportacion[],
  mapeo: Record<string, number | null>,
): Promise<VistaImportacion> {
  const [modelos, piezas, guardados] = await Promise.all([
    prisma.modelos.findMany({ select: { id: true, nombre: true }, orderBy: { nombre: "asc" } }),
    prisma.piezas.findMany({
      select: { id: true, nombre: true, itemNumero: true, codigoParte: true, activo: true, modeloId: true, modelo: { select: { nombre: true } } },
    }),
    prisma.piezaCodigo.findMany({ where: { catalogoId }, select: { piezaId: true, codigo: true, estado: true } }),
  ]);

  const modeloPorNombre = new Map(modelos.map((m) => [normalizar(m.nombre), m.id]));
  const modeloIds = new Set(modelos.map((m) => m.id));
  const resumen = (p: (typeof piezas)[number]): PiezaResumen => ({
    id: p.id,
    nombre: p.nombre,
    itemNumero: p.itemNumero,
    codigoParte: p.codigoParte,
    modelo: p.modelo.nombre,
  });

  // Modelos del Excel y a qué modelo de InspeCheck van
  const modelosExcel = new Map<string, ModeloExcel>();
  for (const f of filas) {
    const clave = normalizar(f.modelo);
    if (!clave) continue;
    const m = modelosExcel.get(clave);
    if (m) {
      m.filas++;
      continue;
    }
    const auto = modeloPorNombre.get(clave) ?? null;
    const elegido = clave in mapeo ? mapeo[clave] : auto;
    modelosExcel.set(clave, {
      clave,
      nombre: f.modelo,
      filas: 1,
      modeloId: elegido != null && modeloIds.has(elegido) ? elegido : null,
      automatico: !(clave in mapeo) && auto != null,
    });
  }

  const porModeloItem = new Map<string, (typeof piezas)[number][]>();
  const porSku = new Map<string, (typeof piezas)[number][]>();
  for (const p of piezas) {
    if (p.itemNumero != null) {
      const k = `${p.modeloId}:${p.itemNumero}`;
      porModeloItem.set(k, [...(porModeloItem.get(k) ?? []), p]);
    }
    const sku = normalizar(p.codigoParte);
    if (sku) porSku.set(sku, [...(porSku.get(sku) ?? []), p]);
  }

  const emparejadas: ResultadoFila[] = [];
  const noEmparejadas: ResultadoFila[] = [];

  for (const f of filas) {
    const r: ResultadoFila = {
      fila: f.fila,
      codigo: f.codigo_cliente,
      modeloExcel: f.modelo,
      item: f.item_despiece,
      sku: f.sku_poliway,
      descripcion: f.descripcion,
      estadoExcel: f.estado,
      estado: estadoDesdeExcel(f.estado),
    };
    if (!r.codigo) {
      noEmparejadas.push({ ...r, motivo: "Sin código de cliente" });
      continue;
    }

    const motivos: string[] = [];
    // a) modelo + ítem del despiece
    const modeloId = modelosExcel.get(normalizar(f.modelo))?.modeloId ?? null;
    const item = /^\d+$/.test(f.item_despiece) ? Number(f.item_despiece) : null;
    if (!f.modelo) motivos.push("sin modelo");
    else if (modeloId == null) motivos.push(`modelo «${f.modelo}» sin asignar`);
    else if (item == null) motivos.push(f.item_despiece ? `ítem «${f.item_despiece}» no es un número` : "sin ítem de despiece");
    else {
      const candidatas = porModeloItem.get(`${modeloId}:${item}`) ?? [];
      const activas = candidatas.filter((p) => p.activo);
      const unica = candidatas.length === 1 ? candidatas[0] : activas.length === 1 ? activas[0] : null;
      if (unica) {
        emparejadas.push({ ...r, pieza: resumen(unica), via: "modelo_item" });
        continue;
      }
      const nombreModelo = modelos.find((m) => m.id === modeloId)?.nombre;
      motivos.push(candidatas.length === 0 ? `ítem ${item} no existe en ${nombreModelo}` : `ítem ${item} repetido en ${nombreModelo}`);
    }

    // b) SKU Poliway, solo si es único en la base
    if (f.sku_poliway) {
      const conSku = porSku.get(normalizar(f.sku_poliway)) ?? [];
      if (conSku.length === 1) {
        emparejadas.push({ ...r, pieza: resumen(conSku[0]), via: "sku" });
        continue;
      }
      motivos.push(
        conSku.length === 0
          ? `SKU ${f.sku_poliway} no está en InspeCheck`
          : `SKU ${f.sku_poliway} repetido en ${conSku.length} piezas (${[...new Set(conSku.map((p) => p.modelo.nombre))].join(", ")})`,
      );
    } else {
      motivos.push("sin SKU Poliway");
    }
    const sinPoliway = normalizar(f.estado) === "sin_poliway" ? "Sin equivalente Poliway; " : "";
    noEmparejadas.push({ ...r, motivo: sinPoliway + motivos.join("; ") });
  }

  // Una pieza recibe un solo código por catálogo: gana la fila de mejor estado
  const ganadora = new Map<number, ResultadoFila>();
  for (const r of [...emparejadas].sort((a, b) => prioridad(a) - prioridad(b) || a.fila - b.fila)) {
    const previa = ganadora.get(r.pieza!.id);
    if (!previa) {
      ganadora.set(r.pieza!.id, r);
      continue;
    }
    const igual = normalizar(previa.codigo) === normalizar(r.codigo);
    noEmparejadas.push({
      ...r,
      motivo: `La pieza ${r.pieza!.modelo} ${r.pieza!.itemNumero ?? ""} ya recibe el código de la fila ${previa.fila}${igual ? " (mismo código)" : ` (${previa.codigo})`}`,
      pieza: undefined,
      via: undefined,
    });
  }

  const guardadoDe = new Map(guardados.map((g) => [g.piezaId, g]));
  const nuevas: ResultadoFila[] = [];
  const actualizaciones: ResultadoFila[] = [];
  const sinCambios: ResultadoFila[] = [];
  for (const r of [...ganadora.values()].sort((a, b) => a.fila - b.fila)) {
    const g = guardadoDe.get(r.pieza!.id);
    if (!g) nuevas.push(r);
    else if (g.codigo === r.codigo && g.estado === r.estado) sinCambios.push(r);
    else actualizaciones.push({ ...r, anterior: { codigo: g.codigo, estado: g.estado } });
  }

  return {
    hoja,
    total: filas.length,
    modelosExcel: [...modelosExcel.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    modelos,
    nuevas,
    actualizaciones,
    sinCambios,
    noEmparejadas: noEmparejadas.sort((a, b) => a.fila - b.fila),
  };
}

/** Guarda nuevas y actualizaciones en una sola transacción. */
export async function guardarImportacion(catalogoId: number, vista: VistaImportacion) {
  return prisma.$transaction(async (tx) => {
    if (vista.nuevas.length > 0) {
      await tx.piezaCodigo.createMany({
        data: vista.nuevas.map((r) => ({
          catalogoId,
          piezaId: r.pieza!.id,
          codigo: r.codigo.slice(0, 80),
          estado: r.estado,
          nota: r.descripcion.slice(0, 500) || null,
        })),
      });
    }
    for (const r of vista.actualizaciones) {
      await tx.piezaCodigo.update({
        where: { catalogoId_piezaId: { catalogoId, piezaId: r.pieza!.id } },
        data: { codigo: r.codigo.slice(0, 80), estado: r.estado },
      });
    }
    return { creados: vista.nuevas.length, actualizados: vista.actualizaciones.length };
  });
}

/** Libro con las filas no emparejadas y el motivo, para revisarlas. */
export function libroNoEmparejadas(vista: VistaImportacion): ExcelJS.Workbook {
  const libro = new ExcelJS.Workbook();
  const ws = libro.addWorksheet("No emparejadas", { views: [{ state: "frozen", ySplit: 1 }] });
  filaEncabezados(ws, ["fila", "codigo_cliente", "sku_poliway", "modelo", "item_despiece", "descripcion", "estado", "motivo"], "left");
  for (const r of vista.noEmparejadas) {
    ws.addRow([r.fila, r.codigo, r.sku, r.modeloExcel, r.item, r.descripcion, r.estadoExcel, r.motivo ?? ""]);
  }
  ws.columns = [{ width: 7 }, { width: 16 }, { width: 18 }, { width: 26 }, { width: 13 }, { width: 44 }, { width: 13 }, { width: 60 }];
  ws.getColumn(8).alignment = { wrapText: true, vertical: "top" };
  return libro;
}

/** Plantilla vacía con los encabezados, para cargar códigos de otros clientes. */
export function libroPlantilla(): ExcelJS.Workbook {
  const libro = new ExcelJS.Workbook();
  const ws = libro.addWorksheet(HOJA_IMPORTACION, { views: [{ state: "frozen", ySplit: 1 }] });
  filaEncabezados(ws, [...COLUMNAS_IMPORTACION], "left");
  ws.columns = [{ width: 14 }, { width: 16 }, { width: 16 }, { width: 18 }, { width: 22 }, { width: 14 }, { width: 44 }, { width: 14 }];

  const ayuda = libro.addWorksheet("Instrucciones");
  ayuda.columns = [{ width: 18 }, { width: 90 }];
  const filas: [string, string][] = [
    ["cliente", "Cliente que usa los códigos (informativo; el catálogo destino se elige al importar)."],
    ["sistema_codigo", "Sistema de códigos del cliente (informativo)."],
    ["codigo_cliente", "Código con que el cliente compra la pieza. Obligatorio."],
    ["sku_poliway", "SKU Poliway (Piezas.codigoParte). Se usa si no empareja por modelo + ítem y es único."],
    ["modelo", "Modelo de la pieza; al importar se asigna a un modelo de InspeCheck si el nombre no coincide."],
    ["item_despiece", "Número del ítem en el plano de despiece del modelo."],
    ["descripcion", "Descripción del cliente; queda como nota del código."],
    ["estado", "confirmado, revisar, dudoso o sin_poliway (vacío = revisar)."],
  ];
  const t = ayuda.addRow(["Columna", "Qué va"]);
  t.eachCell((c) => {
    c.font = { bold: true, color: { argb: COLOR.blanco } };
    c.fill = relleno(COLOR.grafitoMedio);
  });
  for (const f of filas) ayuda.addRow(f).getCell(2).alignment = { wrapText: true };
  return libro;
}
