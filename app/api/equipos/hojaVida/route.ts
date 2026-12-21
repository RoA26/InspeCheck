import prisma from "@/lib/prisma";
import { equipoIdDeQuery } from "@/lib/params";
import { esAdmin, getUser, soloAdmin } from "@/lib/auth";
import {
  cargarEquipoConPlantilla,
  datosRegistro,
  ErrorValidacion,
  incluirRegistro,
  registroAJson,
} from "@/lib/hoja-vida-db";
import { NextResponse } from "next/server";

/**
 * Hoja de vida de un equipo.
 * La estructura (secciones, ítems, mediciones y fallas) viene de la plantilla
 * del tipo de equipo; cada vez que se llena se guarda un registro con fecha.
 */

const noAutenticado = () =>
  NextResponse.json({ message: "Sesión no válida" }, { status: 401 });

const errorRespuesta = (accion: string, error: unknown) => {
  if (error instanceof ErrorValidacion) {
    return NextResponse.json({ message: error.message }, { status: 400 });
  }
  console.error(`Error ${accion} hoja de vida:`, error);
  return NextResponse.json({ message: `Error al ${accion} la hoja de vida` }, { status: 500 });
};

// GET /api/equipos/hojaVida?equipoId=1 → equipo, plantilla del tipo y registros (más reciente primero)
export async function GET(request: Request) {
  try {
    const equipoId = Number(equipoIdDeQuery(new URL(request.url).searchParams));
    if (!equipoId) {
      return NextResponse.json({ message: "equipoId es requerido" }, { status: 400 });
    }
    const datos = await cargarEquipoConPlantilla(equipoId);
    if (!datos) {
      return NextResponse.json({ message: "Equipo no encontrado" }, { status: 404 });
    }
    const registros = await prisma.hojaVidaRegistro.findMany({
      where: { equipoId },
      orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
      include: incluirRegistro,
    });
    return NextResponse.json({ ...datos, registros: registros.map(registroAJson) });
  } catch (error) {
    return errorRespuesta("obtener", error);
  }
}

// POST /api/equipos/hojaVida → nuevo registro para el equipo
export async function POST(request: Request) {
  try {
    if (!(await getUser())) return noAutenticado();
    const body = await request.json();
    const equipoId = Number(body.equipoId ?? body.canonId);
    if (!equipoId) {
      return NextResponse.json({ message: "equipoId es requerido" }, { status: 400 });
    }
    const datos = await cargarEquipoConPlantilla(equipoId);
    if (!datos) {
      return NextResponse.json({ message: "Equipo no encontrado" }, { status: 404 });
    }
    if (!datos.plantilla) {
      return NextResponse.json(
        { message: `El tipo "${datos.equipo.tipoEquipo.nombre}" no tiene hoja de vida configurada` },
        { status: 409 }
      );
    }
    const registro = await prisma.hojaVidaRegistro.create({
      data: {
        equipoId,
        // Datos del equipo al momento del registro, para el historial
        codigoEquipo: datos.equipo.codigo,
        modelo: datos.equipo.modelo,
        ubicacion: datos.equipo.ubicacion,
        ...datosRegistro(body, datos.plantilla),
      },
      include: incluirRegistro,
    });
    return NextResponse.json(registroAJson(registro), { status: 201 });
  } catch (error) {
    return errorRespuesta("crear", error);
  }
}

// PUT /api/equipos/hojaVida → corrige un registro existente (body.id)
export async function PUT(request: Request) {
  try {
    if (!(await getUser())) return noAutenticado();
    const body = await request.json();
    const id = Number(body.id);
    const existente = id ? await prisma.hojaVidaRegistro.findUnique({ where: { id } }) : null;
    if (!existente) {
      return NextResponse.json({ message: "Registro no encontrado" }, { status: 404 });
    }
    const datos = await cargarEquipoConPlantilla(existente.equipoId);
    if (!datos?.plantilla) {
      return NextResponse.json({ message: "El tipo de equipo no tiene hoja de vida" }, { status: 409 });
    }
    const data = datosRegistro(body, datos.plantilla);
    const registro = await prisma.$transaction(async (tx) => {
      await tx.hojaVidaRegistroItem.deleteMany({ where: { registroId: id } });
      await tx.hojaVidaRegistroCampo.deleteMany({ where: { registroId: id } });
      await tx.hojaVidaRegistroFalla.deleteMany({ where: { registroId: id } });
      return tx.hojaVidaRegistro.update({ where: { id }, data, include: incluirRegistro });
    });
    return NextResponse.json(registroAJson(registro));
  } catch (error) {
    return errorRespuesta("actualizar", error);
  }
}

// DELETE /api/equipos/hojaVida?id=1 → elimina un registro (solo administrador)
export async function DELETE(request: Request) {
  try {
    if (!(await esAdmin())) return soloAdmin();
    const id = Number(new URL(request.url).searchParams.get("id"));
    const existente = id ? await prisma.hojaVidaRegistro.findUnique({ where: { id } }) : null;
    if (!existente) {
      return NextResponse.json({ message: "Registro no encontrado" }, { status: 404 });
    }
    await prisma.hojaVidaRegistro.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorRespuesta("eliminar", error);
  }
}
