"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Search, Workflow } from "lucide-react";
import PlanoDespiece from "@/app/components/despiece/PlanoDespiece";
import type { DespieceModelo } from "@/lib/despiece";
import { useAuthStore } from "@/store/authStore";

type ModeloResumen = { id: number; nombre: string; tipo: string };

/** Visor de solo lectura: plano con globos y lista de piezas del modelo, enlazados. */
export default function VisorDespiece({
  modelos,
  modeloInicial,
  desdeMantenimiento,
}: {
  modelos: ModeloResumen[];
  modeloInicial: number | null;
  desdeMantenimiento: boolean;
}) {
  const router = useRouter();
  const esAdmin = useAuthStore((s) => s.role) === "admin";
  const [modeloId, setModeloId] = useState(modeloInicial);
  const [datos, setDatos] = useState<DespieceModelo | null>(null);
  const [error, setError] = useState("");
  const [planoIdx, setPlanoIdx] = useState(0);
  const [piezaSel, setPiezaSel] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    if (modeloId == null) return;
    let vigente = true;
    fetch(`/api/modelos/${modeloId}/despiece?activas=1`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok) throw new Error(d?.message || "No se pudo cargar el despiece");
        return d as DespieceModelo;
      })
      .then((d) => {
        if (!vigente) return;
        setDatos(d);
        setError("");
      })
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [modeloId]);

  const piezasMap = useMemo(() => new Map((datos?.piezas ?? []).map((p) => [p.id, p])), [datos]);
  const plano = datos?.planos[Math.min(planoIdx, (datos?.planos.length ?? 1) - 1)] ?? null;

  const cambiarModelo = (id: number) => {
    setModeloId(id);
    setDatos(null);
    setPlanoIdx(0);
    setPiezaSel(null);
    const q = new URLSearchParams({ modelo: String(id) });
    if (desdeMantenimiento) q.set("from", "mantenimiento");
    router.replace(`/equipos/despiece?${q}`, { scroll: false });
  };

  const elegirPieza = (id: number) => {
    setPiezaSel((a) => (a === id ? null : id));
    // Si la pieza no está en esta vista, cambia a la que la tenga
    if (datos && plano && !plano.marcadores.some((m) => m.piezaId === id)) {
      const otra = datos.planos.findIndex((p) => p.marcadores.some((m) => m.piezaId === id));
      if (otra >= 0) setPlanoIdx(otra);
    }
  };

  if (modelos.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-gray-300 bg-white px-6 py-14 text-center">
        <Workflow size={32} className="mx-auto text-brand-600" />
        <p className="mt-3 text-base font-semibold text-gray-800">Ningún modelo tiene plano de despiece todavía</p>
        <p className="mt-1 text-sm text-gray-500">
          Súbelo desde Configuración › Tipos de equipo, en el botón «Agregar despiece» de cada modelo.
        </p>
        {esAdmin && (
          <Link href="/configuracion/tipos-equipo" className="mt-4 inline-block text-sm font-semibold text-brand-700 hover:text-brand-800">
            Ir a Tipos de equipo
          </Link>
        )}
      </div>
    );
  }

  const filtradas = (datos?.piezas ?? []).filter((p) => {
    const t = busqueda.trim().toLowerCase();
    return !t || p.nombre.toLowerCase().includes(t) || p.codigoParte.toLowerCase().includes(t) || String(p.itemNumero ?? "") === t;
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Despiece {datos ? `· ${datos.modelo.nombre}` : ""}</h1>
          <p className="text-sm text-gray-500">Toca un globo o una pieza de la lista para ubicarla.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={modeloId ?? ""}
            onChange={(e) => cambiarModelo(Number(e.target.value))}
            className="px-3 py-2 text-sm font-semibold rounded-xl border border-gray-200 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            aria-label="Modelo"
          >
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.tipo} · {m.nombre}
              </option>
            ))}
          </select>
          {esAdmin && modeloId != null && (
            <Link
              href={`/configuracion/modelos/${modeloId}/despiece`}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:border-brand-300 hover:text-brand-700"
            >
              <Pencil size={14} />
              Editar
            </Link>
          )}
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</div>}

      {datos && datos.planos.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {datos.planos.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setPlanoIdx(i)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                plano?.id === p.id ? "bg-graphite-900 border-graphite-900 text-white" : "bg-white border-gray-200 text-gray-600 hover:border-brand-300"
              }`}
            >
              {p.nombre}
            </button>
          ))}
        </div>
      )}

      {datos && plano && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
          <section className="h-[60vh] lg:h-[calc(100dvh-15rem)] min-h-[360px] bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <PlanoDespiece
              plano={plano}
              piezas={piezasMap}
              resaltadas={piezaSel != null ? [piezaSel] : []}
              enfoque={piezaSel != null ? [piezaSel] : null}
              onMarcadorClick={(id) => elegirPieza(id)}
            />
          </section>

          <aside className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-3 border-b border-gray-100">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por nombre, número o SKU"
                  className="w-full pl-8 pr-2 py-1.5 text-sm rounded-lg border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                />
              </div>
            </div>
            <ul className="max-h-[50vh] lg:max-h-[calc(100dvh-20rem)] overflow-y-auto divide-y divide-gray-50">
              {filtradas.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => elegirPieza(p.id)}
                    className={`w-full flex items-start gap-2.5 px-3 py-2 text-left transition-colors ${p.id === piezaSel ? "bg-brand-50" : "hover:bg-gray-50"}`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                        p.id === piezaSel ? "bg-brand-600 text-white" : "bg-graphite-800 text-white"
                      }`}
                    >
                      {p.itemNumero ?? "•"}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-gray-800 leading-snug">{p.nombre}</span>
                      <span className="block text-[11px] font-mono text-gray-500">{p.codigoParte || "sin SKU"}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
