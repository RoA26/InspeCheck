import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import prisma from "@/lib/prisma";
import VisorDespiece from "@/app/components/despiece/VisorDespiece";

export const metadata = {
  title: "Despiece | InspeCheck",
  description: "Plano de despiece y catálogo de piezas por modelo",
};

export const dynamic = "force-dynamic";

// Claves de los diagramas fijos anteriores, por si llega un enlace viejo (?modelo=destroyer)
const CLAVES_ANTERIORES: Record<string, string> = { destroyer: "DESTROY", xhv: "XHV" };

type PageProps = { searchParams: Promise<{ from?: string; modelo?: string }> };

export default async function PaginaDespiece({ searchParams }: PageProps) {
  const params = await searchParams;
  const desdeMantenimiento = params?.from === "mantenimiento";

  const modelos = await prisma.modelos.findMany({
    where: { despieces: { some: {} } },
    select: { id: true, nombre: true, tipoEquipo: { select: { nombre: true } } },
    orderBy: [{ tipoEquipo: { nombre: "asc" } }, { nombre: "asc" }],
  });

  const pedido = (params?.modelo ?? "").trim();
  const nombreAnterior = CLAVES_ANTERIORES[pedido.toLowerCase()];
  const elegido =
    modelos.find((m) => String(m.id) === pedido) ??
    (nombreAnterior ? modelos.find((m) => m.nombre.toLowerCase() === nombreAnterior.toLowerCase()) : undefined) ??
    modelos[0];

  return (
    <main className="space-y-3 pb-8">
      <Link
        href={desdeMantenimiento ? "/mantenimiento" : "/equipos"}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 bg-brand-50 hover:bg-brand-100/70 px-3 py-1.5 rounded-lg border border-brand-200/60 transition-colors"
      >
        <ArrowLeft size={14} />
        <span>{desdeMantenimiento ? "Volver a Mantenimiento" : "Volver a Equipos"}</span>
      </Link>

      <VisorDespiece
        modelos={modelos.map((m) => ({ id: m.id, nombre: m.nombre, tipo: m.tipoEquipo.nombre }))}
        modeloInicial={elegido?.id ?? null}
        desdeMantenimiento={desdeMantenimiento}
      />
    </main>
  );
}
