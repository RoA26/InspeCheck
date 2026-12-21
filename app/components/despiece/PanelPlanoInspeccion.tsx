"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, Workflow } from "lucide-react";
import PlanoDespiece from "@/app/components/despiece/PlanoDespiece";
import { mejorPlanoPara, type DespieceModelo, type EstadoPieza } from "@/lib/despiece";

type Props = {
  despiece: DespieceModelo;
  estados: Map<number, EstadoPieza>;
  resaltadas: number[];
  enfoque: number[] | null;
  onMarcadorClick?: (piezaId: number) => void;
  // lateral: columna fija del escritorio; superior: arriba y plegable (tablet y móvil)
  modo: "lateral" | "superior";
  encabezado?: ReactNode;
  className?: string;
  // Alto del plano en modo superior
  altoPlano?: string;
};

export const LEYENDA: { estado: EstadoPieza; texto: string; punto: string }[] = [
  { estado: "pendiente", texto: "Pendiente", punto: "bg-graphite-800" },
  { estado: "ok", texto: "OK", punto: "bg-green-600" },
  { estado: "falla", texto: "Falla", punto: "bg-red-600" },
  { estado: "na", texto: "N/A", punto: "bg-graphite-400" },
];

export function contarEstados(despiece: DespieceModelo, estados: Map<number, EstadoPieza>) {
  // Solo las piezas en el plano que revisa algún ítem del checklist
  const enPlano = new Set(despiece.planos.flatMap((p) => p.marcadores.map((m) => m.piezaId)));
  const cuenta: Record<EstadoPieza, number> = { pendiente: 0, ok: 0, falla: 0, na: 0, porDefinir: 0 };
  for (const id of enPlano) {
    const e = estados.get(id);
    if (e) cuenta[e]++;
  }
  return cuenta;
}

/** Plano del equipo durante la inspección, con su leyenda y cambio de vista automático. */
export default function PanelPlanoInspeccion({
  despiece,
  estados,
  resaltadas,
  enfoque,
  onMarcadorClick,
  modo,
  encabezado,
  className = "",
  altoPlano = "h-[40dvh] min-h-[240px]",
}: Props) {
  const [planoElegido, setPlanoElegido] = useState(0);
  const [abierto, setAbierto] = useState(true);
  const piezasMap = useMemo(() => new Map(despiece.piezas.map((p) => [p.id, p])), [despiece]);

  // Si el ítem actual no tiene globos en la vista elegida, se muestra la vista que sí los tiene
  const claveResaltadas = resaltadas.join(",");
  const [ultimaClave, setUltimaClave] = useState("");
  if (claveResaltadas !== ultimaClave) {
    setUltimaClave(claveResaltadas);
    const actual = despiece.planos[planoElegido];
    const tiene = actual?.marcadores.some((m) => resaltadas.includes(m.piezaId));
    if (resaltadas.length > 0 && !tiene) {
      const mejor = mejorPlanoPara(despiece.planos, resaltadas);
      if (mejor >= 0) setPlanoElegido(mejor);
    }
  }
  const indice = Math.min(planoElegido, despiece.planos.length - 1);
  const plano = despiece.planos[indice];
  const cuenta = contarEstados(despiece, estados);
  const fallas = cuenta.falla;

  const leyenda = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-gray-500">
      {LEYENDA.map((l) => (
        <span key={l.estado} className="flex items-center gap-1 tabular-nums">
          <span className={`h-2.5 w-2.5 rounded-full ${l.punto}`} />
          {l.texto}
          <span className="text-gray-400">{cuenta[l.estado]}</span>
        </span>
      ))}
      {cuenta.porDefinir > 0 && (
        <span className="flex items-center gap-1 tabular-nums text-red-700">
          <span className="h-2.5 w-2.5 rounded-full bg-white outline-1 outline-dashed outline-red-600" />
          Por definir
          <span className="text-red-400">{cuenta.porDefinir}</span>
        </span>
      )}
    </div>
  );

  const pestanas =
    despiece.planos.length > 1 ? (
      <div className="flex gap-1.5 overflow-x-auto">
        {despiece.planos.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPlanoElegido(i)}
            className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
              i === indice ? "bg-graphite-900 border-graphite-900 text-white" : "bg-white border-gray-200 text-gray-600 hover:border-brand-300"
            }`}
          >
            {p.nombre}
          </button>
        ))}
      </div>
    ) : null;

  const lienzo = (
    <PlanoDespiece
      plano={plano}
      piezas={piezasMap}
      estados={estados}
      resaltadas={resaltadas}
      enfoque={enfoque}
      onMarcadorClick={onMarcadorClick ? (id) => onMarcadorClick(id) : undefined}
    />
  );

  if (modo === "lateral") {
    return (
      <div className={`flex flex-col bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
        {encabezado && <div className="border-b border-gray-100">{encabezado}</div>}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-gray-100">
          {pestanas ?? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
              <Workflow size={14} className="text-brand-600" />
              {plano.nombre}
            </span>
          )}
          {leyenda}
        </div>
        <div className="relative flex-1 min-h-0 bg-white">{lienzo}</div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
      {encabezado && <div className="border-b border-gray-100">{encabezado}</div>}
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-bold text-gray-800">
          <Workflow size={16} className="text-brand-600" />
          Plano
          {fallas > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold tabular-nums">
              {fallas} {fallas === 1 ? "falla" : "fallas"}
            </span>
          )}
          <span className="text-xs font-medium text-gray-400 tabular-nums">
            {cuenta.ok + cuenta.falla + cuenta.na + cuenta.porDefinir}/
            {cuenta.ok + cuenta.falla + cuenta.na + cuenta.porDefinir + cuenta.pendiente} piezas
          </span>
        </span>
        {abierto ? <ChevronUp size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
      </button>
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${abierto ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2">
            {pestanas}
            {leyenda}
          </div>
          <div className={`${altoPlano} border-t border-gray-100`}>{abierto && lienzo}</div>
        </div>
      </div>
    </div>
  );
}
