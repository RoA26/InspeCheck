import prisma from "../lib/prisma";

async function main() {
  console.log("Iniciando la siembra (seed) de la base de datos...");

  // 1. Limpieza de tablas (en orden inverso de relaciones)
  await prisma.canones.deleteMany({});
  await prisma.modelos.deleteMany({});
  await prisma.ubicaciones.deleteMany({});
  await prisma.usuarios.deleteMany({});

  console.log("Tablas limpiadas correctamente.");

  // 2. Sembrar Usuarios
  const usuarios = await Promise.all([
    prisma.usuarios.create({
      data: { user: "admin", password: "1234", role: "admin" },
    }),
    prisma.usuarios.create({
      data: { user: "usuario", password: "1234", role: "usuario" },
    }),
    prisma.usuarios.create({
      data: { user: "ingeniero", password: "1234", role: "ingeniero" },
    }),
  ]);
  console.log(`Usuarios creados: ${usuarios.length}`);

  // 3. Sembrar Ubicaciones
  const ubicacionesNombres = [
    "CICLON 4, DUCTO 3 Y CICLON 5",
    "RAIZER",
    "HORNO",
    "CAMARA DE HUMUS",
    "ENFRIADOR",
    "TOLVA 511",
    "TOLVA 512",
  ];

  const ubicacionesMap: Record<string, any> = {};
  for (const nombre of ubicacionesNombres) {
    const ub = await prisma.ubicaciones.create({
      data: { nombre, descripcion: `Ubicación ${nombre}`, activo: true },
    });
    ubicacionesMap[nombre] = ub;
  }
  console.log("Ubicaciones creadas correctamente.");

  // 4. Sembrar Modelos
  const modeloDestroy = await prisma.modelos.create({
    data: { nombre: "DESTROY", descripcion: "Modelo de cañón tipo DESTROY" },
  });
  const modeloXhv = await prisma.modelos.create({
    data: { nombre: "XHV", descripcion: "Modelo de cañón tipo XHV" },
  });
  console.log("Modelos creados (DESTROY, XHV).");

  // 5. Sembrar Cañones
  const canonesDataRaw = [
    // CICLON 4, DUCTO 3 Y CICLON 5
    { codigo: "A01-21", tipo: "DESTROY", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-22", tipo: "DESTROY", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-20", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-19", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-14", tipo: "DESTROY", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-13", tipo: "DESTROY", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-17", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-16", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-15", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A01-18", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A02-23", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A02-25", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A02-24", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A02-17", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A02-18", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A02-19", tipo: "XHV", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },
    { codigo: "A02-04", tipo: "DESTROY", ubicacion: "CICLON 4, DUCTO 3 Y CICLON 5" },

    // RAIZER
    { codigo: "A01-34", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-28", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "SIGIC", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-15", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-03", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-06", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-08", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-33", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-34", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-01", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-20", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-14", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-16", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A01-35", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A01-08", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A01-07", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-09", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-08", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-31", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "AO2-32", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-11", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-13", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-30", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-27", tipo: "DESTROY", ubicacion: "RAIZER" },
    { codigo: "A02-10", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-12", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-09", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "RECUPER", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-07", tipo: "XHV", ubicacion: "RAIZER" },
    { codigo: "A02-29", tipo: "DESTROY", ubicacion: "RAIZER" },

    // HORNO
    { codigo: "N-6", tipo: "DESTROY", ubicacion: "HORNO" },
    { codigo: "A01-12", tipo: "DESTROY", ubicacion: "HORNO" },
    { codigo: "A01-27", tipo: "XHV", ubicacion: "HORNO" },
    { codigo: "A01-05", tipo: "DESTROY", ubicacion: "HORNO" },
    { codigo: "A01-04", tipo: "DESTROY", ubicacion: "HORNO" },
    { codigo: "A01-21", tipo: "DESTROY", ubicacion: "HORNO" },
    { codigo: "O4", tipo: "DESTROY", ubicacion: "HORNO" },

    // ENFRIADOR
    { codigo: "O7", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "O8", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "Y-7A", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "O9", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "Y-18", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "Y-20", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "Y-19", tipo: "XHV", ubicacion: "ENFRIADOR" },
    { codigo: "Y-21", tipo: "XHV", ubicacion: "ENFRIADOR" },
    { codigo: "Y-23", tipo: "XHV", ubicacion: "ENFRIADOR" },
    { codigo: "N-7", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "Y-17", tipo: "XHV", ubicacion: "ENFRIADOR" },
    { codigo: "Y-15", tipo: "XHV", ubicacion: "ENFRIADOR" },
    { codigo: "Y-12", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "Y-13", tipo: "XHV", ubicacion: "ENFRIADOR" },
    { codigo: "Y-14", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "SIGIC", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "O5", tipo: "DESTROY", ubicacion: "ENFRIADOR" },
    { codigo: "O6", tipo: "DESTROY", ubicacion: "ENFRIADOR" },

    // CAMARA DE HUMUS
    { codigo: "A01-09", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-06", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-29", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-05", tipo: "XHV", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "O3", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-26", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-01", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "N-5", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A02-23", tipo: "XHV", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-02", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "O1", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-03", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-25", tipo: "XHV", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "O4", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-21", tipo: "XHV", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "N-1", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "N-2", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "N-3", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "N-4", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },
    { codigo: "A01-10", tipo: "DESTROY", ubicacion: "CAMARA DE HUMUS" },

    // TOLVA 511
    { codigo: "TW511-01", tipo: "DESTROY", ubicacion: "TOLVA 511" },
    { codigo: "TW511-02", tipo: "XHV", ubicacion: "TOLVA 511" },
    { codigo: "TW511-03", tipo: "XHV", ubicacion: "TOLVA 511" },
    { codigo: "TW511-04", tipo: "DESTROY", ubicacion: "TOLVA 511" },
    { codigo: "TW511-05", tipo: "DESTROY", ubicacion: "TOLVA 511" },
    { codigo: "TW511-06", tipo: "DESTROY", ubicacion: "TOLVA 511" },

    // TOLVA 512
    { codigo: "TW512-01", tipo: "DESTROY", ubicacion: "TOLVA 512" },
    { codigo: "TW512-02", tipo: "XHV", ubicacion: "TOLVA 512" },
    { codigo: "TW512-03", tipo: "DESTROY", ubicacion: "TOLVA 512" },
    { codigo: "TW512-04", tipo: "DESTROY", ubicacion: "TOLVA 512" },
    { codigo: "TW512-05", tipo: "DESTROY", ubicacion: "TOLVA 512" },
    { codigo: "TW512-06", tipo: "XHV", ubicacion: "TOLVA 512" },
    { codigo: "O10", tipo: "DESTROY", ubicacion: "TOLVA 512" },
    { codigo: "24", tipo: "DESTROY", ubicacion: "TOLVA 512" },
    { codigo: "28", tipo: "DESTROY", ubicacion: "TOLVA 512" },
  ];

  // Lleva cuenta del orden de cada cañón por ubicación
  const ordenPorUbicacion: Record<string, number> = {};
  
  // Mantiene los códigos que ya han sido insertados para resolver colisiones automáticamente
  const codigosVistos = new Set<string>();

  for (const raw of canonesDataRaw) {
    const ub = ubicacionesMap[raw.ubicacion];
    const mod = raw.tipo === "DESTROY" ? modeloDestroy : modeloXhv;

    // Lógica dinámica de resolución de duplicados globales
    let codigoUnico = raw.codigo;
    let sufijo = 2;
    while (codigosVistos.has(codigoUnico)) {
      codigoUnico = `${raw.codigo}-${sufijo}`;
      sufijo++;
    }
    codigosVistos.add(codigoUnico);

    if (!ordenPorUbicacion[raw.ubicacion]) {
      ordenPorUbicacion[raw.ubicacion] = 1;
    } else {
      ordenPorUbicacion[raw.ubicacion] += 1;
    }

    const ordenActual = ordenPorUbicacion[raw.ubicacion];

    await prisma.canones.create({
      data: {
        codigo: codigoUnico,
        serie: `SR-${codigoUnico.replace("-", "")}`,
        modeloId: mod.id,
        ubicacionId: ub.id,
        estado: "activo",
        descripcion: `Cañón tipo ${raw.tipo} ubicado en ${raw.ubicacion}`,
        orden: ordenActual,
      },
    });
  }

  console.log(`Cañones sembrados con éxito: ${canonesDataRaw.length}`);
  console.log("¡Siembra de datos finalizada!");
}

main()
  .catch((e) => {
    console.error("Error al sembrar la base de datos:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
