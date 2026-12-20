import type { Prisma } from "@/app/generated/prisma/client";

export type EstadoItem = "OK" | "FALLA" | "NA";
export const ESTADOS_ITEM: EstadoItem[] = ["OK", "FALLA", "NA"];

// ---------- Plantilla (lo que devuelve la API y edita la configuración) ----------

export type ItemPlantilla = {
  id?: number;
  codigo: string;
  nombre: string;
  criterio: string | null;
  metodo: string | null;
  activo: boolean;
  enUso?: boolean; // tiene respuestas en algún registro: no se puede eliminar
};

export type SeccionPlantilla = {
  id?: number;
  codigo: string;
  nombre: string;
  items: ItemPlantilla[];
  enUso?: boolean;
};

export type CampoPlantilla = {
  id?: number;
  nombre: string;
  unidad: string | null;
  tipo: "numero" | "texto";
  activo: boolean;
  enUso?: boolean;
};

export type FallaPlantilla = {
  id?: number;
  nombre: string;
  activo: boolean;
  enUso?: boolean;
};

export type Plantilla = {
  secciones: SeccionPlantilla[];
  campos: CampoPlantilla[];
  fallas: FallaPlantilla[];
};

// ---------- Registro ----------

export type RegistroHojaVida = {
  id?: number;
  fecha: string; // ISO
  hrsOperacion: number | null;
  inspector: string | null;
  turno: string | null;
  planta: string | null;
  observaciones: string | null;
  tecnico: string | null;
  firma: string | null;
  hora: string | null; // ISO
  codigoEquipo?: string | null;
  modelo?: string | null;
  ubicacion?: string | null;
  items: { itemId: number; estado: EstadoItem | null; observacion: string | null }[];
  campos: { campoId: number; valor: string }[];
  fallas: number[]; // ids de las fallas marcadas
};

// Consulta de la plantilla con todo lo necesario, en orden
export const incluirPlantilla = {
  secciones: {
    orderBy: { orden: "asc" },
    include: { items: { orderBy: { orden: "asc" } } },
  },
  campos: { orderBy: { orden: "asc" } },
  fallas: { orderBy: { orden: "asc" } },
} satisfies Prisma.HojaVidaPlantillaInclude;

type PlantillaDb = Prisma.HojaVidaPlantillaGetPayload<{ include: typeof incluirPlantilla }>;

export function plantillaAJson(p: PlantillaDb, soloActivos = false): Plantilla {
  const activo = <T extends { activo: boolean }>(x: T) => !soloActivos || x.activo;
  return {
    secciones: p.secciones
      .map((s) => ({
        id: s.id,
        codigo: s.codigo,
        nombre: s.nombre,
        items: s.items.filter(activo).map((i) => ({
          id: i.id,
          codigo: i.codigo,
          nombre: i.nombre,
          criterio: i.criterio,
          metodo: i.metodo,
          activo: i.activo,
        })),
      }))
      .filter((s) => !soloActivos || s.items.length > 0),
    campos: p.campos.filter(activo).map((c) => ({
      id: c.id,
      nombre: c.nombre,
      unidad: c.unidad,
      tipo: c.tipo === "texto" ? "texto" : "numero",
      activo: c.activo,
    })),
    fallas: p.fallas.filter(activo).map((f) => ({ id: f.id, nombre: f.nombre, activo: f.activo })),
  };
}

// Datos para crear una plantilla completa con nested create
export function crearPlantillaData(p: Plantilla) {
  return {
    secciones: {
      create: p.secciones.map((s, si) => ({
        codigo: s.codigo,
        nombre: s.nombre,
        orden: si + 1,
        items: {
          create: s.items.map((i, ii) => ({
            codigo: i.codigo,
            nombre: i.nombre,
            criterio: i.criterio,
            metodo: i.metodo,
            activo: i.activo,
            orden: ii + 1,
          })),
        },
      })),
    },
    campos: {
      create: p.campos.map((c, ci) => ({
        nombre: c.nombre,
        unidad: c.unidad,
        tipo: c.tipo,
        activo: c.activo,
        orden: ci + 1,
      })),
    },
    fallas: {
      create: p.fallas.map((f, fi) => ({ nombre: f.nombre, activo: f.activo, orden: fi + 1 })),
    },
  };
}

const item = (codigo: string, nombre: string, criterio: string, metodo: string): ItemPlantilla => ({
  codigo,
  nombre,
  criterio,
  metodo,
  activo: true,
});
const campo = (nombre: string, unidad: string | null): CampoPlantilla => ({
  nombre,
  unidad,
  tipo: "numero",
  activo: true,
});
const falla = (nombre: string): FallaPlantilla => ({ nombre, activo: true });

/**
 * Plantilla de cañón de aire: la hoja de vida fija que tenía la aplicación.
 * La migración 20261220190000 la crea en la base; aquí se usa al importar
 * respaldos anteriores, que no traen plantillas.
 */
export const PLANTILLA_CANON_AIRE: Plantilla = {
  secciones: [
    {
      codigo: "A",
      nombre: "Cámara de disparo (tanque) y válvula de llenado",
      items: [
        item("A1", "Fugas neumáticas en conexiones o tanque", "Sin burbujas en conexiones con jabón, sin sonido de fuga audible", "Sonido/Táctil"),
        item("A2", "Estado físico del tanque receptor", "Sin corrosión severa, abolladuras o grietas estructurales", "Visual"),
        item("A3", "Fijación y soportes del tanque", "Pernos de anclaje apretados. Tanque sin movimiento físico", "Llaves/Manual"),
        item("A4", "Limpieza de válvula check / filtro", "Sin obstrucciones de agua, aceite o partículas sólidas", "Manual"),
        item("A5", "Presión de alimentación neumática", "Rango según placa (normalmente 80-100 PSI)", "Manómetro"),
        item("A6", "Funcionamiento de purga manual de condensado", "Drenar agua acumulada. Válvula cierra herméticamente", "Manual"),
      ],
    },
    {
      codigo: "B",
      nombre: "Mecanismo de accionamiento (pistón y sellos)",
      items: [
        item("B1", "Recorrido libre del pistón interno", "Desplazamiento suave sin atoramientos ni ruidos metálicos", "Manual/Oído"),
        item("B2", "Estado físico del resorte de retorno", "Resorte entero, sin fracturas ni pérdida notable de tensión", "Visual"),
        item("B3", "Inspección de sello de pistón (O-ring/quadring)", "Sello flexible, sin cortes, desgaste irregular o grietas", "Táctil/Visual"),
        item("B4", "Inspección de asiento de sello (poliuretano)", "Asiento plano, sin marcas de impacto profundo o deformación", "Visual"),
        item("B5", "Lubricación de cilindro y pistón", "Película ligera de grasa base silicón/neumática. Sin exceso", "Táctil"),
        item("B6", "Estado de guías de teflón/bandas de desgaste", "Guías completas, sin rebabas ni incrustaciones de partículas", "Visual"),
      ],
    },
    {
      codigo: "C",
      nombre: "Sistema de pilotaje (solenoide, purga y escape)",
      items: [
        item("C1", "Funcionamiento eléctrico de bobina solenoide", "Se energiza correctamente, zumbido normal, sin sobrecalentamiento", "Multímetro"),
        item("C2", "Estado físico del cableado y conector DIN", "Aislamiento sano, prensaestopas apretado, conector seco", "Visual"),
        item("C3", "Fugas de aire en válvula piloto/solenoide", "Sin fugas en reposo ni en accionamiento", "Oído/Jabón"),
        item("C4", "Velocidad de escape rápido (válvula QRV)", "Descompresión instantánea al cortar señal piloto", "Oído"),
        item("C5", "Estado del diafragma de escape rápido", "Sin perforaciones, flexible, asiento limpio de grasa dura", "Visual/Táctil"),
        item("C6", "Estado del silenciador de escape", "Limpio, no tapado por polvo/aceite, hilos de rosca sanos", "Visual"),
        item("C7", "Verificación del botón de accionamiento manual", "Permite activar piloto mecánicamente. Retorna solo", "Manual"),
        item("C8", "Limpieza de orificio de purga o venteo", "Libre de suciedad, nidos de insectos o grasa acumulada", "Aguja/Visual"),
      ],
    },
    {
      codigo: "D",
      nombre: "Temporización y secuencia de disparos",
      items: [
        item("D1", "Secuencia de disparo en PLC/temporizador", "Orden de cañones correcto. Sin cañones saltados o fuera de secuencia", "HMI/PLC"),
        item("D2", "Tiempo del pulso de apertura del solenoide", "0.20–0.35 seg según modelo. Anotar valor real en observaciones", "HMI"),
        item("D3", "Intervalo mínimo entre disparos", "≥ tiempo de llenado del tanque. Sin disparos con tanque parcial", "HMI"),
      ],
    },
  ],
  campos: [
    campo("Presión SET", "PSI"),
    campo("Presión real", "PSI"),
    campo("Tiempo de llenado", "s"),
    campo("Temperatura ambiente", "°C"),
  ],
  fallas: [
    falla("Disparo débil o sin disparo"),
    falla("Presión fuera de rango"),
    falla("Fugas neumáticas"),
    falla("Tiempo de llenado excesivo"),
    falla("Solenoide sin respuesta"),
    falla("Tornillos sueltos"),
    falla("Manómetro ausente o dañado"),
    falla("Silenciador faltante o dañado"),
  ],
};

// Plantilla de partida para un tipo nuevo o genérico
export const PLANTILLA_GENERICA: Plantilla = {
  secciones: [
    {
      codigo: "A",
      nombre: "Estado general",
      items: [
        item("A1", "Limpieza y orden", "Sin acumulación de polvo, grasa o material", "Visual"),
        item("A2", "Fugas", "Sin fugas de aire, aceite, agua o producto", "Visual/Oído"),
        item("A3", "Ruidos o vibraciones", "Sin ruidos ni vibraciones anormales en operación", "Oído/Táctil"),
        item("A4", "Fijaciones y anclajes", "Pernos y soportes completos y apretados", "Llaves/Visual"),
      ],
    },
    {
      codigo: "B",
      nombre: "Seguridad",
      items: [
        item("B1", "Guardas y protecciones", "Instaladas y en buen estado", "Visual"),
        item("B2", "Señalización", "Legible y en su lugar", "Visual"),
      ],
    },
  ],
  campos: [campo("Temperatura de operación", "°C")],
  fallas: [falla("Requiere mantenimiento correctivo"), falla("Fuera de servicio")],
};
