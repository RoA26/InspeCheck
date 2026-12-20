const { Client } = require("pg");

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });
  try {
    await client.connect();
    console.log("Conectado exitosamente.");
    
    const tables = [
      "Usuarios",
      "Ubicaciones",
      "Modelos",
      "ChecklistItems",
      "Canones",
      "JornadasInspeccion",
      "Inspecciones",
      "RespuestasChecklist"
    ];
    
    for (const table of tables) {
      const resSeq = await client.query(`SELECT pg_get_serial_sequence('"${table}"', 'id')`);
      const seqName = resSeq.rows[0].pg_get_serial_sequence;
      if (seqName) {
        await client.query(`SELECT setval('${seqName}', COALESCE((SELECT MAX(id) FROM "${table}"), 1))`);
        console.log(`Secuencia resetada para tabla "${table}": ${seqName}`);
      } else {
        console.log(`No se encontró secuencia para tabla "${table}"`);
      }
    }
    console.log("¡Todas las secuencias fueron sincronizadas!");
  } catch (err) {
    console.error("Error:", err);
  } finally {
    await client.end();
  }
}

main();
