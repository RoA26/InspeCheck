import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { DIAGRAMAS_DESPIECE } from "@/lib/despiece-data";

const getModel = () => prisma.despieceCoordenadas;

// Clave del diagrama ("destroyer", "xhv"). Acepta los nombres antiguos del parámetro.
function claveDeQuery(searchParams: URLSearchParams): string {
  return (
    searchParams.get("clave") ??
    searchParams.get("canonId") ??
    searchParams.get("equipoId") ??
    "destroyer"
  );
}

// Modelo de la base al que corresponde el diagrama, si existe
async function modeloIdDeClave(clave: string): Promise<number | null> {
  const nombre = DIAGRAMAS_DESPIECE[clave.toLowerCase()]?.modeloNombre;
  if (!nombre) return null;
  const modelo = await prisma.modelos.findFirst({
    where: { nombre: { equals: nombre, mode: "insensitive" } },
    select: { id: true },
  });
  return modelo?.id ?? null;
}

// GET: Obtener las coordenadas/polígonos guardados en la nube (auto-migra lo de lib/despiece-data.ts a PostgreSQL si no existen)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clave = claveDeQuery(searchParams);
    const vistaIndex = parseInt(searchParams.get("vistaIndex") || "0", 10);

    const docId = `${clave}_v${vistaIndex}`;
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

    // Auto-migración desde lib/despiece-data.ts a PostgreSQL
    const modeloInfo = DIAGRAMAS_DESPIECE[clave.toLowerCase()];
    let piezasMigrar = modeloInfo?.piezas || [];

    if (modeloInfo?.vistas && modeloInfo.vistas[vistaIndex]?.piezas) {
      piezasMigrar = modeloInfo.vistas[vistaIndex].piezas!;
    }

    if (piezasMigrar && piezasMigrar.length > 0) {
      const piezasJson = JSON.stringify(piezasMigrar);
      await model.create({
        data: {
          id: docId,
          clave,
          modeloId: await modeloIdDeClave(clave),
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
    const clave: string = body.clave ?? body.canonId ?? body.equipoId ?? "destroyer";
    const { vistaIndex = 0, piezas } = body;

    if (!Array.isArray(piezas)) {
      return NextResponse.json(
        { success: false, error: "Formato de piezas inválido" },
        { status: 400 }
      );
    }

    const docId = `${clave}_v${vistaIndex}`;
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
        clave,
        modeloId: await modeloIdDeClave(clave),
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
    const clave = claveDeQuery(searchParams);
    const vistaIndex = parseInt(searchParams.get("vistaIndex") || "0", 10);

    const docId = `${clave}_v${vistaIndex}`;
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
