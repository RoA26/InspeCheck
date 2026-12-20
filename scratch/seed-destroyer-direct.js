const { Client } = require("pg");

async function main() {
  const connectionString = process.env.DATABASE_URL;
  const client = new Client({ connectionString });
  await client.connect();

  const piezasDestroyer = [
    { itemNumero: 1, nombre: "TAPA VÁLVULA DESTROYER", codigoParte: "2CAR-TPA-DES-AL", duracionDias: null },
    { itemNumero: 2, nombre: "COJINETE DE BRONCE", codigoParte: "2CAR-BU-DES-BRO", duracionDias: null },
    { itemNumero: 3, nombre: "RESORTE DE VÁLVULA DE ESCAPE", codigoParte: "2CAR-MO-VED-A", duracionDias: null },
    { itemNumero: 4, nombre: "PISTÓN VÁLVULA DE ESCAPE", codigoParte: "2CAR-PT-VED-AL", duracionDias: null },
    { itemNumero: 5, nombre: "DIAFRÁGMA VALVULA DE ESCAPE", codigoParte: "2CAR-DER-DES-PU", duracionDias: null },
    { itemNumero: 6, nombre: "ÉMBOLO VALVULA D ESCAPE", codigoParte: "2CAR-EV-VED-ALT", duracionDias: null },
    { itemNumero: 7, nombre: "ARANDELA DE PRESIÓN DE 1/4\"", codigoParte: "5FIX-AR-P-1/4-AG", duracionDias: null },
    { itemNumero: 8, nombre: "TORNILLO GALVANIZADO DE 1/4\" x 7/8\"", codigoParte: "5FIX-PF-SX-1/4X7/8-AG", duracionDias: null },
    { itemNumero: 9, nombre: "EMBOLO DE DISPARO MANUAL", codigoParte: "2CAR-ED-VED-AL", duracionDias: null },
    { itemNumero: 10, nombre: "ANILLO \"O\"RING TAPA VÁLVULA ESCAPE", codigoParte: "5VE-AO-VED-2.86X1.03-BO", duracionDias: null },
    { itemNumero: 11, fontCode: "", nombre: "TAPA VÁLVULA DE ESCAPE", codigoParte: "2CAR-TER-DES-AL", duracionDias: null },
    { itemNumero: 12, nombre: "ANILLO \"O\"RING EMBOLO VALVULA DE ESCAPE", codigoParte: "5VE-AO-VED-0.48X0.13-BO", duracionDias: null },
    { itemNumero: 13, nombre: "PALANCA DE DISPARO MANUAL", codigoParte: "12CAR-EDVED-AL", duracionDias: null },
    { itemNumero: 14, nombre: "PIN PASADOR", codigoParte: "5FIX-PIL1/4X1.1/4", duracionDias: null },
    { itemNumero: 15, nombre: "SEGURO DEL PASADOR", codigoParte: "2CAR-PIS-VED-A", duracionDias: null },
    { itemNumero: 16, nombre: "TORNILLO TAPA VÁLVULA DE ESCAPE", codigoParte: "5FIX-PF-SX-1/4X1-AG", duracionDias: null },
    { itemNumero: 17, nombre: "AMORTIGUADOR DE IMPACTO VÁLVULA", codigoParte: "2CAR-APD-DES-BO", duracionDias: null },
    { itemNumero: 18, nombre: "ANILLO DE IMPACTO RESORTE", codigoParte: "2CAR-AIM-DES-BO", duracionDias: null },
    { itemNumero: 19, nombre: "RESORTE PISTÓN", codigoParte: "2CAR-MO-DES-BO", duracionDias: null },
    { itemNumero: 20, nombre: "PISTÓN", codigoParte: "2CAR-PT-DES-AL", duracionDias: null },
    { itemNumero: 21, nombre: "ANILLO \"O\"RING TAPA VALVULA DESTROYER", codigoParte: "5VE-AO-VED-6.73X0.09-BO", duracionDias: null },
    { itemNumero: 22, nombre: "ASIENTO DEL PISTÓN", codigoParte: "2CAR-SED-DES-AL", duracionDias: null },
    { itemNumero: 23, nombre: "SILENCIADOR", codigoParte: "2CAR-ABAF-DES-AL", duracionDias: null },
    { itemNumero: 24, nombre: "FIJADOR DE TAPA DE 3/8\"", codigoParte: "5FE-TP-SX-3/8-G", duracionDias: null },
    { itemNumero: 25, nombre: "ANILLO \"O\"RING DE SELLADO ASIENTO DE TUBO", codigoParte: "5VE-AO-VED-4.5X0.27-BO", duracionDias: null },
    { itemNumero: 26, nombre: "ANILLO \"O\"RING DE SELLADO ASIENTO PISTÓN", codigoParte: "5VE-AO-VED-7.48X0.1-BO", duracionDias: null }
  ];

  try {
    // 1. Obtener el modelo DESTROY
    const resModelo = await client.query('SELECT id FROM "Modelos" WHERE nombre = $1 LIMIT 1', ["DESTROY"]);
    if (resModelo.rows.length === 0) {
      console.error("No se encontró el modelo DESTROY en la base de datos.");
      return;
    }
    const modeloId = resModelo.rows[0].id;
    console.log(`Modelo DESTROY encontrado con ID: ${modeloId}. Sembrando piezas...`);

    let creadasCount = 0;
    for (const pieza of piezasDestroyer) {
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

    console.log(`¡Siembra completada! Se insertaron ${creadasCount} piezas del Destroyer.`);
  } catch (err) {
    console.error("Error al sembrar:", err);
  } finally {
    await client.end();
  }
}

main();
