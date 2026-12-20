import prisma from "../lib/prisma";
import { hashPassword } from "../lib/password";

/**
 * Semilla de InspeCheck.
 *
 * - No borra datos: se puede ejecutar en cada despliegue sin riesgo.
 * - Crea los usuarios iniciales solo si no existen, con las claves del .env
 *   (SEED_ADMIN_PASSWORD, SEED_USUARIO_PASSWORD, SEED_INGENIERO_PASSWORD).
 * - Con SEED_DEMO=1 crea además datos de ejemplo, solo si no hay ubicaciones.
 */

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

async function sembrarDemo() {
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

  const destroyer = await prisma.modelos.create({
    data: { nombre: "DESTROY", descripcion: "Modelo de ejemplo con despiece" },
  });
  const xhv = await prisma.modelos.create({
    data: { nombre: "XHV", descripcion: "Modelo de ejemplo" },
  });

  const equipos = [
    { codigo: "EQ-001", modelo: destroyer, ubicacion: norte },
    { codigo: "EQ-002", modelo: xhv, ubicacion: norte },
    { codigo: "EQ-003", modelo: destroyer, ubicacion: sur },
    { codigo: "EQ-004", modelo: xhv, ubicacion: sur },
  ];

  const ordenPorUbicacion = new Map<number, number>();
  for (const { codigo, modelo, ubicacion } of equipos) {
    const orden = (ordenPorUbicacion.get(ubicacion.id) ?? 0) + 1;
    ordenPorUbicacion.set(ubicacion.id, orden);
    await prisma.canones.create({
      data: {
        codigo,
        serie: `SR-${codigo}`,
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
  if (process.env.SEED_DEMO === "1") await sembrarDemo();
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
