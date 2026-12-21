"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardCheck, Pencil, Plus, Shapes, Trash2, Workflow, X } from "lucide-react";
import { ICONOS_EQUIPO, IconoTipoEquipo } from "@/lib/iconos-equipo";

type Modelo = {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  tipoEquipoId: number;
  _count: { equipos: number; piezas: number; despieces: number };
};

type TipoEquipo = {
  id: number;
  nombre: string;
  descripcion: string | null;
  icono: string | null;
  activo: boolean;
  modelos: Modelo[];
  _count: { equipos: number };
  plantillaHojaVida: { id: number } | null;
};

type FormTipo = {
  id: number | null;
  nombre: string;
  descripcion: string;
  icono: string;
  activo: boolean;
};

type FormModelo = {
  id: number | null;
  tipoEquipoId: number;
  nombre: string;
  descripcion: string;
  activo: boolean;
};

const TIPO_VACIO: FormTipo = { id: null, nombre: "", descripcion: "", icono: "cog", activo: true };

const inputClase =
  "w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all";
const labelClase = "block text-xs font-semibold text-gray-500 uppercase mb-1";

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

// Envía un cambio a la API y devuelve el mensaje de error si falla
async function enviar(url: string, method: string, body: unknown): Promise<string | null> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data.message || "No se pudo guardar el cambio";
}

export default function TiposEquipoPage() {
  const [tipos, setTipos] = useState<TipoEquipo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [formTipo, setFormTipo] = useState<FormTipo | null>(null);
  const [formModelo, setFormModelo] = useState<FormModelo | null>(null);
  const [errorForm, setErrorForm] = useState("");
  const [guardando, setGuardando] = useState(false);
  // Se incrementa para volver a pedir la lista después de un cambio
  const [version, setVersion] = useState(0);
  const cargar = () => setVersion((v) => v + 1);

  useEffect(() => {
    let vigente = true;
    fetch("/api/tipos-equipo")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((datos: TipoEquipo[]) => {
        if (!vigente) return;
        setTipos(datos);
        setError("");
      })
      .catch(() => vigente && setError("No se pudieron cargar los tipos de equipo."))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [version]);

  const guardarTipo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTipo) return;
    setGuardando(true);
    const fallo = await enviar("/api/tipos-equipo", formTipo.id ? "PUT" : "POST", formTipo);
    setGuardando(false);
    if (fallo) return setErrorForm(fallo);
    setFormTipo(null);
    cargar();
  };

  const guardarModelo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formModelo) return;
    setGuardando(true);
    const fallo = await enviar("/api/modelos", formModelo.id ? "PUT" : "POST", formModelo);
    setGuardando(false);
    if (fallo) return setErrorForm(fallo);
    setFormModelo(null);
    cargar();
  };

  const eliminar = async (url: string, id: number, nombre: string) => {
    if (!confirm(`¿Eliminar "${nombre}"?`)) return;
    const fallo = await enviar(url, "DELETE", { id });
    if (fallo) return setError(fallo);
    setError("");
    cargar();
  };

  const abrirTipo = (tipo?: TipoEquipo) => {
    setErrorForm("");
    setFormTipo(
      tipo
        ? {
            id: tipo.id,
            nombre: tipo.nombre,
            descripcion: tipo.descripcion ?? "",
            icono: tipo.icono ?? "cog",
            activo: tipo.activo,
          }
        : TIPO_VACIO
    );
  };

  const abrirModelo = (tipoEquipoId: number, modelo?: Modelo) => {
    setErrorForm("");
    setFormModelo(
      modelo
        ? {
            id: modelo.id,
            tipoEquipoId,
            nombre: modelo.nombre,
            descripcion: modelo.descripcion ?? "",
            activo: modelo.activo,
          }
        : { id: null, tipoEquipoId, nombre: "", descripcion: "", activo: true }
    );
  };

  const tipoDelModelo = formModelo ? tipos.find((t) => t.id === formModelo.tipoEquipoId) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Tipos de equipo</h1>
          <div className="flex items-center text-sm text-gray-500">
            <span>Configuración</span>
            <span className="mx-2 text-gray-300">/</span>
            <Link href="/equipos" className="hover:text-gray-700">
              Equipos
            </Link>
            <span className="mx-2 text-gray-300">/</span>
            <span className="text-brand-700 font-medium">Tipos de equipo</span>
          </div>
        </div>
        <button
          onClick={() => abrirTipo()}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors shadow-lg shadow-brand-500/20 font-semibold"
        >
          <Plus size={20} />
          <span>Nuevo tipo</span>
        </button>
      </div>

      <p className="text-sm text-gray-500 max-w-2xl">
        Cada equipo pertenece a un tipo y a uno de sus modelos. Los tipos o modelos con equipos
        registrados no se pueden eliminar, pero sí desactivar para que no aparezcan al crear equipos.
      </p>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {cargando ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400">
          Cargando tipos de equipo...
        </div>
      ) : tipos.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center">
          <Shapes className="mx-auto text-gray-300" size={36} />
          <p className="mt-3 font-semibold text-gray-700">Todavía no hay tipos de equipo</p>
          <p className="text-sm text-gray-500 mt-1">
            Crea el primero (por ejemplo, &quot;Bomba centrífuga&quot;) y luego agrega sus modelos.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {tipos.map((tipo) => (
            <section
              key={tipo.id}
              className={`bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden ${
                tipo.activo ? "" : "opacity-70"
              }`}
            >
              <header className="p-5 flex items-start gap-4 border-b border-gray-100">
                <div className="w-11 h-11 rounded-xl bg-graphite-950 text-brand flex items-center justify-center shrink-0">
                  <IconoTipoEquipo nombre={tipo.icono} size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-bold text-gray-900 truncate">{tipo.nombre}</h2>
                    {!tipo.activo && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-600">
                        Inactivo
                      </span>
                    )}
                  </div>
                  {tipo.descripcion && (
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{tipo.descripcion}</p>
                  )}
                  <p className="text-xs text-gray-400 mt-1.5 tabular-nums">
                    {plural(tipo.modelos.length, "modelo", "modelos")} ·{" "}
                    {plural(tipo._count.equipos, "equipo", "equipos")}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Link
                    href={`/configuracion/tipos-equipo/${tipo.id}/hoja-vida`}
                    className={`flex items-center gap-1.5 px-3 py-1.5 mr-1 rounded-full text-xs font-semibold border transition-colors ${
                      tipo.plantillaHojaVida
                        ? "border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100"
                        : "border-dashed border-gray-300 text-gray-500 hover:border-brand-300 hover:text-brand-700"
                    }`}
                    title={tipo.plantillaHojaVida ? "Editar la hoja de vida de este tipo" : "Este tipo aún no tiene hoja de vida"}
                  >
                    <ClipboardCheck size={14} />
                    {tipo.plantillaHojaVida ? "Hoja de vida" : "Configurar hoja de vida"}
                  </Link>
                  <button
                    onClick={() => abrirTipo(tipo)}
                    className="p-2 rounded-full hover:bg-amber-50 text-amber-600 transition-colors"
                    aria-label={`Editar ${tipo.nombre}`}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    onClick={() => void eliminar("/api/tipos-equipo", tipo.id, tipo.nombre)}
                    disabled={tipo.modelos.length > 0 || tipo._count.equipos > 0}
                    title={
                      tipo.modelos.length > 0 || tipo._count.equipos > 0
                        ? "Tiene modelos o equipos: desactívalo en su lugar"
                        : "Eliminar"
                    }
                    className="p-2 rounded-full hover:bg-red-50 text-red-600 transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                    aria-label={`Eliminar ${tipo.nombre}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </header>

              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Modelos
                  </h3>
                  <button
                    onClick={() => abrirModelo(tipo.id)}
                    className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800"
                  >
                    <Plus size={16} />
                    Agregar modelo
                  </button>
                </div>

                {tipo.modelos.length === 0 ? (
                  <p className="text-sm text-gray-400 py-3">
                    Sin modelos. Agrega uno para poder registrar equipos de este tipo.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {tipo.modelos.map((modelo) => {
                      const enUso = modelo._count.equipos > 0 || modelo._count.piezas > 0;
                      return (
                        <li key={modelo.id} className="py-2.5 flex items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-gray-800 truncate">
                                {modelo.nombre}
                              </span>
                              {!modelo.activo && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-500">
                                  Inactivo
                                </span>
                              )}
                            </div>
                            {modelo.descripcion && (
                              <p className="text-xs text-gray-500 truncate">{modelo.descripcion}</p>
                            )}
                          </div>
                          <span className="text-xs text-gray-400 tabular-nums shrink-0">
                            {plural(modelo._count.equipos, "equipo", "equipos")}
                            {modelo._count.piezas > 0 &&
                              ` · ${plural(modelo._count.piezas, "pieza", "piezas")}`}
                          </span>
                          <Link
                            href={`/configuracion/modelos/${modelo.id}/despiece`}
                            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors shrink-0 ${
                              modelo._count.despieces > 0
                                ? "border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100"
                                : "border-dashed border-gray-300 text-gray-500 hover:border-brand-300 hover:text-brand-700"
                            }`}
                            title={
                              modelo._count.despieces > 0
                                ? "Editar el plano de despiece y sus piezas"
                                : "Este modelo aún no tiene plano de despiece"
                            }
                          >
                            <Workflow size={13} />
                            {modelo._count.despieces > 0 ? "Despiece" : "Agregar despiece"}
                          </Link>
                          <button
                            onClick={() => abrirModelo(tipo.id, modelo)}
                            className="p-1.5 rounded-full hover:bg-amber-50 text-amber-600 transition-colors"
                            aria-label={`Editar modelo ${modelo.nombre}`}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => void eliminar("/api/modelos", modelo.id, modelo.nombre)}
                            disabled={enUso}
                            title={enUso ? "Tiene equipos o piezas: desactívalo en su lugar" : "Eliminar"}
                            className="p-1.5 rounded-full hover:bg-red-50 text-red-600 transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed"
                            aria-label={`Eliminar modelo ${modelo.nombre}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Formulario de tipo */}
      {formTipo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setFormTipo(null)} />
          <form
            onSubmit={guardarTipo}
            className="relative bg-white rounded-2xl shadow-lg w-full max-w-lg mx-4 p-6 z-10"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">
                {formTipo.id ? "Editar tipo de equipo" : "Nuevo tipo de equipo"}
              </h2>
              <button
                type="button"
                onClick={() => setFormTipo(null)}
                className="p-2 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            {errorForm && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {errorForm}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label className={labelClase} htmlFor="tipo-nombre">
                  Nombre
                </label>
                <input
                  id="tipo-nombre"
                  value={formTipo.nombre}
                  onChange={(e) => setFormTipo({ ...formTipo, nombre: e.target.value })}
                  className={inputClase}
                  placeholder="Ej: Bomba centrífuga"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className={labelClase} htmlFor="tipo-descripcion">
                  Descripción
                </label>
                <textarea
                  id="tipo-descripcion"
                  value={formTipo.descripcion}
                  onChange={(e) => setFormTipo({ ...formTipo, descripcion: e.target.value })}
                  className={`${inputClase} min-h-[72px]`}
                  placeholder="Opcional"
                />
              </div>
              <fieldset>
                <legend className={labelClase}>Ícono</legend>
                <div className="grid grid-cols-8 gap-2">
                  {Object.entries(ICONOS_EQUIPO).map(([clave, { icono: Icono, etiqueta }]) => {
                    const elegido = formTipo.icono === clave;
                    return (
                      <button
                        key={clave}
                        type="button"
                        onClick={() => setFormTipo({ ...formTipo, icono: clave })}
                        title={etiqueta}
                        aria-label={etiqueta}
                        aria-pressed={elegido}
                        className={`aspect-square rounded-xl flex items-center justify-center border transition-colors ${
                          elegido
                            ? "bg-graphite-950 text-brand border-graphite-950"
                            : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300 hover:text-gray-700"
                        }`}
                      >
                        <Icono size={18} />
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={formTipo.activo}
                  onChange={(e) => setFormTipo({ ...formTipo, activo: e.target.checked })}
                  className="w-4 h-4 accent-brand-600"
                />
                Activo (aparece al crear equipos y en los filtros)
              </label>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormTipo(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                className="px-5 py-2 rounded-xl bg-brand-600 text-white font-semibold hover:bg-brand-700 transition-colors disabled:opacity-70"
              >
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Formulario de modelo */}
      {formModelo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/40" onClick={() => setFormModelo(null)} />
          <form
            onSubmit={guardarModelo}
            className="relative bg-white rounded-2xl shadow-lg w-full max-w-md mx-4 p-6 z-10"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {formModelo.id ? "Editar modelo" : "Nuevo modelo"}
                </h2>
                <p className="text-sm text-gray-500 mt-1">Tipo: {tipoDelModelo?.nombre}</p>
              </div>
              <button
                type="button"
                onClick={() => setFormModelo(null)}
                className="p-2 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            {errorForm && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {errorForm}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label className={labelClase} htmlFor="modelo-nombre">
                  Nombre
                </label>
                <input
                  id="modelo-nombre"
                  value={formModelo.nombre}
                  onChange={(e) => setFormModelo({ ...formModelo, nombre: e.target.value })}
                  className={inputClase}
                  placeholder="Ej: Modelo A"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className={labelClase} htmlFor="modelo-descripcion">
                  Descripción
                </label>
                <textarea
                  id="modelo-descripcion"
                  value={formModelo.descripcion}
                  onChange={(e) => setFormModelo({ ...formModelo, descripcion: e.target.value })}
                  className={`${inputClase} min-h-[72px]`}
                  placeholder="Opcional"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={formModelo.activo}
                  onChange={(e) => setFormModelo({ ...formModelo, activo: e.target.checked })}
                  className="w-4 h-4 accent-brand-600"
                />
                Activo (aparece al crear equipos)
              </label>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormModelo(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardando}
                className="px-5 py-2 rounded-xl bg-brand-600 text-white font-semibold hover:bg-brand-700 transition-colors disabled:opacity-70"
              >
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
