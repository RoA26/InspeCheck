import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

// Estas son las claves de los ítems de la hoja de vida que se guardan en la base de datos
const keys = [
  "a1", "a2", "a3", "a4", "a5", "a6",
  "b1", "b2", "b3", "b4", "b5", "b6",
  "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8",
  "d1", "d2", "d3"
];

// Función para convertir la hoja de vida de formato de base de datos a formato de frontend
function toFrontendFormat(hoja: any) {
  const result: any = {
    id: hoja.id,
    canonId: hoja.canonId,
    plant: hoja.planta || "",
    date: hoja.fecha ? hoja.fecha.toISOString() : null,
    hrsOperacion: hoja.hrsOperacion ?? null,
    inspector: hoja.inspector || "",
    codigoCanon: hoja.codigoCanon || "",
    modelo: hoja.modelo || "",
    ubicacion: hoja.ubicacion || "",
    turno: hoja.turno || "",
    presionSET: hoja.presionSET ?? null,
    presionREAL: hoja.presionREAL ?? null,
    tiempoLlenado: hoja.tiempoLlenado ?? null,
    temperaturaAmb: hoja.temperaturaAmb ?? null,
    observaciones: hoja.observaciones || "",
    tecnico: hoja.tecnico || "",
    firma: hoja.firma || "",
    hora: hoja.hora ? hoja.hora.toISOString() : null,
    disparoDebil: hoja.disparoDebil ?? false,
    presionFueraRango: hoja.presionFueraRango ?? false,
    fugasNeumaticas: hoja.fugasNeumaticas ?? false,
    tiempoLlenadoExcesivo: hoja.tiempoLlenadoExcesivo ?? false,
    solenoideSinRespuesta: hoja.solenoideSinRespuesta ?? false,
    tornillosSueltos: hoja.tornillosSueltos ?? false,
    manometroDañado: hoja.manometroDañado ?? false,
    silenciadorDañado: hoja.silenciadorDañado ?? false,
  };

  keys.forEach(k => {
    result[k] = {
      status: (hoja as any)[`${k}Estado`] || "",
      observacion: (hoja as any)[`${k}Observacion`] || ""
    };
  });

  return result;
}

// Función para convertir la hoja de vida de formato de frontend a formato de base de datos
function toDbFormat(data: any) {
  const dbData: any = {
    planta: data.plant || null,
    fecha: data.date ? new Date(data.date) : null,
    hrsOperacion: data.hrsOperacion !== null && data.hrsOperacion !== undefined ? Number(data.hrsOperacion) : null,
    inspector: data.inspector || null,
    codigoCanon: data.codigoCanon || "",
    modelo: data.modelo || null,
    ubicacion: data.ubicacion || null,
    turno: data.turno || null,
    presionSET: data.presionSET !== null && data.presionSET !== undefined ? Number(data.presionSET) : null,
    presionREAL: data.presionREAL !== null && data.presionREAL !== undefined ? Number(data.presionREAL) : null,
    tiempoLlenado: data.tiempoLlenado !== null && data.tiempoLlenado !== undefined ? Number(data.tiempoLlenado) : null,
    temperaturaAmb: data.temperaturaAmb !== null && data.temperaturaAmb !== undefined ? Number(data.temperaturaAmb) : null,
    observaciones: data.observaciones || null,
    tecnico: data.tecnico || null,
    firma: data.firma || null,
    hora: data.hora ? new Date(data.hora) : null,
    disparoDebil: !!data.disparoDebil,
    presionFueraRango: !!data.presionFueraRango,
    fugasNeumaticas: !!data.fugasNeumaticas,
    tiempoLlenadoExcesivo: !!data.tiempoLlenadoExcesivo,
    solenoideSinRespuesta: !!data.solenoideSinRespuesta,
    tornillosSueltos: !!data.tornillosSueltos,
    manometroDañado: !!data.manometroDañado,
    silenciadorDañado: !!data.silenciadorDañado,
  };

  keys.forEach(k => {
    const item = data[k] || {};
    dbData[`${k}Estado`] = item.status && item.status !== "" ? item.status : null;
    dbData[`${k}Observacion`] = item.observacion || null;
  });

  return dbData;
}

// GET /api/canones/hojaVida?canonId=1
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const canonIdParam = url.searchParams.get("canonId");
    if (!canonIdParam) {
      return NextResponse.json({ message: "canonId query param is required" }, { status: 400 });
    }
    const canonId = Number(canonIdParam);
    
    let hoja = await prisma.hojaVidaCanon.findUnique({
      where: { canonId },
    });
    
    // Si no existe, la creamos prellenada con los datos básicos del cañón
    if (!hoja) {
      const canon = await prisma.canones.findUnique({
        where: { id: canonId },
        include: { modelo: true, ubicacion: true }
      });
      if (!canon) {
        return NextResponse.json({ message: "Cañón no encontrado" }, { status: 404 });
      }
      hoja = await prisma.hojaVidaCanon.create({
        data: {
          canonId,
          codigoCanon: canon.codigo,
          modelo: canon.modelo.nombre,
          ubicacion: canon.ubicacion.nombre,
          planta: "Planta Principal",
          fecha: new Date(),
        }
      });
    }
    
    return NextResponse.json(toFrontendFormat(hoja));
  } catch (error: any) {
    console.error("Error GET hojaVida:", error);
    return NextResponse.json({ message: "Error al obtener hoja de vida: " + error.message }, { status: 500 });
  }
}

// Funcion para manejar la solicitud POST de creación de hoja de vida
export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { canonId } = data;
    if (!canonId) {
      return NextResponse.json({ message: "canonId is required" }, { status: 400 });
    }
    const dbData = toDbFormat(data);
    const hoja = await prisma.hojaVidaCanon.create({
      data: {
        canonId: Number(canonId),
        ...dbData,
      },
    });
    return NextResponse.json(toFrontendFormat(hoja), { status: 201 });
  } catch (error: any) {
    console.error("Error POST hojaVida:", error);
    return NextResponse.json({ message: "Error al crear hoja de vida: " + error.message }, { status: 500 });
  }
}

// Actualizar la hoja de vida existente para un cañón específico
export async function PUT(request: Request) {
  try {
    const data = await request.json();
    const { canonId, ...rest } = data;
    if (!canonId) {
      return NextResponse.json({ message: "canonId is required" }, { status: 400 });
    }
    const dbData = toDbFormat(data);
    const hoja = await prisma.hojaVidaCanon.update({
      where: { canonId: Number(canonId) },
      data: dbData,
    });
    return NextResponse.json(toFrontendFormat(hoja));
  } catch (error: any) {
    console.error("Error PUT hojaVida:", error);
    return NextResponse.json({ message: "Error al actualizar hoja de vida: " + error.message }, { status: 500 });
  }
}
