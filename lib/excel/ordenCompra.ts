import ExcelJS from "exceljs";
import { BRAND } from "@/lib/brand";
import { ETIQUETA_ESTADO, SIN_CODIGO, requiereAviso } from "@/lib/codigos";
import { ETIQUETA_ESTADO_ORDEN, encabezadosLineas, fechaCorta, fechaHora, type OrdenCompraJson } from "@/lib/ordenes-tipos";
import { COLOR, bordeFino, conMarca, filaEncabezados, filaTitulo, relleno } from "@/lib/excel/estilos";
import { filaLogos, imagenesExcel, pieDocumento } from "@/lib/excel/logos";

/**
 * Excel de una orden de compra: encabezado con los datos de la orden y la
 * tabla de líneas (ítem, pieza, modelo, código del cliente, SKU Poliway,
 * cantidad). Sin precios. Mismo contenido que la versión para imprimir,
 * con los logos arriba y el pie «Generado con InspeCheck».
 */

// A ítem | B pieza | C modelo | D n.º despiece | E código cliente | F aviso | G SKU | H cantidad | I observación
const COLUMNAS = 9;

export async function libroOrdenCompra(orden: OrdenCompraJson): Promise<ExcelJS.Workbook> {
  const libro = new ExcelJS.Workbook();
  libro.creator = BRAND.nombre;
  const ws = libro.addWorksheet("Orden de compra", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    views: [{ showGridLines: false }],
  });
  ws.columns = [
    { width: 6 }, { width: 40 }, { width: 14 }, { width: 11 }, { width: 18 },
    { width: 11 }, { width: 24 }, { width: 10 }, { width: 34 },
  ];

  const img = await imagenesExcel(libro);
  filaLogos(ws, img, 1, COLUMNAS);

  const anulada = orden.estado === "ANULADA";
  filaTitulo(ws, conMarca(`ORDEN DE COMPRA ${orden.numero}${anulada ? " · ANULADA" : ""}`), COLUMNAS);
  ws.addRow([]);

  const pares: [string, string][] = [
    ["Número", orden.numero],
    ["Fecha", fechaCorta(orden.fecha)],
    ["Estado", ETIQUETA_ESTADO_ORDEN[orden.estado]],
    ["Códigos de", orden.catalogoCliente.nombre],
    ["Ubicación", orden.ubicacion?.nombre ?? "—"],
    ["Jornada de origen", orden.jornada ? `#${orden.jornada.id} · ${fechaCorta(orden.jornada.fecha)}` : "—"],
    ["Creada por", orden.creadaPor.user],
    [
      orden.estado === "ANULADA" ? "Anulada por" : "Emitida por",
      orden.estado === "ANULADA"
        ? `${orden.anuladaPor?.user ?? ""} · ${fechaHora(orden.anuladaAt)}`
        : orden.emitidaPor
          ? `${orden.emitidaPor.user} · ${fechaHora(orden.emitidaAt)}`
          : "—",
    ],
  ];
  for (let i = 0; i < pares.length; i += 2) {
    const [e1, v1] = pares[i];
    const [e2, v2] = pares[i + 1] ?? ["", ""];
    const fila = ws.addRow([e1, "", v1, "", "", e2, "", v2]);
    ws.mergeCells(fila.number, 1, fila.number, 2);
    ws.mergeCells(fila.number, 3, fila.number, 5);
    ws.mergeCells(fila.number, 6, fila.number, 7);
    ws.mergeCells(fila.number, 8, fila.number, 9);
    for (const col of [1, 6]) {
      const c = fila.getCell(col);
      c.font = { bold: true, size: 9, color: { argb: COLOR.grafitoMedio } };
      c.fill = relleno(COLOR.gris);
    }
    for (const col of [1, 3, 6, 8]) fila.getCell(col).border = bordeFino;
  }
  if (anulada && orden.motivoAnulacion) {
    const f = ws.addRow(["Motivo de anulación", "", orden.motivoAnulacion]);
    ws.mergeCells(f.number, 1, f.number, 2);
    ws.mergeCells(f.number, 3, f.number, COLUMNAS);
    f.getCell(1).font = { bold: true, size: 9, color: { argb: COLOR.falla } };
    f.getCell(1).fill = relleno(COLOR.gris);
    f.getCell(3).font = { color: { argb: COLOR.falla } };
    f.getCell(3).alignment = { wrapText: true };
  }
  if (orden.observacion) {
    const f = ws.addRow(["Observación", "", orden.observacion]);
    ws.mergeCells(f.number, 1, f.number, 2);
    ws.mergeCells(f.number, 3, f.number, COLUMNAS);
    f.getCell(1).font = { bold: true, size: 9, color: { argb: COLOR.grafitoMedio } };
    f.getCell(1).fill = relleno(COLOR.gris);
    f.getCell(3).alignment = { wrapText: true, vertical: "top" };
  }
  ws.addRow([]);

  filaEncabezados(ws, encabezadosLineas(orden.catalogoCliente.nombre));
  for (const l of orden.lineas) {
    const aviso = requiereAviso(l.estadoCodigo) && l.codigoCliente ? ETIQUETA_ESTADO[l.estadoCodigo!] : "";
    const fila = ws.addRow([
      l.item,
      l.nombrePieza,
      l.modeloNombre,
      l.itemNumero ?? "",
      l.codigoCliente ?? SIN_CODIGO,
      aviso,
      l.skuPoliway ?? "",
      l.cantidad,
      l.observacion ?? "",
    ]);
    fila.eachCell({ includeEmpty: true }, (c, col) => {
      c.border = bordeFino;
      c.font = { size: 10 };
      c.alignment = { vertical: "middle", wrapText: true, horizontal: [1, 4, 6, 8].includes(col) ? "center" : "left" };
    });
    fila.getCell(5).font = l.codigoCliente
      ? { size: 10, bold: true, name: "Consolas" }
      : { size: 10, italic: true, color: { argb: "FF9CA3AF" } };
    fila.getCell(7).font = { size: 10, name: "Consolas" };
    fila.getCell(8).font = { size: 11, bold: true };
    if (aviso) {
      fila.getCell(6).font = { size: 9, bold: true, color: { argb: COLOR.aviso } };
      fila.getCell(6).fill = relleno(COLOR.avisoClaro);
    }
  }

  const total = ws.addRow(["", "", "", "", "", "", "Total de unidades", orden.totalUnidades, ""]);
  total.getCell(7).font = { bold: true, size: 10 };
  total.getCell(7).alignment = { horizontal: "right" };
  total.getCell(8).font = { bold: true, size: 11 };
  total.getCell(8).alignment = { horizontal: "center" };
  total.getCell(8).border = bordeFino;

  pieDocumento(ws, img, total.number + 2);
  return libro;
}
