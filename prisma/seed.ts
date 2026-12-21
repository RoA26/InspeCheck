import prisma from "../lib/prisma";
import { hashPassword } from "../lib/password";
import { crearPlantillaData, PLANTILLA_GENERICA } from "../lib/hoja-vida";
import { DESPIECES_SEMILLA } from "../lib/despiece-data";

/**
 * Semilla de InspeCheck.
 *
 * - No borra datos: se puede ejecutar en cada despliegue sin riesgo.
 * - Crea los usuarios iniciales solo si no existen, con las claves del .env
 *   (SEED_ADMIN_PASSWORD, SEED_USUARIO_PASSWORD, SEED_INGENIERO_PASSWORD).
 * - Si no hay ningún tipo de equipo, crea uno genérico ("Equipo general"),
 *   con una hoja de vida genérica, para registrar equipos desde el primer día.
 * - Carga los despieces de lib/despiece-data.ts en los modelos con ese nombre
 *   que aún no tengan planos (crea las piezas que falten y sus globos).
 * - Con SEED_DEMO=1 crea además datos de ejemplo, solo si no hay ubicaciones.
 */

const TIPO_GENERICO = {
  nombre: "Equipo general",
  descripcion: "Tipo genérico para empezar. Renómbralo o crea los tuyos en Configuración.",
  icono: "cog",
};

const USUARIOS_INICIALES = [
  { user: "admin", role: "admin", variable: "SEED_ADMIN_PASSWORD" },
  { user: "usuario", role: "usuario", variable: "SEED_USUARIO_PASSWORD" },
  { user: "ingeniero", role: "ingeniero", variable: "SEED_INGENIERO_PASSWORD" },
] as const;

async function sembrarUsuarios() {
  for (const { user, role, variable } of USUARIOS_INICIALES) {
    const existente = await prisma.usuarios.findFirst({ where: { user } });
    if (existente) continue;

    const clave = process.env[variable]?.trim();
    if (!clave) {
      console.warn(`Usuario "${user}" no creado: falta ${variable} en el .env.`);
      continue;
    }
    if (clave.length < 8) {
      throw new Error(`${variable} debe tener al menos 8 caracteres.`);
    }

    await prisma.usuarios.create({
      data: { user, role, password: await hashPassword(clave) },
    });
    console.log(`Usuario "${user}" creado.`);
  }
}

async function sembrarTipoGenerico() {
  const existente = await prisma.tipoEquipo.findFirst({ orderBy: { id: "asc" } });
  if (existente) return existente;
  const tipo = await prisma.tipoEquipo.create({
    data: {
      ...TIPO_GENERICO,
      plantillaHojaVida: { create: crearPlantillaData(PLANTILLA_GENERICA) },
    },
  });
  console.log(`Tipo de equipo "${tipo.nombre}" creado, con su hoja de vida.`);
  return tipo;
}

async function sembrarDespieces() {
  for (const semilla of DESPIECES_SEMILLA) {
    const modelo = await prisma.modelos.findFirst({
      where: { nombre: { equals: semilla.modeloNombre, mode: "insensitive" } },
      select: { id: true, nombre: true, _count: { select: { despieces: true } } },
    });
    if (!modelo || modelo._count.despieces > 0) continue;

    await prisma.$transaction(async (tx) => {
      const marcadores = [];
      for (const p of semilla.piezas) {
        const existente = await tx.piezas.findFirst({
          where: { modeloId: modelo.id, itemNumero: p.item },
          orderBy: { id: "asc" },
          select: { id: true },
        });
        const pieza =
          existente ??
          (await tx.piezas.create({
            data: { modeloId: modelo.id, nombre: p.nombre, codigoParte: p.codigoParte, itemNumero: p.item },
            select: { id: true },
          }));
        marcadores.push({ piezaId: pieza.id, modeloId: modelo.id, x: p.x, y: p.y });
      }
      const plano = await tx.despiece.create({ data: { modeloId: modelo.id, ...semilla.plano } });
      await tx.despieceMarcador.createMany({
        data: marcadores.map((m) => ({ ...m, despieceId: plano.id })),
      });
    });
    console.log(`Despiece de "${modelo.nombre}" cargado (${semilla.piezas.length} globos).`);
  }
}

async function sembrarDemo(tipoEquipoId: number) {
  if ((await prisma.ubicaciones.count()) > 0) {
    console.log("Ya hay ubicaciones: se omiten los datos de ejemplo.");
    return;
  }

  const [norte, sur] = await Promise.all(
    ["Planta Norte", "Planta Sur"].map((nombre) =>
      prisma.ubicaciones.create({
        data: { nombre, descripcion: `Ubicación de ejemplo: ${nombre}` },
      })
    )
  );

  const [modeloA, modeloB] = await Promise.all(
    ["Modelo A", "Modelo B"].map((nombre) =>
      prisma.modelos.upsert({
        where: { tipoEquipoId_nombre: { tipoEquipoId, nombre } },
        update: {},
        create: { nombre, tipoEquipoId, descripcion: "Modelo de ejemplo" },
      })
    )
  );

  const equipos = [
    { codigo: "EQ-001", modelo: modeloA, ubicacion: norte },
    { codigo: "EQ-002", modelo: modeloB, ubicacion: norte },
    { codigo: "EQ-003", modelo: modeloA, ubicacion: sur },
    { codigo: "EQ-004", modelo: modeloB, ubicacion: sur },
  ];

  const ordenPorUbicacion = new Map<number, number>();
  for (const { codigo, modelo, ubicacion } of equipos) {
    const orden = (ordenPorUbicacion.get(ubicacion.id) ?? 0) + 1;
    ordenPorUbicacion.set(ubicacion.id, orden);
    await prisma.equipo.create({
      data: {
        codigo,
        serie: `SR-${codigo}`,
        tipoEquipoId,
        modeloId: modelo.id,
        ubicacionId: ubicacion.id,
        descripcion: `Equipo de ejemplo ${modelo.nombre} en ${ubicacion.nombre}`,
        orden,
      },
    });
  }
  console.log(`Datos de ejemplo creados: ${equipos.length} equipos.`);
}

async function main() {
  console.log("Iniciando la semilla de InspeCheck...");
  await sembrarUsuarios();
  const tipo = await sembrarTipoGenerico();
  await sembrarDespieces();
  if (process.env.SEED_DEMO === "1") await sembrarDemo(tipo.id);
  console.log("Semilla finalizada.");
}

main()
  .catch((e) => {
    console.error("Error al sembrar la base de datos:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
