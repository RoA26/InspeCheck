const { Client } = require("pg");

async function main() {
  const connectionString = process.env.DATABASE_URL;
  const client = new Client({ connectionString });
  await client.connect();

  const piezasXHV = [
    { itemNumero: 1, nombre: "TANQUE", codigoParte: "4926", duracionDias: null },
    { itemNumero: 2, nombre: "CUERPO VÁLVULA", codigoParte: "397", duracionDias: null },
    { itemNumero: 3, nombre: "TAPA DE VÁLVULA", codigoParte: "387", duracionDias: null },
    { itemNumero: 4, nombre: "RESORTE DE COMPRESIÓN", codigoParte: "428", duracionDias: null },
    { itemNumero: 5, nombre: "PISTÓN CON URETANO", codigoParte: "392", duracionDias: null },
    { itemNumero: 6, nombre: "COJINETE GU TFL 165 x 170 x 75 mm", codigoParte: "546", duracionDias: null },
    { itemNumero: 7, nombre: "ASIENTO DE PISTÓN XHV", codigoParte: "388", duracionDias: null },
    { itemNumero: 8, nombre: "CUERPO VÁLVULA ESCAPE RÁPIDO", codigoParte: "4961", duracionDias: null },
    { itemNumero: 9, nombre: "TAPA VÁLVULA ESCAPE RÁPIDO", codigoParte: "4960", duracionDias: null },
    { itemNumero: 10, nombre: "DIAFRÁGMA VÁLVULA DE ESCAPE RÁPIDO", codigoParte: "391", duracionDias: null },
    { itemNumero: 11, nombre: "ANILLO \"O\"RING 6708", codigoParte: "395", duracionDias: null },
    { itemNumero: 12, nombre: "EMPAQUE VÁLVULA/TANQUE", codigoParte: "4943", duracionDias: null },
    { itemNumero: 13, nombre: "ANILLO \"O\"RING 261", codigoParte: "393", duracionDias: null },
    { itemNumero: 14, nombre: "FLANGE DE SALIDA", codigoParte: "438", duracionDias: null },
    { itemNumero: 15, nombre: "VLAVULA SOLENOIDE 1/4\" @220 V", codigoParte: "514", duracionDias: null },
    { itemNumero: 16, nombre: "MANÓMETRO 1/4\" CON GLICERINA (0-14 BAR)", codigoParte: "516", duracionDias: null },
    { itemNumero: 17, nombre: "VÁLVULA DE SEGURIDAD", codigoParte: "390", duracionDias: null },
    { itemNumero: 18, nombre: "NIPLE", codigoParte: "5060", duracionDias: null }
  ];

  try {
    // 1. Obtener el modelo XHV
    const resModelo = await client.query('SELECT id FROM "Modelos" WHERE nombre = $1 LIMIT 1', ["XHV"]);
    if (resModelo.rows.length === 0) {
      console.error("No se encontró el modelo XHV en la base de datos.");
      return;
    }
    const modeloId = resModelo.rows[0].id;
    console.log(`Modelo XHV encontrado con ID: ${modeloId}. Sembrando piezas...`);

    let creadasCount = 0;
    for (const pieza of piezasXHV) {
      // Verificar si ya existe
      const resExiste = await client.query(
        'SELECT id FROM "Piezas" WHERE "modeloId" = $1 AND "codigoParte" = $2 AND activo = true LIMIT 1',
        [modeloId, pieza.codigoParte]
      );

      if (resExiste.rows.length === 0) {
        await client.query(
          'INSERT INTO "Piezas" ("modeloId", nombre, "codigoParte", "itemNumero", "duracionDias", activo, "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, true, NOW(), NOW())',
          [modeloId, pieza.nombre, pieza.codigoParte, pieza.itemNumero, pieza.duracionDias]
        );
        creadasCount++;
      }
    }

    console.log(`¡Siembra completada! Se insertaron ${creadasCount} piezas del XHV.`);
  } catch (err) {
    console.error("Error al sembrar XHV:", err);
  } finally {
    await client.end();
  }
}

main();
