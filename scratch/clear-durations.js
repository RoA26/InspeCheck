const { Client } = require("pg");

async function main() {
  const connectionString = process.env.DATABASE_URL;
  const client = new Client({ connectionString });
  await client.connect();

  try {
    console.log("Actualizando la duración de todas las piezas a NULL (Indefinido)...");
    const res = await client.query('UPDATE "Piezas" SET "duracionDias" = NULL');
    console.log(`¡Actualización exitosa! Se configuraron ${res.rowCount} piezas como duración indefinida (N/A).`);
  } catch (err) {
    console.error("Error al actualizar duraciones:", err);
  } finally {
    await client.end();
  }
}

main();
