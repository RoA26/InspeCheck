"use client";

import { useEffect, useMemo, useState } from "react";
import { Camera, Wrench } from "lucide-react";
import PlanoDespiece from "./PlanoDespiece";
import { cargarDespiece } from "./useDespieceInspeccion";
import type { DespieceModelo, EstadoPieza } from "@/lib/despiece";
import { urlFoto } from "@/lib/fotos-cliente";

export type PiezaFallaReporte = {
  id: number;
  itemId: number;
  piezaId: number;
  observacion: string | null;
  foto: string | null;
  pieza: { nombre: string; codigoParte: string | null; itemNumero: number | null };
};

type Props = {
  modeloId: number | null | undefined;
  fallas: PiezaFallaReporte[];
  // Nombre del ítem del checklist donde se marcó la falla
  nombreItem: (itemId: number) => string | undefined;
  // En móvil, el plano va arriba y la lista debajo
  apilado?: boolean;
};

/**
 * Piezas con falla de una inspección: el plano del modelo con esas piezas en
 * rojo (si el modelo tiene plano) y la lista con SKU, ítem, observación y foto.
 */
export default function PiezasFallaReporte({ modeloId, fallas, nombreItem, apilado = false }: Props) {
  const [cargado, setCargado] = useState<{ modeloId: number; despiece: DespieceModelo | null } | null>(null);

  useEffect(() => {
    if (!modeloId || fallas.length === 0) return;
    let vigente = true;
    cargarDespiece(modeloId, false).then((despiece) => {
      if (vigente) setCargado({ modeloId, despiece });
    });
    return () => {
      vigente = false;
    };
  }, [modeloId, fallas.length]);

  const despiece = cargado && cargado.modeloId === modeloId ? cargado.despiece : null;
  const piezasMap = useMemo(() => new Map((despiece?.piezas ?? []).map((p) => [p.id, p])), [despiece]);
  const estados = useMemo(() => new Map<number, EstadoPieza>(fallas.map((f) => [f.piezaId, "falla"])), [fallas]);

  // Planos donde aparece al menos una pieza con falla
  const planos = useMemo(
    () => (despiece?.planos ?? []).filter((pl) => pl.marcadores.some((m) => estados.has(m.piezaId))),
    [despiece, estados],
  );

  if (fallas.length === 0) return null;
  const nPiezas = estados.size;

  return (
    <div className="rounded-lg border border-red-100 bg-red-50/30 p-3 space-y-3">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-700">
        <Wrench size={13} />
        {nPiezas === 1 ? "1 pieza con falla" : `${nPiezas} piezas con falla`}
      </p>

      <div className={apilado ? "space-y-3" : "flex flex-col md:flex-row gap-3"}>
        {planos.length > 0 && (
          <div className={apilado ? "space-y-2" : "md:w-64 shrink-0 space-y-2"}>
            {planos.map((pl) => (
              <figure key={pl.id} className="rounded-md border border-gray-200 bg-white overflow-hidden">
                <div className={apilado ? "h-64" : "h-72"}>
                  <PlanoDespiece plano={pl} piezas={piezasMap} estados={estados} estatico />
                </div>
                {planos.length > 1 && (
                  <figcaption className="border-t border-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-500">
                    {pl.nombre}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        )}

        <ul className="min-w-0 flex-1 space-y-2">
          {fallas.map((f) => (
            <li key={f.id} className="flex items-start gap-2.5 rounded-md border border-red-100 bg-white px-2.5 py-2">
              <span className="mt-0.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white tabular-nums">
                {f.pieza.itemNumero ?? "•"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-900 leading-tight">{f.pieza.nombre}</p>
                {f.pieza.codigoParte && (
                  <p className="font-mono text-[11px] text-gray-500 break-all">{f.pieza.codigoParte}</p>
                )}
                {nombreItem(f.itemId) && <p className="text-xs text-gray-600">Ítem: {nombreItem(f.itemId)}</p>}
                {f.observacion && <p className="text-xs italic text-gray-700">“{f.observacion}”</p>}
              </div>
              {f.foto && (
                <a
                  href={urlFoto(f.foto)}
                  target="_blank"
                  rel="noreferrer"
                  className="relative shrink-0 overflow-hidden rounded-md border border-gray-200"
                  title="Ver foto"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={urlFoto(f.foto)} alt={`Foto de ${f.pieza.nombre}`} className="h-14 w-14 object-cover" loading="lazy" />
                  <Camera size={11} className="absolute bottom-0.5 right-0.5 text-white drop-shadow" />
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
