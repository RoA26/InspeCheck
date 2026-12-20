import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { CANONES_DISPONIBLES } from "@/lib/canones-data";

const getModel = () => (prisma as any).despieceCoordenadas;

// GET: Obtener las coordenadas/polígonos guardados en la nube (auto-migra lo de lib/canones-data.ts a PostgreSQL si no existen)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const canonId = searchParams.get("canonId") || "destroyer";
    const vistaIndex = parseInt(searchParams.get("vistaIndex") || "0", 10);

    const docId = `${canonId}_v${vistaIndex}`;
    const model = getModel();

    if (!model) {
      return NextResponse.json({ success: false, error: "Modelo Prisma no inicializado" }, { status: 500 });
    }

    const registro = await model.findUnique({
      where: { id: docId },
    });

    if (registro) {
      const piezas = JSON.parse(registro.piezasJson);
      return NextResponse.json({ success: true, piezas, fuente: "database" });
    }

    // Auto-migración desde lib/canones-data.ts a PostgreSQL
    const modeloInfo = CANONES_DISPONIBLES[canonId.toLowerCase()];
    let piezasMigrar = modeloInfo?.piezas || [];

    if (modeloInfo?.vistas && modeloInfo.vistas[vistaIndex]?.piezas) {
      piezasMigrar = modeloInfo.vistas[vistaIndex].piezas!;
    }

    if (piezasMigrar && piezasMigrar.length > 0) {
      const piezasJson = JSON.stringify(piezasMigrar);
      await model.create({
        data: {
          id: docId,
          canonId,
          vistaIndex,
          piezasJson,
        },
      });
      return NextResponse.json({ success: true, piezas: piezasMigrar, fuente: "migrated" });
    }

    return NextResponse.json({ success: true, piezas: null, fuente: "none" });
  } catch (error) {
    console.error("Error al obtener coordenadas en la nube:", error);
    return NextResponse.json(
      { success: false, error: "Error al obtener coordenadas de la nube" },
      { status: 500 }
    );
  }
}

// POST: Guardar/actualizar las coordenadas/polígonos en la nube para todos los usuarios
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { canonId = "destroyer", vistaIndex = 0, piezas } = body;

    if (!Array.isArray(piezas)) {
      return NextResponse.json(
        { success: false, error: "Formato de piezas inválido" },
        { status: 400 }
      );
    }

    const docId = `${canonId}_v${vistaIndex}`;
    const piezasJson = JSON.stringify(piezas);
    const model = getModel();

    if (!model) {
      return NextResponse.json({ success: false, error: "Modelo Prisma no inicializado" }, { status: 500 });
    }

    const guardado = await model.upsert({
      where: { id: docId },
      update: {
        piezasJson,
        updatedAt: new Date(),
      },
      create: {
        id: docId,
        canonId,
        vistaIndex,
        piezasJson,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Coordenadas guardadas en la nube para todos los usuarios",
      updatedAt: guardado.updatedAt,
    });
  } catch (error) {
    console.error("Error al guardar coordenadas en la nube:", error);
    return NextResponse.json(
      { success: false, error: "Error al guardar coordenadas en la nube" },
      { status: 500 }
    );
  }
}

// DELETE: Restablecer coordenadas en la nube borrando el registro para regresar a las de fábrica de lib
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const canonId = searchParams.get("canonId") || "destroyer";
    const vistaIndex = parseInt(searchParams.get("vistaIndex") || "0", 10);

    const docId = `${canonId}_v${vistaIndex}`;
    const model = getModel();

    if (model) {
      await model.delete({ where: { id: docId } }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      message: "Coordenadas restablecidas a valores por defecto de fábrica",
    });
  } catch (error) {
    console.error("Error al restablecer coordenadas:", error);
    return NextResponse.json(
      { success: false, error: "Error al restablecer coordenadas" },
      { status: 500 }
    );
  }
}
