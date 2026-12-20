import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import prisma from "@/lib/prisma";
import { BRAND } from "@/lib/brand";
import { equipoIdDeQuery } from "@/lib/params";
import { cargarEquipoConPlantilla, incluirRegistro, registroAJson } from "@/lib/hoja-vida-db";
import type { RegistroHojaVida } from "@/lib/hoja-vida";

/**
 * Exporta la hoja de vida de un equipo a Excel, generada a partir de la
 * plantilla de su tipo (sin archivo de plantilla fijo).
 * - Hoja 1: un registro (?registroId=, o el más reciente).
 * - Hoja 2: historial con todos los registros del equipo.
 */

const COLOR = {
  grafito: "FF111417",
  grafitoMedio: "FF353B42",
  marca: "FF5C8C27",
  marcaClaro: "FFF3F9EA",
  marcaSuave: "FFE4F2CF",
  gris: "FFF4F5F6",
  borde: "FFD5D9DD",
  falla: "FFB91C1C",
};

const relleno = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const bordeFino: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLOR.borde } },
  left: { style: "thin", color: { argb: COLOR.borde } },
  bottom: { style: "thin", color: { argb: COLOR.borde } },
  right: { style: "thin", color: { argb: COLOR.borde } },
};

// Fechas de calendario guardadas a medianoche UTC
const fechaCorta = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
};
const horaCorta = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const nombreArchivo = (s: string) => s.replace(/[^\w.-]+/g, "_");

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const equipoId = Number(equipoIdDeQuery(url.searchParams));
    if (!equipoId) {
      return NextResponse.json({ message: "equipoId es requerido" }, { status: 400 });
    }
    const datos = await cargarEquipoConPlantilla(equipoId);
    if (!datos) {
      return NextResponse.json({ message: "Equipo no encontrado" }, { status: 404 });
    }
    const { equipo, plantilla } = datos;
    if (!plantilla) {
      return NextResponse.json(
        { message: `El tipo "${equipo.tipoEquipo.nombre}" no tiene hoja de vida configurada` },
        { status: 409 }
      );
    }

    const registros = (
      await prisma.hojaVidaRegistro.findMany({
        where: { equipoId },
        orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
        include: incluirRegistro,
      })
    ).map(registroAJson);
    if (registros.length === 0) {
      return NextResponse.json({ message: "Este equipo aún no tiene registros de hoja de vida" }, { status: 404 });
    }
    const registroId = Number(url.searchParams.get("registroId"));
    const registro = registroId ? registros.find((r) => r.id === registroId) : registros[0];
    if (!registro) {
      return NextResponse.json({ message: "Registro no encontrado" }, { status: 404 });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = BRAND.nombre;
    hojaRegistro(workbook, equipo, plantilla, registro);
    hojaHistorial(workbook, equipo, plantilla, registros);

    const buffer = await workbook.xlsx.writeBuffer();
    const archivo = nombreArchivo(`HojaVida_${equipo.codigo}_${registro.fecha.slice(0, 10)}.xlsx`);
    return new NextResponse(buffer as ArrayBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${archivo}"`,
      },
    });
  } catch (error) {
    console.error("Error al exportar la hoja de vida:", error);
    return NextResponse.json({ message: "Error al generar el Excel de la hoja de vida" }, { status: 500 });
  }
}

type Equipo = NonNullable<Awaited<ReturnType<typeof cargarEquipoConPlantilla>>>["equipo"];
type PlantillaJson = NonNullable<NonNullable<Awaited<ReturnType<typeof cargarEquipoConPlantilla>>>["plantilla"]>;

// Columnas: A # | B tarea | C criterio | D método | E OK | F FALLA | G NA | H observación
function hojaRegistro(wb: ExcelJS.Workbook, equipo: Equipo, plantilla: PlantillaJson, r: RegistroHojaVida) {
  const ws = wb.addWorksheet("Hoja de vida", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    views: [{ showGridLines: false }],
  });
  ws.columns = [
    { width: 6 }, { width: 42 }, { width: 46 }, { width: 16 },
    { width: 7 }, { width: 8 }, { width: 7 }, { width: 38 },
  ];

  const titulo = ws.addRow([`${BRAND.nombre} — HOJA DE VIDA · ${equipo.tipoEquipo.nombre.toUpperCase()}`]);
  ws.mergeCells(titulo.number, 1, titulo.number, 8);
  titulo.height = 30;
  titulo.getCell(1).font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  titulo.getCell(1).fill = relleno(COLOR.grafito);
  titulo.getCell(1).alignment = { vertical: "middle", indent: 1 };
  ws.addRow([]);

  // Datos del registro en pares etiqueta / valor (cuatro pares por fila)
  const pares: [string, string | number][] = [
    ["Equipo", r.codigoEquipo || equipo.codigo],
    ["Modelo", r.modelo || equipo.modelo],
    ["Ubicación", r.ubicacion || equipo.ubicacion],
    ["Planta", r.planta ?? ""],
    ["Fecha", fechaCorta(r.fecha)],
    ["Hrs operación", r.hrsOperacion ?? ""],
    ["Inspector", r.inspector ?? ""],
    ["Turno", r.turno ?? ""],
    ...plantilla.campos
      .filter((c) => c.activo || r.campos.some((v) => v.campoId === c.id))
      .map((c): [string, string | number] => {
        const valor = r.campos.find((v) => v.campoId === c.id)?.valor ?? "";
        const etiqueta = c.unidad ? `${c.nombre} (${c.unidad})` : c.nombre;
        return [etiqueta, c.tipo === "numero" && valor !== "" ? Number(valor) : valor];
      }),
  ];
  for (let i = 0; i < pares.length; i += 2) {
    const [e1, v1] = pares[i];
    const [e2, v2] = pares[i + 1] ?? ["", ""];
    const fila = ws.addRow([e1, "", v1, e2, "", "", "", v2]);
    ws.mergeCells(fila.number, 1, fila.number, 2);
    ws.mergeCells(fila.number, 4, fila.number, 7);
    for (const col of [1, 4]) {
      const c = fila.getCell(col);
      c.font = { bold: true, size: 9, color: { argb: COLOR.grafitoMedio } };
      c.fill = relleno(COLOR.gris);
    }
    for (const col of [1, 3, 4, 8]) fila.getCell(col).border = bordeFino;
    fila.getCell(3).alignment = { horizontal: "left" };
    fila.getCell(8).alignment = { horizontal: "left" };
  }
  ws.addRow([]);

  const encabezado = ws.addRow(["#", "Tarea de verificación", "Criterio de aceptación", "Método", "OK", "FALLA", "NA", "Observaciones"]);
  encabezado.eachCell((c) => {
    c.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
    c.fill = relleno(COLOR.grafitoMedio);
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.border = bordeFino;
  });

  for (const s of plantilla.secciones) {
    const items = s.items.filter((i) => i.activo || r.items.some((v) => v.itemId === i.id));
    if (items.length === 0) continue;
    const filaSeccion = ws.addRow([`${s.codigo ? `${s.codigo}. ` : ""}${s.nombre}`.toUpperCase()]);
    ws.mergeCells(filaSeccion.number, 1, filaSeccion.number, 8);
    filaSeccion.getCell(1).font = { bold: true, size: 10, color: { argb: COLOR.marca } };
    filaSeccion.getCell(1).fill = relleno(COLOR.marcaClaro);
    filaSeccion.getCell(1).border = bordeFino;

    for (const i of items) {
      const v = r.items.find((x) => x.itemId === i.id);
      const marca = (estado: string) => (v?.estado === estado ? "X" : "");
      const fila = ws.addRow([i.codigo, i.nombre, i.criterio ?? "", i.metodo ?? "", marca("OK"), marca("FALLA"), marca("NA"), v?.observacion ?? ""]);
      fila.eachCell({ includeEmpty: true }, (c, col) => {
        c.border = bordeFino;
        c.font = { size: 9 };
        c.alignment = { vertical: "middle", wrapText: true, horizontal: col === 1 || (col >= 5 && col <= 7) ? "center" : "left" };
      });
      fila.getCell(3).font = { size: 9, italic: true, color: { argb: COLOR.grafitoMedio } };
      if (v?.estado === "FALLA") fila.getCell(6).font = { size: 9, bold: true, color: { argb: COLOR.falla } };
      if (v?.estado === "OK") fila.getCell(5).font = { size: 9, bold: true, color: { argb: COLOR.marca } };
    }
  }

  const fallas = plantilla.fallas.filter((f) => f.activo || r.fallas.includes(f.id!));
  if (fallas.length > 0) {
    ws.addRow([]);
    const t = ws.addRow(["FALLAS DETECTADAS"]);
    ws.mergeCells(t.number, 1, t.number, 8);
    t.getCell(1).font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    t.getCell(1).fill = relleno(COLOR.grafitoMedio);
    for (let i = 0; i < fallas.length; i += 2) {
      const celdas = [fallas[i], fallas[i + 1]];
      const fila = ws.addRow([]);
      celdas.forEach((f, k) => {
        if (!f) return;
        const marcada = r.fallas.includes(f.id!);
        const colMarca = k === 0 ? 1 : 4;
        fila.getCell(colMarca).value = marcada ? "X" : "";
        fila.getCell(colMarca).alignment = { horizontal: "center" };
        fila.getCell(colMarca).font = { bold: true, color: { argb: COLOR.falla } };
        fila.getCell(colMarca + 1).value = f.nombre;
        fila.getCell(colMarca + 1).font = { size: 9, bold: marcada };
        fila.getCell(colMarca).border = bordeFino;
      });
      ws.mergeCells(fila.number, 5, fila.number, 8);
    }
  }

  ws.addRow([]);
  const obsTitulo = ws.addRow(["OBSERVACIONES / ACCIÓN TOMADA"]);
  ws.mergeCells(obsTitulo.number, 1, obsTitulo.number, 8);
  obsTitulo.getCell(1).font = { bold: true, size: 10, color: { argb: COLOR.marca } };
  obsTitulo.getCell(1).fill = relleno(COLOR.marcaClaro);
  const obs = ws.addRow([r.observaciones ?? ""]);
  ws.mergeCells(obs.number, 1, obs.number, 8);
  obs.height = 48;
  obs.getCell(1).alignment = { vertical: "top", wrapText: true };
  obs.getCell(1).border = bordeFino;

  ws.addRow([]);
  const firmas = ws.addRow([`TÉCNICO: ${r.tecnico ?? ""}`, "", `FIRMA: ${r.firma ?? ""}`, "", "", "", "", `HORA: ${horaCorta(r.hora)}`]);
  ws.mergeCells(firmas.number, 1, firmas.number, 2);
  ws.mergeCells(firmas.number, 3, firmas.number, 7);
  firmas.eachCell((c) => (c.font = { bold: true, size: 9 }));
}

function hojaHistorial(wb: ExcelJS.Workbook, equipo: Equipo, plantilla: PlantillaJson, registros: RegistroHojaVida[]) {
  const ws = wb.addWorksheet("Historial", { views: [{ state: "frozen", ySplit: 3, showGridLines: false }] });
  const campos = plantilla.campos.filter((c) => c.activo || registros.some((r) => r.campos.some((v) => v.campoId === c.id)));
  const nombresItem = new Map(plantilla.secciones.flatMap((s) => s.items.map((i) => [i.id, `${i.codigo} ${i.nombre}`.trim()])));
  const nombresFalla = new Map(plantilla.fallas.map((f) => [f.id, f.nombre]));

  const columnas = [
    "Fecha", "Inspector", "Turno", "Hrs operación",
    ...campos.map((c) => (c.unidad ? `${c.nombre} (${c.unidad})` : c.nombre)),
    "Ítems OK", "Ítems en falla", "Detalle de ítems en falla", "Fallas marcadas", "Observaciones", "Técnico",
  ];
  const titulo = ws.addRow([`${BRAND.nombre} — Historial de hoja de vida · ${equipo.codigo} (${equipo.tipoEquipo.nombre})`]);
  ws.mergeCells(titulo.number, 1, titulo.number, columnas.length);
  titulo.getCell(1).font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  titulo.getCell(1).fill = relleno(COLOR.grafito);
  titulo.height = 24;
  ws.addRow([]);
  const encabezado = ws.addRow(columnas);
  encabezado.eachCell((c) => {
    c.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
    c.fill = relleno(COLOR.grafitoMedio);
    c.alignment = { wrapText: true, vertical: "middle" };
    c.border = bordeFino;
  });

  for (const r of registros) {
    const enFalla = r.items.filter((i) => i.estado === "FALLA");
    const fila = ws.addRow([
      fechaCorta(r.fecha),
      r.inspector ?? "",
      r.turno ?? "",
      r.hrsOperacion ?? "",
      ...campos.map((c) => {
        const v = r.campos.find((x) => x.campoId === c.id)?.valor ?? "";
        return c.tipo === "numero" && v !== "" ? Number(v) : v;
      }),
      r.items.filter((i) => i.estado === "OK").length,
      enFalla.length,
      enFalla.map((i) => nombresItem.get(i.itemId) ?? "").join("; "),
      r.fallas.map((id) => nombresFalla.get(id) ?? "").join("; "),
      r.observaciones ?? "",
      r.tecnico ?? "",
    ]);
    fila.eachCell({ includeEmpty: true }, (c) => {
      c.border = bordeFino;
      c.font = { size: 9 };
      c.alignment = { vertical: "top", wrapText: true };
    });
  }
  ws.columns.forEach((col, i) => {
    col.width = i < 4 ? 14 : i >= columnas.length - 4 ? 36 : 14;
  });
}
