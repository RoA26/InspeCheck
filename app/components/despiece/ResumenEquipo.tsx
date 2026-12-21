"use client";

import { useMemo } from "react";
import { CheckCircle2, ChevronRight, Pencil, TriangleAlert } from "lucide-react";
import type { DespieceModelo } from "@/lib/despiece";
import { urlFoto } from "@/lib/fotos-cliente";

export type FallaResumen = {
  piezaId: number;
  itemNombre: string;
  observacion: string | null;
  foto: string | null;
};

type Props = {
  codigo: string;
  despiece: DespieceModelo;
  fallas: FallaResumen[];
  esUltimo: boolean;
  onContinuar: () => void;
  onCorregir: () => void;
};

/**
 * Resumen del equipo recién guardado. El plano coloreado lo muestra el panel
 * del plano; aquí van las piezas con falla y el paso siguiente.
 */
export default function ResumenEquipo({ codigo, despiece, fallas, esUltimo, onContinuar, onCorregir }: Props) {
  const piezasMap = useMemo(() => new Map(despiece.piezas.map((p) => [p.id, p])), [despiece]);
  const nPiezas = new Set(fallas.map((f) => f.piezaId)).size;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className={`flex items-center gap-3 px-4 py-3.5 border-b ${nPiezas > 0 ? "bg-red-50/60 border-red-100" : "bg-green-50/60 border-green-100"}`}>
        {nPiezas > 0 ? (
          <TriangleAlert size={24} className="text-red-600 shrink-0" />
        ) : (
          <CheckCircle2 size={24} className="text-green-600 shrink-0" />
        )}
        <div className="min-w-0">
          <p className="text-lg font-bold text-gray-900">{codigo} guardado</p>
          <p className="text-sm text-gray-600">
            {nPiezas > 0
              ? `${nPiezas} ${nPiezas === 1 ? "pieza con falla" : "piezas con falla"}, marcadas en rojo en el plano`
              : "Sin piezas con falla"}
          </p>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {fallas.length === 0 ? (
          <p className="text-sm text-gray-500">Todas las piezas revisadas quedaron OK o no aplican.</p>
        ) : (
          <ul className="space-y-2">
            {fallas.map((f, i) => {
              const pieza = piezasMap.get(f.piezaId);
              return (
                <li key={i} className="flex items-start gap-3 rounded-lg border border-red-100 bg-red-50/40 px-3 py-2.5">
                  <span className="mt-0.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white tabular-nums">
                    {pieza?.itemNumero ?? "•"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900">{pieza?.nombre ?? "Pieza"}</p>
                    <p className="text-[11px] font-mono text-gray-500">{pieza?.codigoParte}</p>
                    <p className="text-xs text-gray-600 mt-0.5">Ítem: {f.itemNombre}</p>
                    {f.observacion && <p className="text-xs text-gray-700 mt-0.5 italic">“{f.observacion}”</p>}
                  </div>
                  {f.foto && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={urlFoto(f.foto)} alt="Foto de la falla" className="h-14 w-14 rounded-lg object-cover border border-gray-200" />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onCorregir}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <Pencil size={14} />
            Corregir
          </button>
          <button
            type="button"
            onClick={onContinuar}
            autoFocus
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm"
          >
            {esUltimo ? "Cerrar recorrido" : "Siguiente equipo"}
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
