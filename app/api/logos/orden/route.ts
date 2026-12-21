import prisma from "@/lib/prisma";
import { esAdmin, soloAdmin } from "@/lib/auth";
import { listarLogos, logoAJson } from "@/lib/logos";

// PUT (solo admin): nuevo orden de los logos. Body: { ids: number[] } con todos los logos.
export async function PUT(request: Request) {
  if (!(await esAdmin())) return soloAdmin();
  try {
    const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
    const ids = Array.isArray(body.ids) ? body.ids.map(Number) : [];
    const actuales = await listarLogos();
    const mismos =
      ids.length === actuales.length && new Set(ids).size === ids.length && actuales.every((l) => ids.includes(l.id));
    if (!mismos) return Response.json({ message: "El orden debe incluir todos los logos una vez" }, { status: 400 });

    await prisma.$transaction(ids.map((id, orden) => prisma.logo.update({ where: { id }, data: { orden } })));
    return Response.json((await listarLogos()).map(logoAJson));
  } catch {
    return Response.json({ message: "No se pudo guardar el orden" }, { status: 500 });
  }
}
