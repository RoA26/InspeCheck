"use client";

import { useState } from "react";
import { Check, Pencil, Tags, Trash2, X } from "lucide-react";
import { EtiquetaEstado } from "@/app/components/codigos/Codigo";
import { ESTADOS_CODIGO, ETIQUETA_ESTADO, SIN_CODIGO, type EstadoCodigo } from "@/lib/codigos";
import type { CodigoDePieza } from "@/lib/despiece";

export type CatalogoBreve = { id: number; nombre: string; activo: boolean };

type Edicion = { catalogoId: number; codigo: string; estado: EstadoCodigo; nota: string };

/** Códigos de la pieza en la lista del despiece: código y estado por catálogo. */
export function CodigosEnLista({ codigos }: { codigos?: CodigoDePieza[] }) {
  if (!codigos?.length) return null;
  return (
    <span className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
      {codigos.map((c) => (
        <span key={c.catalogoId} className="inline-flex items-center gap-1 text-[11px]" title={c.catalogo}>
          <span className="font-mono font-semibold text-graphite-700">{c.codigo}</span>
          {c.estado !== "CONFIRMADO" && <EtiquetaEstado estado={c.estado} compacta />}
        </span>
      ))}
    </span>
  );
}

/**
 * Ficha de la pieza: un renglón por catálogo con su código, estado y nota.
 * Los catálogos inactivos solo aparecen si la pieza ya tiene código en ellos.
 */
export function CodigosPieza({
  piezaId,
  codigos,
  catalogos,
  onCambio,
  onError,
}: {
  piezaId: number;
  codigos: CodigoDePieza[];
  catalogos: CatalogoBreve[];
  onCambio: () => void;
  onError: (mensaje: string) => void;
}) {
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const visibles = catalogos.filter((c) => c.activo || codigos.some((x) => x.catalogoId === c.id));

  const pedir = async (url: string, init: RequestInit) => {
    setOcupado(true);
    const res = await fetch(url, init);
    setOcupado(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      onError(data.message || "No se pudo guardar el código");
      return false;
    }
    return true;
  };

  const guardar = async () => {
    if (!edicion) return;
    if (!edicion.codigo.trim()) return onError("Escribe el código o quítalo");
    const ok = await pedir(`/api/piezas/${piezaId}/codigos`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(edicion),
    });
    if (ok) {
      setEdicion(null);
      onCambio();
    }
  };

  const quitar = async (catalogoId: number) => {
    if (await pedir(`/api/piezas/${piezaId}/codigos?catalogoId=${catalogoId}`, { method: "DELETE" })) {
      setEdicion(null);
      onCambio();
    }
  };

  return (
    <div>
      <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
        <Tags size={12} />
        Códigos por catálogo
      </p>
      {visibles.length === 0 ? (
        <p className="text-xs text-gray-400">
          No hay catálogos de códigos. Créalos en Configuración → Códigos de piezas.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {visibles.map((cat) => {
            const actual = codigos.find((c) => c.catalogoId === cat.id);
            const editando = edicion?.catalogoId === cat.id;
            return (
              <li key={cat.id} className="rounded-lg border border-gray-200 bg-white px-2 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-gray-600 truncate">{cat.nombre}</span>
                  {!editando && (
                    <span className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() =>
                          setEdicion({
                            catalogoId: cat.id,
                            codigo: actual?.codigo ?? "",
                            estado: actual?.estado ?? "REVISAR",
                            nota: actual?.nota ?? "",
                          })
                        }
                        className="p-1 rounded-md text-amber-600 hover:bg-amber-50"
                        aria-label={`Editar el código en ${cat.nombre}`}
                      >
                        <Pencil size={13} />
                      </button>
                      {actual && (
                        <button
                          onClick={() => void quitar(cat.id)}
                          disabled={ocupado}
                          className="p-1 rounded-md text-red-600 hover:bg-red-50 disabled:opacity-40"
                          aria-label={`Quitar el código en ${cat.nombre}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </span>
                  )}
                </div>
                {editando && edicion ? (
                  <div className="mt-1 space-y-1.5">
                    <div className="flex gap-1.5">
                      <input
                        autoFocus
                        value={edicion.codigo}
                        onChange={(e) => setEdicion({ ...edicion, codigo: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void guardar();
                          if (e.key === "Escape") setEdicion(null);
                        }}
                        placeholder="Código"
                        aria-label="Código"
                        maxLength={80}
                        className="w-24 px-2 py-1 text-sm font-mono rounded-md border border-gray-200 focus:outline-none focus:border-brand-500"
                      />
                      <select
                        value={edicion.estado}
                        onChange={(e) => setEdicion({ ...edicion, estado: e.target.value as EstadoCodigo })}
                        aria-label="Estado del código"
                        className="flex-1 px-1.5 py-1 text-xs rounded-md border border-gray-200"
                      >
                        {ESTADOS_CODIGO.map((e) => (
                          <option key={e} value={e}>
                            {ETIQUETA_ESTADO[e]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      value={edicion.nota}
                      onChange={(e) => setEdicion({ ...edicion, nota: e.target.value })}
                      placeholder="Nota (opcional)"
                      aria-label="Nota"
                      maxLength={500}
                      className="w-full px-2 py-1 text-xs rounded-md border border-gray-200 focus:outline-none focus:border-brand-500"
                    />
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setEdicion(null)} className="p-1 rounded-md text-gray-500 hover:bg-gray-100" aria-label="Cancelar">
                        <X size={14} />
                      </button>
                      <button
                        onClick={() => void guardar()}
                        disabled={ocupado}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50"
                      >
                        <Check size={13} />
                        Guardar
                      </button>
                    </div>
                  </div>
                ) : actual ? (
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="font-mono text-sm font-semibold text-graphite-900">{actual.codigo}</span>
                    <EtiquetaEstado estado={actual.estado} compacta />
                    {actual.nota && <span className="text-[11px] text-gray-400 truncate" title={actual.nota}>{actual.nota}</span>}
                  </div>
                ) : (
                  <p className="mt-0.5 text-xs italic text-gray-400">{SIN_CODIGO}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
