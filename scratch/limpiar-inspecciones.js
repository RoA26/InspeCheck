const { Client } = require("pg");

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });
  
  try {
    await client.connect();
    console.log("Conectado exitosamente a la base de datos.");

    console.log("Iniciando eliminación de datos transaccionales...");

    // Eliminar en orden inverso de dependencias para evitar violaciones de clave foránea
    console.log("1. Eliminando respuestas de checklist...");
    await client.query('DELETE FROM "RespuestasChecklist"');

    console.log("2. Eliminando inspecciones de cañones...");
    await client.query('DELETE FROM "Inspecciones"');

    console.log("3. Eliminando jornadas de inspección...");
    await client.query('DELETE FROM "JornadasInspeccion"');

    // Reiniciar las secuencias correspondientes para que los autoincrementables vuelvan a empezar en 1
    console.log("4. Reiniciando secuencias de auto-incremento...");
    await client.query(`SELECT setval(pg_get_serial_sequence('"RespuestasChecklist"', 'id'), 1, false)`);
    await client.query(`SELECT setval(pg_get_serial_sequence('"Inspecciones"', 'id'), 1, false)`);
    await client.query(`SELECT setval(pg_get_serial_sequence('"JornadasInspeccion"', 'id'), 1, false)`);

    console.log("¡Limpieza de jornadas finalizada con éxito!");
    console.log("Los usuarios, cañones, modelos, ubicaciones y checklists quedaron intactos.");
  } catch (err) {
    console.error("Error durante la limpieza de datos:", err);
  } finally {
    await client.end();
  }
}

main();
