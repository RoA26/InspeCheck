"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus, Search, Trash2 } from "lucide-react";
import { CodigoCliente } from "@/app/components/codigos/Codigo";
import {
  CLASE_ESTADO_ORDEN, ETIQUETA_ESTADO_ORDEN, type DatosPiezaLinea, type EstadoOrden, type PiezaBuscada,
} from "@/lib/ordenes-tipos";

import TablaDesplazable from "@/app/components/TablaDesplazable";
/** Línea en edición: datos de la pieza + cantidad y observación. */
export type LineaEditable = DatosPiezaLinea & { cantidad: number; observacion: string; equipos?: string[] };

export const ROLES_GESTION = ["admin", "ingeniero"];

export function EstadoOrden({ estado }: { estado: EstadoOrden }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${CLASE_ESTADO_ORDEN[estado]}`}>
      {ETIQUETA_ESTADO_ORDEN[estado]}
    </span>
  );
}

function PiezaCelda({ l }: { l: DatosPiezaLinea }) {
  return (
    <>
      <span className="block font-medium text-gray-800 leading-snug">{l.nombrePieza}</span>
      <span className="block text-[11px] text-gray-500">
        {l.modeloNombre}
        {l.itemNumero != null && ` · N.º ${l.itemNumero}`}
        {!l.piezaActiva && <span className="ml-1 text-amber-700">· pieza desactivada</span>}
      </span>
    </>
  );
}

/**
 * Tabla de líneas: ítem, pieza, código del cliente, SKU Poliway y cantidad.
 * Editable en borrador (cantidad, observación, quitar); si no, solo lectura.
 */
export function TablaLineas({
  lineas,
  catalogo,
  editable,
  onCambiar,
  conEquipos,
}: {
  lineas: LineaEditable[];
  catalogo: string;
  editable: boolean;
  onCambiar?: (lineas: LineaEditable[]) => void;
  conEquipos?: boolean;
}) {
  const cambiar = (i: number, cambio: Partial<LineaEditable>) =>
    onCambiar?.(lineas.map((l, j) => (j === i ? { ...l, ...cambio } : l)));
  const total = lineas.reduce((s, l) => s + (Number.isFinite(l.cantidad) ? l.cantidad : 0), 0);

  return (
    <TablaDesplazable>
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-3 py-2 text-center font-semibold w-12">Ítem</th>
            <th className="px-3 py-2 text-left font-semibold">Pieza</th>
            <th className="px-3 py-2 text-left font-semibold">Código {catalogo}</th>
            <th className="px-3 py-2 text-left font-semibold">SKU Poliway</th>
            <th className="px-3 py-2 text-center font-semibold w-32">Cantidad</th>
            <th className="px-3 py-2 text-left font-semibold">Observación</th>
            {editable && <th className="px-2 py-2 w-10" />}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {lineas.map((l, i) => (
            <tr key={l.piezaId} className="align-top">
              <td className="px-3 py-2.5 text-center tabular-nums text-gray-500">{i + 1}</td>
              <td className="px-3 py-2.5">
                <PiezaCelda l={l} />
                {conEquipos && l.equipos && l.equipos.length > 0 && (
                  <span className="block text-[11px] text-gray-400">Falló en {l.equipos.join(", ")}</span>
                )}
              </td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                <CodigoCliente codigo={l.codigoCliente} estado={l.estadoCodigo} />
              </td>
              <td className="px-3 py-2.5 font-mono text-xs text-gray-600 whitespace-nowrap">{l.skuPoliway || "—"}</td>
              <td className="px-3 py-2">
                {editable ? (
                  <div className="flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => cambiar(i, { cantidad: Math.max(1, (l.cantidad || 1) - 1) })}
                      className="p-1 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50"
                      aria-label={`Restar una unidad de ${l.nombrePieza}`}
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      value={Number.isFinite(l.cantidad) ? l.cantidad : ""}
                      onChange={(e) => {
                        const n = Number(e.target.value.replace(/\D/g, ""));
                        cambiar(i, { cantidad: e.target.value === "" ? NaN : n });
                      }}
                      inputMode="numeric"
                      aria-label={`Cantidad de ${l.nombrePieza}`}
                      className={`w-14 px-1.5 py-1 text-center text-sm font-bold tabular-nums rounded-md border focus:outline-none focus:border-brand-500 ${
                        Number.isFinite(l.cantidad) && l.cantidad > 0 ? "border-gray-200" : "border-red-400 bg-red-50"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => cambiar(i, { cantidad: (Number.isFinite(l.cantidad) ? l.cantidad : 0) + 1 })}
                      className="p-1 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50"
                      aria-label={`Sumar una unidad de ${l.nombrePieza}`}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                ) : (
                  <span className="block text-center font-bold tabular-nums text-gray-900">{l.cantidad}</span>
                )}
              </td>
              <td className="px-3 py-2">
                {editable ? (
                  <input
                    value={l.observacion}
                    onChange={(e) => cambiar(i, { observacion: e.target.value })}
                    maxLength={300}
                    placeholder="Opcional"
                    aria-label={`Observación de ${l.nombrePieza}`}
                    className="w-full min-w-40 px-2 py-1 text-sm rounded-md border border-gray-200 focus:outline-none focus:border-brand-500"
                  />
                ) : (
                  <span className="text-gray-600">{l.observacion || ""}</span>
                )}
              </td>
              {editable && (
                <td className="px-2 py-2">
                  <button
                    type="button"
                    onClick={() => onCambiar?.(lineas.filter((_, j) => j !== i))}
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                    aria-label={`Quitar ${l.nombrePieza}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </td>
              )}
            </tr>
          ))}
          {lineas.length === 0 && (
            <tr>
              <td colSpan={editable ? 7 : 6} className="px-3 py-8 text-center text-sm text-gray-400">
                La orden aún no tiene piezas.
              </td>
            </tr>
          )}
        </tbody>
        {lineas.length > 0 && (
          <tfoot>
            <tr className="border-t border-gray-200">
              <td colSpan={4} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                Total de unidades
              </td>
              <td className="px-3 py-2 text-center text-base font-bold tabular-nums text-gray-900">{total}</td>
              <td colSpan={editable ? 2 : 1} />
            </tr>
          </tfoot>
        )}
      </table>
    </TablaDesplazable>
  );
}

/** Buscador de piezas por nombre, SKU o código del cliente, para agregarlas a la orden. */
export function BuscadorPiezas({ catalogoId, onElegir }: { catalogoId: number | null; onElegir: (p: PiezaBuscada) => void }) {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<PiezaBuscada[]>([]);
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = texto.trim();
    if (q.length < 2) return;
    let vigente = true;
    const t = setTimeout(() => {
      fetch(`/api/piezas/buscar?q=${encodeURIComponent(q)}${catalogoId ? `&catalogoId=${catalogoId}` : ""}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((d: PiezaBuscada[]) => vigente && setResultados(d))
        .catch(() => vigente && setResultados([]));
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [texto, catalogoId]);

  useEffect(() => {
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, []);

  const visibles = texto.trim().length >= 2 ? resultados : [];

  return (
    <div ref={caja} className="relative">
      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onKeyDown={(e) => e.key === "Escape" && setAbierto(false)}
        placeholder="Agregar pieza: busca por nombre, SKU Poliway o código del cliente"
        aria-label="Buscar pieza para agregar"
        className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
      />
      {abierto && visibles.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg divide-y divide-gray-50">
          {visibles.map((p) => (
            <li key={p.piezaId}>
              <button
                type="button"
                onClick={() => {
                  onElegir(p);
                  setTexto("");
                  setAbierto(false);
                }}
                className="flex w-full items-start justify-between gap-3 px-3 py-2 text-left hover:bg-brand-50"
              >
                <span className="min-w-0">
                  <PiezaCelda l={p} />
                </span>
                <span className="shrink-0 text-right">
                  <CodigoCliente codigo={p.codigoCliente} estado={p.estadoCodigo} />
                  <span className="block font-mono text-[11px] text-gray-500">{p.skuPoliway}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {abierto && texto.trim().length >= 2 && visibles.length === 0 && (
        <p className="absolute z-30 mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-400 shadow-lg">
          Ninguna pieza coincide.
        </p>
      )}
    </div>
  );
}

/** Agrega la pieza a las líneas; si ya está, suma una unidad. */
export function agregarPieza(lineas: LineaEditable[], p: PiezaBuscada): LineaEditable[] {
  const i = lineas.findIndex((l) => l.piezaId === p.piezaId);
  if (i >= 0) return lineas.map((l, j) => (j === i ? { ...l, cantidad: (Number.isFinite(l.cantidad) ? l.cantidad : 0) + 1 } : l));
  return [...lineas, { ...p, cantidad: 1, observacion: "" }];
}

export const lineasValidas = (lineas: LineaEditable[]) => lineas.every((l) => Number.isInteger(l.cantidad) && l.cantidad > 0);

export const lineasParaGuardar = (lineas: LineaEditable[]) =>
  lineas.map((l) => ({ piezaId: l.piezaId, cantidad: l.cantidad, observacion: l.observacion }));
