const { Client } = require("pg");
const ExcelJS = require("exceljs");
const path = require("path");
const fs = require("fs");

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });
  
  try {
    await client.connect();
    console.log("DB Conectada");

    const jornadaRes = await client.query('SELECT * FROM "JornadasInspeccion" WHERE id = 1');
    const jornada = jornadaRes.rows[0];
    console.log("Jornada:", jornada);

    const inspRes = await client.query(`
      SELECT i.*, 
             c.codigo as canon_codigo, 
             m.nombre as modelo_nombre
      FROM "Inspecciones" i
      JOIN "Canones" c ON i."canonId" = c.id
      JOIN "Modelos" m ON c."modeloId" = m.id
      WHERE i."jornadaId" = 1
    `);
    const inspecciones = inspRes.rows;
    console.log("Cantidad de inspecciones:", inspecciones.length);

    const templatePath = path.join(__dirname, "..", "templates", "formato_inspeccion.xlsx");
    console.log("Plantilla ruta:", templatePath, fs.existsSync(templatePath));

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    console.log("Excel cargado");

    const baseSheet = workbook.getWorksheet(1);
    console.log("Base sheet obtenida");

    // Llenar metadatos
    baseSheet.getCell("C3").value = "Planta";
    baseSheet.getCell("K3").value = "InspeCheck";
    baseSheet.getCell("R3").value = "24/07/2026";
    baseSheet.getCell("W3").value = "DIARIO";
    baseSheet.getCell("AC3").value = "ADMIN";
    baseSheet.getCell("A6").value = `UBICACION: TEST`;

    console.log("Metadatos llenados");

    // Probar clonación si hay paginación
    const sheet2 = workbook.addWorksheet("Parte 2");
    console.log("Página 2 creada");

    baseSheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
      const newRow = sheet2.getRow(rowNumber);
      newRow.values = row.values;
      
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const newCell = newRow.getCell(colNumber);
        newCell.style = cell.style;
      });
      newRow.height = row.height;
    });
    console.log("Copia de filas finalizada");

    if (baseSheet.model.merges) {
      baseSheet.model.merges.forEach((merge) => {
        sheet2.mergeCells(merge);
      });
      console.log("Fusiones copiadas");
    }

    baseSheet.columns.forEach((col, idx) => {
      if (col) {
        const targetCol = sheet2.getColumn(idx + 1);
        targetCol.width = col.width;
      }
    });
    console.log("Columnas copiadas");

    const outPath = path.join(__dirname, "test_out.xlsx");
    await workbook.xlsx.writeFile(outPath);
    console.log("Escrito exitosamente en:", outPath);

  } catch (err) {
    console.error("ERROR EN EL SCRIPT:", err);
  } finally {
    await client.end();
  }
}

main();
