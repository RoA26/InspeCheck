"use client";

import { useRef, useState } from "react";
import { Camera, Check, Loader2, X } from "lucide-react";
import type { FallaPieza, PiezaDespiece } from "@/lib/despiece";
import { subirFoto, urlFoto } from "@/lib/fotos-cliente";

type Props = {
  piezas: PiezaDespiece[];
  // Piezas marcadas como falladas en este ítem
  marcadas: Record<number, FallaPieza>;
  onCambio: (marcadas: Record<number, FallaPieza>) => void;
  // Falta marcar cuál falló (al intentar guardar)
  pendiente?: boolean;
  grande?: boolean;
};

/**
 * Debajo de un ítem en falla: qué pieza o piezas fallaron, con observación y
 * foto opcionales. Si el ítem revisa una sola pieza, viene marcada.
 */
export default function SelectorPiezasFalla({ piezas, marcadas, onCambio, pendiente, grande }: Props) {
  const unica = piezas.length === 1;
  const efectivas: Record<number, FallaPieza> =
    unica && !marcadas[piezas[0].id] ? { [piezas[0].id]: { observacion: "", foto: null } } : marcadas;
  const [subiendo, setSubiendo] = useState<number | null>(null);
  const [error, setError] = useState("");
  const entradas = useRef<Record<number, HTMLInputElement | null>>({});

  const alternar = (id: number) => {
    if (unica) return;
    const copia = { ...efectivas };
    if (copia[id]) delete copia[id];
    else copia[id] = { observacion: "", foto: null };
    onCambio(copia);
  };
  const cambiar = (id: number, cambio: Partial<FallaPieza>) =>
    onCambio({ ...efectivas, [id]: { ...(efectivas[id] ?? { observacion: "", foto: null }), ...cambio } });

  const tomarFoto = async (id: number, archivo: File) => {
    setError("");
    setSubiendo(id);
    try {
      cambiar(id, { foto: await subirFoto(archivo) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir la foto");
    } finally {
      setSubiendo(null);
    }
  };

  const texto = grande ? "text-[15px]" : "text-sm";

  return (
    <div
      className={`rounded-lg border px-3 py-2.5 space-y-2 ${pendiente ? "border-red-300 bg-red-50/70" : "border-red-100 bg-red-50/40"}`}
      onClick={(e) => e.stopPropagation()}
    >
      <p className={`font-semibold ${pendiente ? "text-red-700" : "text-red-800"} ${grande ? "text-sm" : "text-xs"}`}>
        {unica ? "Pieza con falla" : "¿Qué pieza falló? Marca una o varias (también puedes tocarlas en el plano)"}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {piezas.map((p) => {
          const on = Boolean(efectivas[p.id]);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => alternar(p.id)}
              aria-pressed={on}
              disabled={unica}
              className={`flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-1 ${texto} font-semibold transition-colors disabled:cursor-default ${
                on ? "border-red-600 bg-red-600 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-red-300"
              }`}
            >
              <span
                className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
                  on ? "bg-white text-red-700" : "bg-graphite-800 text-white"
                }`}
              >
                {p.itemNumero ?? "•"}
              </span>
              {p.nombre}
              {on && !unica && <Check size={13} />}
            </button>
          );
        })}
      </div>

      {Object.entries(efectivas).map(([idTexto, detalle]) => {
        const id = Number(idTexto);
        const pieza = piezas.find((p) => p.id === id);
        if (!pieza) return null;
        return (
          <div key={id} className="flex items-start gap-2">
            <span className="mt-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white tabular-nums">
              {pieza.itemNumero ?? "•"}
            </span>
            <input
              value={detalle.observacion}
              onChange={(e) => cambiar(id, { observacion: e.target.value })}
              placeholder={`Observación sobre ${pieza.nombre.toLowerCase()} (opcional)`}
              className={`flex-1 min-w-0 px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg ${grande ? "text-[16px]" : "text-sm"} focus:outline-none focus:ring-1 focus:ring-red-400 focus:border-red-400`}
            />
            <input
              ref={(el) => {
                entradas.current[id] = el;
              }}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void tomarFoto(id, f);
              }}
            />
            {detalle.foto ? (
              <span className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urlFoto(detalle.foto)} alt="Foto de la falla" className="h-9 w-9 rounded-lg object-cover border border-gray-200" />
                <button
                  type="button"
                  onClick={() => cambiar(id, { foto: null })}
                  className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-graphite-900 text-white"
                  aria-label="Quitar foto"
                >
                  <X size={10} />
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => entradas.current[id]?.click()}
                disabled={subiendo === id}
                className="shrink-0 flex h-9 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-semibold text-gray-600 hover:border-brand-300 hover:text-brand-700 disabled:opacity-60"
                aria-label="Agregar foto"
              >
                {subiendo === id ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                <span className="hidden sm:inline">Foto</span>
              </button>
            )}
          </div>
        );
      })}
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
