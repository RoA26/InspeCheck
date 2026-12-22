"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Flag, Search, X } from "lucide-react";
import type { EstadoEquipoJornada } from "./acciones";

type EquipoSelector = { id: number; codigo: string; serie?: string | null; modelo: { nombre: string } };

type Filtro = "todos" | "pendiente" | "borrador" | "completa" | "na";

const ETIQUETAS: Record<Exclude<Filtro, "todos">, string> = {
  pendiente: "Pendiente",
  borrador: "En curso",
  completa: "Completo",
  na: "N/A",
};

const FILTROS: { id: Filtro; texto: string }[] = [
  { id: "todos", texto: "Todos" },
  { id: "pendiente", texto: "Pendientes" },
  { id: "borrador", texto: "En curso" },
  { id: "completa", texto: "Completos" },
  { id: "na", texto: "N/A" },
];

const estadoDe = (estados: Record<number, EstadoEquipoJornada>, id: number): Exclude<Filtro, "todos"> =>
  estados[id] ?? "pendiente";

export function EtiquetaEstadoEquipo({ estado }: { estado: Exclude<Filtro, "todos"> }) {
  const clases = {
    pendiente: "bg-white text-gray-500 border-gray-200",
    borrador: "bg-amber-50 text-amber-700 border-amber-200",
    completa: "bg-green-50 text-green-700 border-green-200",
    na: "bg-slate-100 text-graphite-700 border-slate-300",
  }[estado];
  return (
    <span className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${clases}`}>
      {estado === "completa" && <Check size={10} />}
      {ETIQUETAS[estado]}
    </span>
  );
}

/**
 * Desplegable con buscador para saltar a cualquier equipo de la jornada,
 * con su estado (pendiente, en curso, completo o no aplica) y filtros.
 * Abierto o cerrado lo controla la página (la lupa de la ficha también lo abre).
 */
export function SelectorEquipos({
  equipos,
  estados,
  actualIdx,
  onElegir,
  abierto,
  onAbierto,
  className = "",
}: {
  equipos: EquipoSelector[];
  estados: Record<number, EstadoEquipoJornada>;
  actualIdx: number;
  onElegir: (idx: number) => void;
  abierto: boolean;
  onAbierto: (abierto: boolean) => void;
  className?: string;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const caja = useRef<HTMLDivElement>(null);
  const buscador = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const cerrar = useRef(onAbierto);
  useEffect(() => {
    cerrar.current = onAbierto;
  });

  const actual = equipos[actualIdx];

  const cuentas = useMemo(() => {
    const c: Record<Filtro, number> = { todos: equipos.length, pendiente: 0, borrador: 0, completa: 0, na: 0 };
    for (const e of equipos) c[estadoDe(estados, e.id)]++;
    return c;
  }, [equipos, estados]);

  const visibles = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    return equipos
      .map((e, idx) => ({ e, idx }))
      .filter(({ e }) => filtro === "todos" || estadoDe(estados, e.id) === filtro)
      .filter(
        ({ e }) =>
          !t ||
          e.codigo.toLowerCase().includes(t) ||
          e.modelo.nombre.toLowerCase().includes(t) ||
          (e.serie ?? "").toLowerCase().includes(t)
      );
  }, [equipos, estados, busqueda, filtro]);

  // Al abrir: buscador limpio, foco en él con ratón (en el teléfono no, para no tapar la lista con el teclado)
  // y el equipo actual a la vista. Clic fuera o Escape cierran.
  useEffect(() => {
    if (!abierto) return;
    if (window.matchMedia("(pointer: fine)").matches) buscador.current?.focus();
    lista.current?.querySelector<HTMLElement>("[data-actual]")?.scrollIntoView({ block: "center" });
    const fuera = (e: PointerEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) cerrar.current(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar.current(false);
    };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  const alternar = () => {
    if (!abierto) {
      setBusqueda("");
      setFiltro("todos");
    }
    onAbierto(!abierto);
  };

  return (
    <div ref={caja} className={`relative ${className}`}>
      <button
        type="button"
        onClick={alternar}
        aria-expanded={abierto}
        aria-haspopup="listbox"
        className="flex w-full min-h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-left hover:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Equipo {actualIdx + 1} de {equipos.length}
          </span>
          <span className="block truncate text-sm font-bold text-gray-800">
            {actual?.codigo ?? "—"}
            {actual && <span className="ml-1.5 font-medium text-gray-500">{actual.modelo.nombre}</span>}
          </span>
        </span>
        {actual && <EtiquetaEstadoEquipo estado={estadoDe(estados, actual.id)} />}
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>

      {abierto && (
        <>
          {/* Teléfono: velo detrás del panel */}
          <div className="fixed inset-0 z-40 bg-black/20 sm:hidden" aria-hidden />
          <div
            className="fixed inset-x-2 top-16 z-50 flex max-h-[calc(100dvh-5rem)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 sm:max-h-[min(32rem,70dvh)] sm:w-[26rem]"
          >
            <div className="shrink-0 space-y-2 border-b border-gray-100 p-3">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  ref={buscador}
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por código, modelo o serie…"
                  aria-label="Buscar equipo"
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pl-9 pr-8 text-base sm:text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                {busqueda && (
                  <button
                    type="button"
                    onClick={() => setBusqueda("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-200"
                    aria-label="Borrar búsqueda"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {FILTROS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFiltro(f.id)}
                    aria-pressed={filtro === f.id}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                      filtro === f.id
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {f.texto} <span className="tabular-nums opacity-75">{cuentas[f.id]}</span>
                  </button>
                ))}
              </div>
            </div>

            <ul ref={lista} role="listbox" aria-label="Equipos de la jornada" className="flex-1 overflow-y-auto p-2">
              {visibles.length === 0 && (
                <li className="px-3 py-8 text-center text-sm text-gray-400">Ningún equipo coincide.</li>
              )}
              {visibles.map(({ e, idx }) => {
                const activo = idx === actualIdx;
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={activo}
                      data-actual={activo || undefined}
                      onClick={() => {
                        onElegir(idx);
                        onAbierto(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${
                        activo ? "bg-brand-50 ring-1 ring-brand-200" : "hover:bg-gray-50 active:bg-gray-100"
                      }`}
                    >
                      <span className="w-6 shrink-0 text-right text-[11px] font-semibold tabular-nums text-gray-400">
                        {idx + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-sm font-bold ${activo ? "text-brand-800" : "text-gray-800"}`}>
                          {e.codigo}
                        </span>
                        <span className="block truncate text-xs text-gray-500">{e.modelo.nombre}</span>
                      </span>
                      <EtiquetaEstadoEquipo estado={estadoDe(estados, e.id)} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

/** Botón para ir a cerrar la jornada: deshabilitado mientras falten equipos, y dice cuántos. */
export function BotonFinalizar({
  faltan,
  onClick,
  grande,
  className = "",
}: {
  faltan: number;
  onClick: () => void;
  /** Tamaño táctil (teléfono) */
  grande?: boolean;
  className?: string;
}) {
  const listo = faltan === 0;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!listo}
      title={listo ? "Cerrar la jornada" : "Inspecciona o marca «no aplica» los equipos que faltan"}
      className={`inline-flex items-center justify-center gap-1.5 font-bold transition-colors ${
        grande ? "min-h-11 rounded-xl px-4 text-sm" : "rounded-lg px-3 py-1.5 text-xs"
      } ${
        listo
          ? "bg-brand-600 text-white shadow-sm hover:bg-brand-700"
          : "cursor-not-allowed border border-gray-200 bg-gray-50 text-gray-500"
      } ${className}`}
    >
      <Flag size={grande ? 16 : 14} />
      {listo ? "Finalizar" : `Finalizar · faltan ${faltan}`}
    </button>
  );
}
