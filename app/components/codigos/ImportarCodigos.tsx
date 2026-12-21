"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Download, FileSpreadsheet, Upload, X } from "lucide-react";
import { EtiquetaEstado } from "@/app/components/codigos/Codigo";
import type { ResultadoFila, VistaImportacion } from "@/lib/excel/importarCodigos";

import TablaDesplazable from "@/app/components/TablaDesplazable";
type CatalogoDestino = { id: number; nombre: string; activo: boolean };
type Pestana = "nuevas" | "actualizaciones" | "sinCambios" | "noEmparejadas";

const PESTANAS: { clave: Pestana; titulo: string; clase: string }[] = [
  { clave: "nuevas", titulo: "Nuevas", clase: "text-brand-700" },
  { clave: "actualizaciones", titulo: "Actualizaciones", clase: "text-amber-700" },
  { clave: "sinCambios", titulo: "Sin cambios", clase: "text-gray-600" },
  { clave: "noEmparejadas", titulo: "No emparejadas", clase: "text-red-700" },
];

async function descargar(res: Response, nombre: string) {
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Importar códigos desde Excel: elegir archivo y catálogo destino, asignar los
 * modelos del Excel que no coinciden, revisar la vista previa y guardar.
 */
export function ImportarCodigos({
  catalogos,
  catalogoInicial,
  onCerrar,
  onGuardado,
}: {
  catalogos: CatalogoDestino[];
  catalogoInicial: number;
  onCerrar: () => void;
  onGuardado: (mensaje: string, catalogoId: number) => void;
}) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [catalogoId, setCatalogoId] = useState(catalogoInicial);
  const [mapeo, setMapeo] = useState<Record<string, number | null>>({});
  const [vista, setVista] = useState<VistaImportacion | null>(null);
  const [pestana, setPestana] = useState<Pestana>("nuevas");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const entrada = useRef<HTMLInputElement>(null);
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar.current();
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  const pedir = async (accion: "vista" | "guardar" | "no_emparejadas", m = mapeo, cat = catalogoId) => {
    if (!archivo) return null;
    const form = new FormData();
    form.append("archivo", archivo);
    form.append("mapeo", JSON.stringify(m));
    form.append("accion", accion);
    setOcupado(true);
    setError("");
    try {
      const res = await fetch(`/api/catalogos-codigos/${cat}/importar`, { method: "POST", body: form });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.message || "No se pudo leer el archivo");
        return null;
      }
      return res;
    } catch {
      setError("Sin conexión con el servidor");
      return null;
    } finally {
      setOcupado(false);
    }
  };

  const verPrevia = async (m = mapeo, cat = catalogoId) => {
    const res = await pedir("vista", m, cat);
    if (!res) return;
    const v = (await res.json()) as VistaImportacion;
    setVista(v);
    setPestana((p) => (vista ? p : v.nuevas.length ? "nuevas" : v.actualizaciones.length ? "actualizaciones" : "noEmparejadas"));
  };

  const asignarModelo = (clave: string, valor: string) => {
    const m = { ...mapeo, [clave]: valor ? Number(valor) : null };
    setMapeo(m);
    void verPrevia(m);
  };

  const guardar = async () => {
    const res = await pedir("guardar");
    if (!res) return;
    const r = (await res.json()) as { creados: number; actualizados: number; noEmparejadas: number };
    const destino = catalogos.find((c) => c.id === catalogoId)?.nombre ?? "el catálogo";
    onGuardado(
      `Importación guardada en ${destino}: ${r.creados} ${r.creados === 1 ? "código nuevo" : "códigos nuevos"}, ${r.actualizados} ${
        r.actualizados === 1 ? "actualizado" : "actualizados"
      }. ${r.noEmparejadas} filas quedaron sin emparejar.`,
      catalogoId,
    );
  };

  const bajarNoEmparejadas = async () => {
    const res = await pedir("no_emparejadas");
    if (res) await descargar(res, "codigos_no_emparejados.xlsx");
  };

  const cambios = vista ? vista.nuevas.length + vista.actualizaciones.length : 0;
  const filas: ResultadoFila[] = vista ? vista[pestana] : [];

  return (
    <div className="fixed inset-0 z-[60] flex items-stretch sm:items-center justify-center sm:p-6">
      <div className="absolute inset-0 bg-black/40" onClick={() => !ocupado && onCerrar()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Importar códigos"
        className="relative z-10 flex w-full max-w-5xl max-h-[100dvh] sm:max-h-[92dvh] flex-col bg-white sm:rounded-2xl shadow-lg"
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <FileSpreadsheet size={20} className="text-brand-600" />
            Importar códigos desde Excel
          </h2>
          <button onClick={onCerrar} disabled={ocupado} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Paso 1: archivo y destino */}
          <div className="grid gap-3 sm:grid-cols-[1fr_260px_auto] sm:items-end">
            <div>
              <span className="block text-xs font-semibold text-gray-500 uppercase mb-1">Archivo .xlsx</span>
              <input
                ref={entrada}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  setArchivo(e.target.files?.[0] ?? null);
                  setVista(null);
                  setMapeo({});
                }}
              />
              <button
                onClick={() => entrada.current?.click()}
                className="flex w-full items-center gap-2 rounded-xl border border-dashed border-brand-300 bg-brand-50/40 px-3 py-2.5 text-left text-sm hover:bg-brand-50"
              >
                <Upload size={16} className="shrink-0 text-brand-700" />
                <span className={`truncate ${archivo ? "font-semibold text-gray-800" : "text-gray-500"}`}>
                  {archivo ? archivo.name : "Elegir archivo (hoja Importar_InspeCheck o con la columna codigo_cliente)"}
                </span>
              </button>
            </div>
            <label className="block">
              <span className="block text-xs font-semibold text-gray-500 uppercase mb-1">Catálogo destino</span>
              <select
                value={catalogoId}
                onChange={(e) => {
                  const cat = Number(e.target.value);
                  setCatalogoId(cat);
                  if (vista) void verPrevia(mapeo, cat);
                }}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm"
              >
                {catalogos.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                    {c.activo ? "" : " (inactivo)"}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => void verPrevia()}
              disabled={!archivo || ocupado}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-graphite-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-graphite-800 disabled:opacity-50"
            >
              Vista previa
              <ArrowRight size={16} />
            </button>
          </div>

          {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          {vista && (
            <>
              <p className="text-sm text-gray-500">
                Hoja <strong className="text-gray-700">{vista.hoja}</strong> · {vista.total} filas. Nada se guarda hasta que
                pulses «Guardar». Las filas no emparejadas no crean piezas.
              </p>

              {/* Paso 2: modelos del Excel */}
              {vista.modelosExcel.length > 0 && (
                <div className="rounded-2xl border border-gray-200">
                  <div className="border-b border-gray-100 px-4 py-2.5">
                    <h3 className="text-sm font-bold text-gray-800">
                      Modelos del Excel
                      <span className="ml-2 text-xs font-medium text-gray-500 tabular-nums">
                        {vista.modelosExcel.filter((m) => m.modeloId).length} de {vista.modelosExcel.length} asignados
                      </span>
                    </h3>
                    <p className="text-xs text-gray-500">
                      Se empareja por modelo + ítem del despiece. Asigna los nombres que no coinciden con un modelo de InspeCheck; si
                      no, se intenta por SKU Poliway (solo si es único).
                    </p>
                  </div>
                  <ul className="grid gap-x-6 sm:grid-cols-2 px-4 py-2 max-h-44 overflow-y-auto">
                    {vista.modelosExcel.map((m) => (
                      <li key={m.clave} className="flex items-center justify-between gap-2 py-1.5 border-b border-gray-50 last:border-0">
                        <span className="min-w-0 text-sm">
                          <span className="font-medium text-gray-800">{m.nombre}</span>
                          <span className="ml-1.5 text-xs text-gray-400 tabular-nums">{m.filas}</span>
                        </span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {m.automatico && <span className="text-[10px] font-semibold text-brand-700">mismo nombre</span>}
                          <select
                            value={m.modeloId ?? ""}
                            onChange={(e) => asignarModelo(m.clave, e.target.value)}
                            disabled={ocupado}
                            aria-label={`Modelo de InspeCheck para ${m.nombre}`}
                            className={`px-2 py-1 text-sm rounded-lg border ${
                              m.modeloId ? "border-brand-300 bg-brand-50 text-brand-800" : "border-gray-200 text-gray-500"
                            }`}
                          >
                            <option value="">— sin asignar —</option>
                            {vista.modelos.map((mo) => (
                              <option key={mo.id} value={mo.id}>
                                {mo.nombre}
                              </option>
                            ))}
                          </select>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Paso 3: resultado */}
              <div>
                <div className="flex flex-wrap gap-2" role="tablist">
                  {PESTANAS.map((p) => (
                    <button
                      key={p.clave}
                      role="tab"
                      aria-selected={pestana === p.clave}
                      onClick={() => setPestana(p.clave)}
                      className={`rounded-xl border px-3 py-2 text-left ${
                        pestana === p.clave ? "border-graphite-900 bg-graphite-900 text-white" : "border-gray-200 bg-white hover:border-brand-300"
                      }`}
                    >
                      <span className={`block text-xl font-bold tabular-nums ${pestana === p.clave ? "text-white" : p.clase}`}>
                        {vista[p.clave].length}
                      </span>
                      <span className="block text-xs font-semibold">{p.titulo}</span>
                    </button>
                  ))}
                </div>

                <TablaDesplazable className="mt-3 overflow-hidden rounded-xl border border-gray-200">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="px-3 py-2 text-right font-semibold">Fila</th>
                        <th className="px-3 py-2 text-left font-semibold">Código</th>
                        <th className="px-3 py-2 text-left font-semibold">Excel (modelo · ítem · SKU)</th>
                        {pestana === "noEmparejadas" ? (
                          <th className="px-3 py-2 text-left font-semibold">Motivo</th>
                        ) : (
                          <>
                            <th className="px-3 py-2 text-left font-semibold">Pieza en InspeCheck</th>
                            <th className="px-3 py-2 text-left font-semibold">Estado</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filas.map((r) => (
                        <tr key={r.fila}>
                          <td className="px-3 py-1.5 text-right tabular-nums text-gray-400">{r.fila}</td>
                          <td className="px-3 py-1.5 whitespace-nowrap">
                            <span className="font-mono font-semibold text-graphite-900">{r.codigo || "—"}</span>
                            {r.anterior && r.anterior.codigo !== r.codigo && (
                              <span className="block text-[11px] text-gray-400 line-through font-mono">{r.anterior.codigo}</span>
                            )}
                          </td>
                          <td className="px-3 py-1.5 text-xs text-gray-600">
                            {[r.modeloExcel, r.item && `ítem ${r.item}`, r.sku && `SKU ${r.sku}`].filter(Boolean).join(" · ")}
                            {r.descripcion && <span className="block text-gray-400 truncate max-w-72">{r.descripcion}</span>}
                          </td>
                          {pestana === "noEmparejadas" ? (
                            <td className="px-3 py-1.5 text-xs text-red-700">{r.motivo}</td>
                          ) : (
                            <>
                              <td className="px-3 py-1.5">
                                <span className="text-gray-800">
                                  {r.pieza?.modelo} {r.pieza?.itemNumero != null && `· ${r.pieza.itemNumero}`} · {r.pieza?.nombre}
                                </span>
                                <span className="block text-[11px] text-gray-400">
                                  {r.via === "modelo_item" ? "por modelo + ítem" : "por SKU Poliway"} · {r.pieza?.codigoParte}
                                </span>
                              </td>
                              <td className="px-3 py-1.5 whitespace-nowrap">
                                <EtiquetaEstado estado={r.estado} />
                                {r.anterior && r.anterior.estado !== r.estado && (
                                  <span className="ml-1 text-[11px] text-gray-400">antes {r.anterior.estado.toLowerCase()}</span>
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                      {filas.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-sm text-gray-400">
                            Nada en esta lista.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </TablaDesplazable>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-gray-100 px-5 py-3">
          <button
            onClick={() => void bajarNoEmparejadas()}
            disabled={!vista || vista.noEmparejadas.length === 0 || ocupado}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
          >
            <Download size={15} />
            Descargar no emparejadas
          </button>
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <button onClick={onCerrar} disabled={ocupado} className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
              Cancelar
            </button>
            <button
              onClick={() => void guardar()}
              disabled={!vista || cambios === 0 || ocupado}
              className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
            >
              {ocupado ? "Un momento…" : cambios === 0 ? "Nada que guardar" : `Guardar ${cambios} ${cambios === 1 ? "cambio" : "cambios"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
