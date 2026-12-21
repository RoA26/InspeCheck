"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ClipboardCheck, Copy, Plus, Save, Trash2 } from "lucide-react";
import {
  PLANTILLA_GENERICA,
  type CampoPlantilla,
  type FallaPlantilla,
  type ItemPlantilla,
  type Plantilla,
  type SeccionPlantilla,
} from "@/lib/hoja-vida";

/**
 * Editor de la plantilla de hoja de vida de un tipo de equipo: secciones con
 * sus ítems de verificación, mediciones y fallas. Lo que ya tiene datos en
 * registros no se puede eliminar, solo desactivar.
 */

// Cada elemento lleva una clave local estable para React (los nuevos aún no tienen id)
type ConClave<T> = T & { clave: string };
type ItemEd = ConClave<ItemPlantilla>;
type SeccionEd = ConClave<Omit<SeccionPlantilla, "items">> & { items: ItemEd[] };
type CampoEd = ConClave<CampoPlantilla>;
type FallaEd = ConClave<FallaPlantilla>;
type PlantillaEd = { secciones: SeccionEd[]; campos: CampoEd[]; fallas: FallaEd[] };

type TipoResumen = { id: number; nombre: string; plantillaHojaVida: { id: number } | null };

let contador = 0;
const clave = () => `n${++contador}`;

// conIds = false al copiar de otro tipo o de la plantilla genérica
function aEditable(p: Plantilla, conIds = true): PlantillaEd {
  const id = <T extends { id?: number }>(x: T) => (conIds ? x.id : undefined);
  const enUso = <T extends { enUso?: boolean }>(x: T) => (conIds ? x.enUso : false);
  return {
    secciones: p.secciones.map((s) => ({
      ...s,
      id: id(s),
      enUso: enUso(s),
      clave: clave(),
      items: s.items.map((i) => ({ ...i, id: id(i), enUso: enUso(i), clave: clave() })),
    })),
    campos: p.campos.map((c) => ({ ...c, id: id(c), enUso: enUso(c), clave: clave() })),
    fallas: p.fallas.map((f) => ({ ...f, id: id(f), enUso: enUso(f), clave: clave() })),
  };
}

const PLANTILLA_VACIA: Plantilla = {
  secciones: [{ codigo: "A", nombre: "", items: [{ codigo: "A1", nombre: "", criterio: null, metodo: null, activo: true }] }],
  campos: [],
  fallas: [],
};

function mover<T>(lista: T[], indice: number, delta: number): T[] {
  const destino = indice + delta;
  if (destino < 0 || destino >= lista.length) return lista;
  const copia = [...lista];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return copia;
}

const input =
  "w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500";
const botonIcono =
  "p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed";

export default function EditorHojaVida({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const tipoEquipoId = Number(id);

  const [tipoNombre, setTipoNombre] = useState("");
  const [plantilla, setPlantilla] = useState<PlantillaEd | null>(null);
  const [existe, setExiste] = useState(false);
  const [otrosTipos, setOtrosTipos] = useState<TipoResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [sucio, setSucio] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let vigente = true;
    Promise.all([
      fetch(`/api/tipos-equipo/${tipoEquipoId}/hoja-vida`).then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? "No se pudo cargar la plantilla");
        return res.json() as Promise<{ tipoEquipo: { nombre: string }; plantilla: Plantilla | null }>;
      }),
      fetch("/api/tipos-equipo").then((res) => (res.ok ? (res.json() as Promise<TipoResumen[]>) : [])),
    ])
      .then(([datos, tipos]) => {
        if (!vigente) return;
        setTipoNombre(datos.tipoEquipo.nombre);
        setExiste(datos.plantilla !== null);
        setPlantilla(datos.plantilla ? aEditable(datos.plantilla) : null);
        setOtrosTipos(tipos.filter((t) => t.id !== tipoEquipoId && t.plantillaHojaVida));
      })
      .catch((e) => vigente && setError(e instanceof Error ? e.message : "Error inesperado"))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [tipoEquipoId]);

  const actualizar = (cambio: (p: PlantillaEd) => PlantillaEd) => {
    setPlantilla((p) => (p ? cambio(p) : p));
    setSucio(true);
    setAviso("");
  };

  const empezarCon = async (origen: "generica" | "vacia" | number) => {
    setError("");
    if (origen === "generica") return actualizarBase(PLANTILLA_GENERICA);
    if (origen === "vacia") return actualizarBase(PLANTILLA_VACIA);
    const res = await fetch(`/api/tipos-equipo/${origen}/hoja-vida`);
    const datos = await res.json().catch(() => null);
    if (!res.ok || !datos?.plantilla) {
      setError("No se pudo copiar la plantilla de ese tipo");
      return;
    }
    actualizarBase(datos.plantilla as Plantilla);
  };

  const actualizarBase = (base: Plantilla) => {
    setPlantilla(aEditable(base, false));
    setSucio(true);
  };

  // ---------- Secciones e ítems ----------
  const cambiarSeccion = (si: number, cambio: Partial<SeccionEd>) =>
    actualizar((p) => ({ ...p, secciones: p.secciones.map((s, i) => (i === si ? { ...s, ...cambio } : s)) }));

  const cambiarItem = (si: number, ii: number, cambio: Partial<ItemEd>) =>
    actualizar((p) => ({
      ...p,
      secciones: p.secciones.map((s, i) =>
        i === si ? { ...s, items: s.items.map((it, j) => (j === ii ? { ...it, ...cambio } : it)) } : s
      ),
    }));

  const agregarItem = (si: number) =>
    actualizar((p) => ({
      ...p,
      secciones: p.secciones.map((s, i) =>
        i === si
          ? {
              ...s,
              items: [
                ...s.items,
                { clave: clave(), codigo: `${s.codigo}${s.items.length + 1}`, nombre: "", criterio: null, metodo: null, activo: true },
              ],
            }
          : s
      ),
    }));

  const agregarSeccion = () =>
    actualizar((p) => {
      const codigo = String.fromCharCode(65 + Math.min(p.secciones.length, 25));
      return {
        ...p,
        secciones: [
          ...p.secciones,
          {
            clave: clave(),
            codigo,
            nombre: "",
            items: [{ clave: clave(), codigo: `${codigo}1`, nombre: "", criterio: null, metodo: null, activo: true }],
          },
        ],
      };
    });

  // ---------- Guardar ----------
  const guardar = async () => {
    if (!plantilla) return;
    setGuardando(true);
    setError("");
    setAviso("");
    try {
      const res = await fetch(`/api/tipos-equipo/${tipoEquipoId}/hoja-vida`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        // El servidor toma solo los campos conocidos (ignora clave y enUso)
        body: JSON.stringify(plantilla),
      });
      const datos = await res.json().catch(() => null);
      if (!res.ok) throw new Error(datos?.message ?? "No se pudo guardar la plantilla");
      setPlantilla(aEditable(datos.plantilla as Plantilla));
      setExiste(true);
      setSucio(false);
      setAviso("Hoja de vida guardada. Los registros nuevos ya usan esta versión.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setGuardando(false);
    }
  };

  const totalItems = plantilla?.secciones.reduce((n, s) => n + s.items.length, 0) ?? 0;

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Hoja de vida</h1>
          <div className="flex items-center text-sm text-gray-500 flex-wrap">
            <span>Configuración</span>
            <span className="mx-2 text-gray-300">/</span>
            <Link href="/configuracion/tipos-equipo" className="hover:text-gray-700">
              Tipos de equipo
            </Link>
            <span className="mx-2 text-gray-300">/</span>
            <span className="text-brand-700 font-medium">{tipoNombre || "…"}</span>
          </div>
        </div>
        {plantilla && (
          <p className="text-sm text-gray-500 tabular-nums">
            {plantilla.secciones.length} secciones · {totalItems} ítems · {plantilla.campos.length} mediciones ·{" "}
            {plantilla.fallas.length} fallas
          </p>
        )}
      </div>

      <p className="text-sm text-gray-500 max-w-3xl">
        Define qué se revisa en la hoja de vida de los equipos de este tipo. Cada vez que alguien la llena
        se guarda un registro con fecha; los cambios aquí solo afectan a los registros nuevos. Lo que ya
        tiene datos no se puede eliminar, pero sí desactivar.
      </p>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {aviso && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
          {aviso}
        </div>
      )}

      {cargando ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400">Cargando…</div>
      ) : !plantilla ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-10 text-center space-y-5">
          <ClipboardCheck className="mx-auto text-gray-300" size={36} />
          <div>
            <p className="font-semibold text-gray-700">Este tipo todavía no tiene hoja de vida</p>
            <p className="text-sm text-gray-500 mt-1">Elige un punto de partida; podrás ajustarlo antes de guardar.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => void empezarCon("generica")}
              className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700"
            >
              Plantilla genérica
            </button>
            {otrosTipos.map((t) => (
              <button
                key={t.id}
                onClick={() => void empezarCon(t.id)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2"
              >
                <Copy size={15} /> Copiar de «{t.nombre}»
              </button>
            ))}
            <button
              onClick={() => void empezarCon("vacia")}
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Empezar en blanco
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Secciones */}
          {plantilla.secciones.map((s, si) => (
            <section key={s.clave} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <header className="p-4 flex flex-wrap items-center gap-3 border-b border-gray-100 bg-gray-50/60">
                <input
                  className={`${input} w-16 font-bold text-center`}
                  value={s.codigo}
                  onChange={(e) => cambiarSeccion(si, { codigo: e.target.value })}
                  aria-label="Código de la sección"
                  placeholder="A"
                />
                <input
                  className={`${input} flex-1 min-w-[200px] font-semibold`}
                  value={s.nombre}
                  onChange={(e) => cambiarSeccion(si, { nombre: e.target.value })}
                  aria-label="Nombre de la sección"
                  placeholder="Nombre de la sección"
                />
                <div className="flex items-center">
                  <button className={botonIcono} disabled={si === 0} onClick={() => actualizar((p) => ({ ...p, secciones: mover(p.secciones, si, -1) }))} aria-label="Subir sección">
                    <ArrowUp size={16} />
                  </button>
                  <button
                    className={botonIcono}
                    disabled={si === plantilla.secciones.length - 1}
                    onClick={() => actualizar((p) => ({ ...p, secciones: mover(p.secciones, si, 1) }))}
                    aria-label="Bajar sección"
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    className={`${botonIcono} hover:text-red-600 hover:bg-red-50`}
                    disabled={s.items.some((i) => i.enUso)}
                    title={s.items.some((i) => i.enUso) ? "Tiene ítems con datos: desactívalos en su lugar" : "Eliminar sección"}
                    onClick={() => actualizar((p) => ({ ...p, secciones: p.secciones.filter((_, i) => i !== si) }))}
                    aria-label="Eliminar sección"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </header>

              <div className="divide-y divide-gray-100">
                {s.items.map((it, ii) => (
                  <div key={it.clave} className={`p-4 grid grid-cols-12 gap-3 items-start ${it.activo ? "" : "bg-gray-50/70"}`}>
                    <input
                      className={`${input} col-span-2 md:col-span-1 font-bold text-center`}
                      value={it.codigo}
                      onChange={(e) => cambiarItem(si, ii, { codigo: e.target.value })}
                      aria-label="Código del ítem"
                    />
                    <div className="col-span-10 md:col-span-4">
                      <input
                        className={`${input} font-semibold ${it.activo ? "" : "text-gray-400"}`}
                        value={it.nombre}
                        onChange={(e) => cambiarItem(si, ii, { nombre: e.target.value })}
                        placeholder="Tarea de verificación"
                        aria-label="Tarea de verificación"
                      />
                    </div>
                    <textarea
                      rows={1}
                      className={`${input} col-span-12 md:col-span-4 resize-y`}
                      value={it.criterio ?? ""}
                      onChange={(e) => cambiarItem(si, ii, { criterio: e.target.value })}
                      placeholder="Criterio de aceptación"
                      aria-label="Criterio de aceptación"
                    />
                    <input
                      className={`${input} col-span-6 md:col-span-2`}
                      value={it.metodo ?? ""}
                      onChange={(e) => cambiarItem(si, ii, { metodo: e.target.value })}
                      placeholder="Método"
                      aria-label="Método o herramienta"
                    />
                    <div className="col-span-6 md:col-span-1 flex items-center justify-end gap-0.5">
                      <label className="flex items-center gap-1 text-[11px] font-semibold text-gray-500 mr-1" title="Los ítems inactivos no aparecen en registros nuevos">
                        <input
                          type="checkbox"
                          checked={it.activo}
                          onChange={(e) => cambiarItem(si, ii, { activo: e.target.checked })}
                          className="accent-brand-600"
                        />
                        Activo
                      </label>
                      <div className="flex flex-col">
                        <button
                          className={botonIcono}
                          disabled={ii === 0}
                          onClick={() => cambiarSeccion(si, { items: mover(s.items, ii, -1) })}
                          aria-label="Subir ítem"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          className={botonIcono}
                          disabled={ii === s.items.length - 1}
                          onClick={() => cambiarSeccion(si, { items: mover(s.items, ii, 1) })}
                          aria-label="Bajar ítem"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>
                      <button
                        className={`${botonIcono} hover:text-red-600 hover:bg-red-50`}
                        disabled={it.enUso || s.items.length === 1}
                        title={it.enUso ? "Tiene datos en registros: desactívalo en su lugar" : "Eliminar ítem"}
                        onClick={() => cambiarSeccion(si, { items: s.items.filter((_, j) => j !== ii) })}
                        aria-label="Eliminar ítem"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t border-gray-100">
                <button onClick={() => agregarItem(si)} className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
                  <Plus size={16} /> Agregar ítem
                </button>
              </div>
            </section>
          ))}
          <button
            onClick={agregarSeccion}
            className="w-full py-3 rounded-2xl border border-dashed border-gray-300 text-sm font-semibold text-gray-600 hover:border-brand-300 hover:text-brand-700 flex items-center justify-center gap-2"
          >
            <Plus size={16} /> Agregar sección
          </button>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Mediciones */}
            <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-3">
              <div>
                <h2 className="font-bold text-gray-900">Mediciones</h2>
                <p className="text-xs text-gray-500">Datos que se anotan en cada registro (presión, temperatura…).</p>
              </div>
              {plantilla.campos.map((c, ci) => (
                <div key={c.clave} className="flex flex-wrap items-center gap-2">
                  <input
                    className={`${input} flex-1 min-w-[160px] ${c.activo ? "" : "text-gray-400"}`}
                    value={c.nombre}
                    placeholder="Nombre"
                    aria-label="Nombre de la medición"
                    onChange={(e) => actualizar((p) => ({ ...p, campos: p.campos.map((x, i) => (i === ci ? { ...x, nombre: e.target.value } : x)) }))}
                  />
                  <input
                    className={`${input} w-24`}
                    value={c.unidad ?? ""}
                    placeholder="Unidad"
                    aria-label="Unidad"
                    onChange={(e) => actualizar((p) => ({ ...p, campos: p.campos.map((x, i) => (i === ci ? { ...x, unidad: e.target.value } : x)) }))}
                  />
                  <select
                    className={`${input} w-28`}
                    value={c.tipo}
                    aria-label="Tipo de dato"
                    onChange={(e) =>
                      actualizar((p) => ({
                        ...p,
                        campos: p.campos.map((x, i) => (i === ci ? { ...x, tipo: e.target.value === "texto" ? "texto" : "numero" } : x)),
                      }))
                    }
                  >
                    <option value="numero">Número</option>
                    <option value="texto">Texto</option>
                  </select>
                  <label className="flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                    <input
                      type="checkbox"
                      className="accent-brand-600"
                      checked={c.activo}
                      onChange={(e) => actualizar((p) => ({ ...p, campos: p.campos.map((x, i) => (i === ci ? { ...x, activo: e.target.checked } : x)) }))}
                    />
                    Activo
                  </label>
                  <button
                    className={`${botonIcono} hover:text-red-600 hover:bg-red-50`}
                    disabled={c.enUso}
                    title={c.enUso ? "Tiene datos en registros: desactívala en su lugar" : "Eliminar medición"}
                    onClick={() => actualizar((p) => ({ ...p, campos: p.campos.filter((_, i) => i !== ci) }))}
                    aria-label="Eliminar medición"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <button
                onClick={() => actualizar((p) => ({ ...p, campos: [...p.campos, { clave: clave(), nombre: "", unidad: null, tipo: "numero", activo: true }] }))}
                className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800"
              >
                <Plus size={16} /> Agregar medición
              </button>
            </section>

            {/* Fallas */}
            <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-3">
              <div>
                <h2 className="font-bold text-gray-900">Fallas</h2>
                <p className="text-xs text-gray-500">
                  Casillas de resumen. Si el nombre coincide con el de una pieza (fuga, solenoide, manómetro…),
                  la salud de esa pieza lo refleja hasta el siguiente mantenimiento.
                </p>
              </div>
              {plantilla.fallas.map((f, fi) => (
                <div key={f.clave} className="flex items-center gap-2">
                  <input
                    className={`${input} flex-1 ${f.activo ? "" : "text-gray-400"}`}
                    value={f.nombre}
                    placeholder="Nombre de la falla"
                    aria-label="Nombre de la falla"
                    onChange={(e) => actualizar((p) => ({ ...p, fallas: p.fallas.map((x, i) => (i === fi ? { ...x, nombre: e.target.value } : x)) }))}
                  />
                  <label className="flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                    <input
                      type="checkbox"
                      className="accent-brand-600"
                      checked={f.activo}
                      onChange={(e) => actualizar((p) => ({ ...p, fallas: p.fallas.map((x, i) => (i === fi ? { ...x, activo: e.target.checked } : x)) }))}
                    />
                    Activa
                  </label>
                  <button className={botonIcono} disabled={fi === 0} onClick={() => actualizar((p) => ({ ...p, fallas: mover(p.fallas, fi, -1) }))} aria-label="Subir falla">
                    <ArrowUp size={14} />
                  </button>
                  <button
                    className={`${botonIcono} hover:text-red-600 hover:bg-red-50`}
                    disabled={f.enUso}
                    title={f.enUso ? "Ya se marcó en registros: desactívala en su lugar" : "Eliminar falla"}
                    onClick={() => actualizar((p) => ({ ...p, fallas: p.fallas.filter((_, i) => i !== fi) }))}
                    aria-label="Eliminar falla"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <button
                onClick={() => actualizar((p) => ({ ...p, fallas: [...p.fallas, { clave: clave(), nombre: "", activo: true }] }))}
                className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800"
              >
                <Plus size={16} /> Agregar falla
              </button>
            </section>
          </div>

          {/* Barra de guardado */}
          <div className="fixed sobre-barra-inferior inset-x-0 z-30 pointer-events-none">
            <div className="max-w-5xl mx-auto px-4 pb-4 flex justify-end">
              <div className="pointer-events-auto flex items-center gap-3 bg-graphite-950 text-white rounded-2xl px-4 py-3 shadow-xl">
                <span className="text-sm text-graphite-400">
                  {sucio ? "Cambios sin guardar" : existe ? "Todo guardado" : "Plantilla nueva sin guardar"}
                </span>
                {sucio && existe && (
                  <button
                    onClick={() => window.location.reload()}
                    className="text-sm font-semibold text-graphite-400 hover:text-white"
                  >
                    Descartar
                  </button>
                )}
                <button
                  onClick={() => void guardar()}
                  disabled={guardando || !sucio}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-500 text-graphite-950 text-sm font-bold hover:bg-brand-400 disabled:opacity-50"
                >
                  <Save size={16} />
                  {guardando ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
