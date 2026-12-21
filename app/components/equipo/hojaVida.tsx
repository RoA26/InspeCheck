"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  FileSpreadsheet,
  Calendar,
  User,
  Wrench,
  ClipboardList,
  FileText,
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  Settings2,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import {
  ESTADOS_ITEM,
  type EstadoItem,
  type Plantilla,
  type RegistroHojaVida,
} from "@/lib/hoja-vida";

/**
 * Hoja de vida de un equipo. La estructura viene de la plantilla de su tipo:
 * - Ficha: llenar un registro nuevo (o corregir uno del historial).
 * - Historial: registros anteriores, con su detalle y exportación a Excel.
 * - Bitácora: inspecciones, mantenimientos y registros en una línea de tiempo.
 */

type EquipoHojaVida = {
  id: number;
  codigo: string;
  modelo: string;
  ubicacion: string;
  tipoEquipo: { id: number; nombre: string };
};

type Respuesta = {
  equipo: EquipoHojaVida;
  plantilla: Plantilla | null;
  registros: RegistroHojaVida[];
};

type EventoBitacora = {
  id: string;
  tipo: "inspeccion" | "mantenimiento" | "hojaVida";
  fecha: string;
  usuario: string;
  observacion: string;
  detalles: string[];
};

type Formulario = {
  id?: number;
  fecha: string; // YYYY-MM-DD
  hrsOperacion: string;
  inspector: string;
  turno: string;
  planta: string;
  observaciones: string;
  tecnico: string;
  firma: string;
  hora: string; // datetime-local
  items: Record<number, { estado: EstadoItem | ""; observacion: string }>;
  campos: Record<number, string>;
  fallas: number[];
};

interface Props {
  equipoId: number;
  onClose: () => void;
  onSaved?: () => void;
}

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ISO → valor de <input type="datetime-local"> en hora local
const aHoraLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

// Las fechas de registro son días de calendario (medianoche UTC)
const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};

const formularioVacio = (anterior?: RegistroHojaVida): Formulario => ({
  fecha: hoy(),
  hrsOperacion: "",
  inspector: "",
  turno: "",
  planta: anterior?.planta ?? "",
  observaciones: "",
  tecnico: "",
  firma: "",
  hora: "",
  items: {},
  campos: {},
  fallas: [],
});

const formularioDesde = (r: RegistroHojaVida): Formulario => ({
  id: r.id,
  fecha: r.fecha.slice(0, 10),
  hrsOperacion: r.hrsOperacion?.toString() ?? "",
  inspector: r.inspector ?? "",
  turno: r.turno ?? "",
  planta: r.planta ?? "",
  observaciones: r.observaciones ?? "",
  tecnico: r.tecnico ?? "",
  firma: r.firma ?? "",
  hora: aHoraLocal(r.hora),
  items: Object.fromEntries(
    r.items.map((i) => [i.itemId, { estado: i.estado ?? "", observacion: i.observacion ?? "" }])
  ),
  campos: Object.fromEntries(r.campos.map((c) => [c.campoId, c.valor])),
  fallas: [...r.fallas],
});

const estiloEstado: Record<EstadoItem, string> = {
  OK: "bg-brand-50 text-brand-700 border-brand-200",
  FALLA: "bg-red-50 text-red-700 border-red-200",
  NA: "bg-slate-100 text-slate-500 border-slate-200",
};

const inputBase =
  "mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all";

const etiqueta = "text-xs font-semibold text-slate-500 uppercase tracking-wider";

export default function HojaVida({ equipoId, onClose, onSaved }: Props) {
  const role = useAuthStore((state) => state.role);
  const esAdmin = role === "admin";

  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [saving, setSaving] = useState(false);

  const [activeTab, setActiveTab] = useState<"ficha" | "historial" | "bitacora">("ficha");
  const [form, setForm] = useState<Formulario | null>(null);
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const [confirmarBorrado, setConfirmarBorrado] = useState<number | null>(null);
  const [timeline, setTimeline] = useState<EventoBitacora[] | null>(null);

  // Cargar equipo, plantilla y registros
  useEffect(() => {
    let vigente = true;
    fetch(`/api/equipos/hojaVida?equipoId=${equipoId}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error((await res.json().catch(() => null))?.message ?? "Error al cargar la hoja de vida");
        }
        return res.json() as Promise<Respuesta>;
      })
      .then((json) => {
        if (!vigente) return;
        setDatos(json);
        setForm((actual) => actual ?? formularioVacio(json.registros[0]));
      })
      .catch((e) => vigente && setError(e instanceof Error ? e.message : "Error inesperado"));
    return () => {
      vigente = false;
    };
  }, [equipoId, version]);

  // La bitácora se carga al abrir su pestaña y tras cada guardado
  useEffect(() => {
    if (activeTab !== "bitacora") return;
    let vigente = true;
    fetch(`/api/equipos/${equipoId}/timeline`)
      .then((res) => (res.ok ? res.json() : []))
      .then((json: EventoBitacora[]) => vigente && setTimeline(json))
      .catch(() => vigente && setTimeline([]));
    return () => {
      vigente = false;
    };
  }, [activeTab, equipoId, version]);

  const plantilla = datos?.plantilla ?? null;
  const registros = useMemo(() => datos?.registros ?? [], [datos]);
  const detalle = registros.find((r) => r.id === detalleId) ?? null;

  // Al corregir un registro se muestran también los elementos desactivados que tienen datos
  const visibles = useMemo(() => {
    if (!plantilla || !form) return null;
    const editando = form.id !== undefined;
    return {
      secciones: plantilla.secciones
        .map((s) => ({
          ...s,
          items: s.items.filter((i) => i.activo || (editando && form.items[i.id!])),
        }))
        .filter((s) => s.items.length > 0),
      campos: plantilla.campos.filter((c) => c.activo || (editando && form.campos[c.id!])),
      fallas: plantilla.fallas.filter((f) => f.activo || (editando && form.fallas.includes(f.id!))),
    };
  }, [plantilla, form]);

  const cambiar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) =>
    setForm((prev) => (prev ? { ...prev, [campo]: valor } : prev));

  const cambiarItem = (itemId: number, cambio: Partial<{ estado: EstadoItem | ""; observacion: string }>) =>
    setForm((prev) => {
      if (!prev) return prev;
      const actual = prev.items[itemId] ?? { estado: "", observacion: "" };
      return { ...prev, items: { ...prev.items, [itemId]: { ...actual, ...cambio } } };
    });

  const alternarFalla = (fallaId: number) =>
    setForm((prev) =>
      prev
        ? {
            ...prev,
            fallas: prev.fallas.includes(fallaId)
              ? prev.fallas.filter((f) => f !== fallaId)
              : [...prev.fallas, fallaId],
          }
        : prev
    );

  const marcarPendientes = (itemIds: number[], estado: EstadoItem) =>
    setForm((prev) => {
      if (!prev) return prev;
      const items = { ...prev.items };
      for (const id of itemIds) {
        if (!items[id]?.estado) items[id] = { estado, observacion: items[id]?.observacion ?? "" };
      }
      return { ...prev, items };
    });

  const nuevoRegistro = () => {
    setForm(formularioVacio(registros[0]));
    setAviso("");
    setError("");
    setActiveTab("ficha");
  };

  const editarRegistro = (r: RegistroHojaVida) => {
    setForm(formularioDesde(r));
    setAviso("");
    setError("");
    setActiveTab("ficha");
  };

  const guardar = async () => {
    if (!form) return;
    setSaving(true);
    setError("");
    setAviso("");
    try {
      const body = {
        id: form.id,
        equipoId,
        fecha: form.fecha,
        hrsOperacion: form.hrsOperacion === "" ? null : Number(form.hrsOperacion),
        inspector: form.inspector,
        turno: form.turno,
        planta: form.planta,
        observaciones: form.observaciones,
        tecnico: form.tecnico,
        firma: form.firma,
        hora: form.hora ? new Date(form.hora).toISOString() : null,
        items: Object.entries(form.items).map(([itemId, v]) => ({
          itemId: Number(itemId),
          estado: v.estado || null,
          observacion: v.observacion,
        })),
        campos: Object.entries(form.campos).map(([campoId, valor]) => ({ campoId: Number(campoId), valor })),
        fallas: form.fallas,
      };
      const res = await fetch("/api/equipos/hojaVida", {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message ?? "Error al guardar la hoja de vida");
      const guardado = json as RegistroHojaVida;
      setAviso(form.id ? "Registro actualizado." : "Registro guardado en el historial.");
      setForm(formularioVacio(guardado));
      setDetalleId(guardado.id ?? null);
      setActiveTab("historial");
      setVersion((v) => v + 1);
      onSaved?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setSaving(false);
    }
  };

  const eliminar = async (id: number) => {
    setError("");
    const res = await fetch(`/api/equipos/hojaVida?id=${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError((await res.json().catch(() => null))?.message ?? "No se pudo eliminar el registro");
      return;
    }
    setConfirmarBorrado(null);
    setDetalleId(null);
    if (form?.id === id) setForm(formularioVacio());
    setAviso("Registro eliminado.");
    setVersion((v) => v + 1);
    onSaved?.();
  };

  if (!datos) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-graphite-950/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl p-6 z-10 shadow-lg max-w-md">
          {error ? (
            <>
              <p className="text-sm font-semibold text-red-600">{error}</p>
              <button className="mt-4 px-4 py-2 bg-slate-100 rounded-xl font-bold text-sm" onClick={onClose}>
                Cerrar
              </button>
            </>
          ) : (
            <span className="font-bold text-slate-700">Cargando hoja de vida…</span>
          )}
        </div>
      </div>
    );
  }

  const { equipo } = datos;
  const pestaña = (id: typeof activeTab, texto: string, contador?: number) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`px-4 py-3 text-sm font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
        activeTab === id
          ? "border-brand-600 text-brand-700"
          : "border-transparent text-slate-500 hover:text-slate-700"
      }`}
    >
      {texto}
      {contador !== undefined && (
        <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">{contador}</span>
      )}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="absolute inset-0 bg-graphite-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col z-10 border border-slate-100">
        {/* Encabezado */}
        <div className="bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900">Hoja de vida del equipo</h2>
            <p className="text-xs text-slate-500 font-semibold uppercase mt-0.5 tracking-wider truncate">
              {equipo.codigo} · {equipo.tipoEquipo.nombre} · {equipo.modelo} · {equipo.ubicacion}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {plantilla && registros.length > 0 && (
              <a
                href={`/api/equipos/hojaVida/excel?equipoId=${equipoId}${detalle ? `&registroId=${detalle.id}` : ""}`}
                className="px-4 py-2 rounded-xl bg-brand-50 text-brand-700 hover:bg-brand-100 transition font-bold text-sm flex items-center gap-2 border border-brand-200"
                title={detalle ? "Exporta el registro abierto y el historial" : "Exporta el registro más reciente y el historial"}
              >
                <FileSpreadsheet size={18} />
                Exportar Excel
              </a>
            )}
            <button
              onClick={onClose}
              aria-label="Cerrar"
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-all"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Pestañas */}
        <div className="flex border-b border-slate-100 bg-slate-50/50 px-6">
          {pestaña("ficha", form?.id ? "Corregir registro" : "Nuevo registro")}
          {pestaña("historial", "Historial", registros.length)}
          {pestaña("bitacora", "Bitácora")}
        </div>

        <div className="p-6 space-y-6 flex-1 overflow-y-auto">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
          )}
          {aviso && (
            <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
              {aviso}
            </div>
          )}

          {!plantilla && activeTab !== "bitacora" ? (
            <div className="text-center py-12 px-6 bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-3">
              <p className="text-sm font-semibold text-slate-600">
                El tipo «{equipo.tipoEquipo.nombre}» todavía no tiene una hoja de vida configurada.
              </p>
              {esAdmin ? (
                <Link
                  href={`/configuracion/tipos-equipo/${equipo.tipoEquipo.id}/hoja-vida`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-white text-sm font-bold hover:bg-brand-700"
                >
                  <Settings2 size={16} /> Configurar hoja de vida
                </Link>
              ) : (
                <p className="text-xs text-slate-500">Pide a un administrador que la configure.</p>
              )}
            </div>
          ) : activeTab === "ficha" && form && visibles ? (
            <>
              {form.id && (
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  <span className="font-semibold">Estás corrigiendo el registro del {fechaCorta(form.fecha)}.</span>
                  <button onClick={nuevoRegistro} className="font-bold underline cursor-pointer">
                    Empezar uno nuevo
                  </button>
                </div>
              )}

              {/* Datos del registro y mediciones */}
              <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100 space-y-4">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Datos del registro</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <label className="block">
                    <span className={etiqueta}>Fecha</span>
                    <input type="date" required className={inputBase} value={form.fecha} onChange={(e) => cambiar("fecha", e.target.value)} />
                  </label>
                  <label className="block">
                    <span className={etiqueta}>Planta</span>
                    <input type="text" className={inputBase} value={form.planta} onChange={(e) => cambiar("planta", e.target.value)} />
                  </label>
                  <label className="block">
                    <span className={etiqueta}>Inspector</span>
                    <input type="text" className={inputBase} value={form.inspector} onChange={(e) => cambiar("inspector", e.target.value)} />
                  </label>
                  <label className="block">
                    <span className={etiqueta}>Turno</span>
                    <input type="text" className={inputBase} value={form.turno} onChange={(e) => cambiar("turno", e.target.value)} />
                  </label>
                  <label className="block">
                    <span className={etiqueta}>Hrs operación</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      className={inputBase}
                      value={form.hrsOperacion}
                      onChange={(e) => cambiar("hrsOperacion", e.target.value)}
                    />
                  </label>
                  {visibles.campos.map((c) => (
                    <label className="block" key={c.id}>
                      <span className={etiqueta}>
                        {c.nombre}
                        {c.unidad ? ` (${c.unidad})` : ""}
                      </span>
                      <input
                        type={c.tipo === "numero" ? "number" : "text"}
                        step="any"
                        className={inputBase}
                        value={form.campos[c.id!] ?? ""}
                        onChange={(e) => cambiar("campos", { ...form.campos, [c.id!]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Secciones de verificación */}
              {visibles.secciones.map((s) => (
                <div key={s.id} className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                    <h3 className="text-base font-extrabold text-slate-800">
                      {s.codigo ? `${s.codigo}. ` : ""}
                      {s.nombre}
                    </h3>
                    <button
                      type="button"
                      onClick={() => marcarPendientes(s.items.map((i) => i.id!), "OK")}
                      className="text-[11px] font-bold uppercase px-2 py-1 rounded-md border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100 cursor-pointer"
                      title="Marca OK los ítems de la sección que aún no tienen estado"
                    >
                      Pendientes en OK
                    </button>
                  </div>
                  <div className="hidden lg:grid lg:grid-cols-12 gap-3 pb-1 text-xs font-bold text-slate-400 uppercase tracking-wider px-2">
                    <div className="lg:col-span-1 text-center">#</div>
                    <div className="lg:col-span-3">Tarea de verificación</div>
                    <div className="lg:col-span-3">Criterio de aceptación</div>
                    <div className="lg:col-span-1 text-center">Método</div>
                    <div className="lg:col-span-2 text-center">Estado</div>
                    <div className="lg:col-span-2">Observaciones</div>
                  </div>
                  {s.items.map((i) => {
                    const v = form.items[i.id!] ?? { estado: "", observacion: "" };
                    return (
                      <div
                        key={i.id}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center py-2.5 border-t border-slate-100 px-2"
                      >
                        <div className="lg:col-span-1 text-sm font-bold text-brand-700 bg-brand-50 px-2 py-1 rounded text-center w-fit lg:mx-auto">
                          {i.codigo || "—"}
                        </div>
                        <div className="lg:col-span-3 text-sm font-semibold text-slate-800">
                          {i.nombre}
                          {!i.activo && <span className="ml-2 text-[10px] uppercase text-slate-400">(desactivado)</span>}
                        </div>
                        <div className="lg:col-span-3 text-xs text-slate-500 italic">{i.criterio}</div>
                        <div className="lg:col-span-1 text-[11px] font-bold text-slate-500 uppercase text-center">{i.metodo}</div>
                        <div className="lg:col-span-2 flex justify-center gap-1" role="radiogroup" aria-label={`Estado de ${i.nombre}`}>
                          {ESTADOS_ITEM.map((estado) => (
                            <button
                              key={estado}
                              type="button"
                              role="radio"
                              aria-checked={v.estado === estado}
                              onClick={() => cambiarItem(i.id!, { estado: v.estado === estado ? "" : estado })}
                              className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer transition ${
                                v.estado === estado
                                  ? estiloEstado[estado]
                                  : "bg-white text-slate-400 border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              {estado}
                            </button>
                          ))}
                        </div>
                        <div className="lg:col-span-2">
                          <input
                            type="text"
                            placeholder="Observación"
                            aria-label={`Observación de ${i.nombre}`}
                            value={v.observacion}
                            onChange={(e) => cambiarItem(i.id!, { observacion: e.target.value })}
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-slate-700"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}

              {/* Fallas */}
              {visibles.fallas.length > 0 && (
                <div className="bg-slate-50/50 p-5 rounded-xl border border-slate-100 space-y-3">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Fallas detectadas</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    {visibles.fallas.map((f) => (
                      <label
                        key={f.id}
                        className={`flex items-center gap-2.5 p-3 border rounded-xl cursor-pointer transition-all ${
                          form.fallas.includes(f.id!)
                            ? "bg-red-50 border-red-200"
                            : "bg-white border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={form.fallas.includes(f.id!)}
                          onChange={() => alternarFalla(f.id!)}
                          className="rounded border-slate-300 accent-brand-600 h-4 w-4"
                        />
                        <span className="text-sm font-semibold text-slate-700">{f.nombre}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Cierre */}
              <div className="space-y-4">
                <label className="block">
                  <span className={etiqueta}>Observaciones / acción tomada</span>
                  <textarea
                    rows={3}
                    className={inputBase}
                    value={form.observaciones}
                    onChange={(e) => cambiar("observaciones", e.target.value)}
                  />
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <label className="block">
                    <span className={etiqueta}>Técnico</span>
                    <input type="text" className={inputBase} value={form.tecnico} onChange={(e) => cambiar("tecnico", e.target.value)} />
                  </label>
                  <label className="block">
                    <span className={etiqueta}>Firma</span>
                    <input type="text" className={inputBase} value={form.firma} onChange={(e) => cambiar("firma", e.target.value)} />
                  </label>
                  <label className="block">
                    <span className={etiqueta}>Hora del registro</span>
                    <input type="datetime-local" className={inputBase} value={form.hora} onChange={(e) => cambiar("hora", e.target.value)} />
                  </label>
                </div>
              </div>
            </>
          ) : activeTab === "historial" && plantilla ? (
            detalle ? (
              <DetalleRegistro
                registro={detalle}
                plantilla={plantilla}
                esAdmin={esAdmin}
                confirmarBorrado={confirmarBorrado === detalle.id}
                onVolver={() => {
                  setDetalleId(null);
                  setConfirmarBorrado(null);
                }}
                onEditar={() => editarRegistro(detalle)}
                onPedirBorrado={() => setConfirmarBorrado(detalle.id!)}
                onCancelarBorrado={() => setConfirmarBorrado(null)}
                onBorrar={() => void eliminar(detalle.id!)}
              />
            ) : registros.length === 0 ? (
              <div className="text-center py-12 text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-3">
                <p className="text-sm">Este equipo aún no tiene registros de hoja de vida.</p>
                <button onClick={nuevoRegistro} className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 cursor-pointer">
                  <Plus size={16} /> Llenar el primero
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {registros.map((r) => {
                  const fallaItems = r.items.filter((i) => i.estado === "FALLA").length;
                  const okItems = r.items.filter((i) => i.estado === "OK").length;
                  const nombresFallas = r.fallas
                    .map((id) => plantilla.fallas.find((f) => f.id === id)?.nombre)
                    .filter(Boolean);
                  return (
                    <button
                      key={r.id}
                      onClick={() => setDetalleId(r.id!)}
                      className="w-full text-left bg-white p-4 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/30 transition cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 flex items-center gap-2">
                          <Calendar size={14} className="text-slate-400" />
                          {fechaCorta(r.fecha)}
                          {r.turno && <span className="text-xs font-semibold text-slate-500">· Turno {r.turno}</span>}
                        </span>
                        <span className="flex gap-1.5 text-xs font-bold">
                          <span className={`px-2 py-0.5 rounded border ${estiloEstado.OK}`}>{okItems} OK</span>
                          <span className={`px-2 py-0.5 rounded border ${fallaItems ? estiloEstado.FALLA : estiloEstado.NA}`}>
                            {fallaItems} en falla
                          </span>
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 flex items-center gap-1">
                        <User size={11} /> {r.inspector || "Sin inspector"}
                        {r.hrsOperacion !== null && <span>· {r.hrsOperacion} h de operación</span>}
                      </div>
                      {nombresFallas.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {nombresFallas.map((n) => (
                            <span key={n} className="text-[11px] font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-100">
                              {n}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )
          ) : activeTab === "bitacora" ? (
            <Bitacora eventos={timeline} />
          ) : null}
        </div>

        {/* Pie */}
        <div className="bg-white px-6 py-4 border-t border-slate-100 flex justify-between gap-3">
          <div>
            {activeTab === "historial" && plantilla && (
              <button
                onClick={nuevoRegistro}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition font-semibold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Plus size={16} /> Nuevo registro
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition font-semibold text-sm cursor-pointer"
              disabled={saving}
            >
              Cerrar
            </button>
            {activeTab === "ficha" && plantilla && (
              <button
                type="button"
                onClick={() => void guardar()}
                className="px-6 py-2.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 transition font-bold text-sm flex items-center justify-center min-w-[140px] cursor-pointer disabled:opacity-60"
                disabled={saving || !form?.fecha}
              >
                {saving ? "Guardando…" : form?.id ? "Guardar cambios" : "Guardar registro"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DetalleRegistro({
  registro,
  plantilla,
  esAdmin,
  confirmarBorrado,
  onVolver,
  onEditar,
  onPedirBorrado,
  onCancelarBorrado,
  onBorrar,
}: {
  registro: RegistroHojaVida;
  plantilla: Plantilla;
  esAdmin: boolean;
  confirmarBorrado: boolean;
  onVolver: () => void;
  onEditar: () => void;
  onPedirBorrado: () => void;
  onCancelarBorrado: () => void;
  onBorrar: () => void;
}) {
  const respuesta = (id?: number) => registro.items.find((i) => i.itemId === id);
  const valor = (id?: number) => registro.campos.find((c) => c.campoId === id)?.valor;
  const datos: [string, string][] = [
    ["Fecha", fechaCorta(registro.fecha)],
    ["Planta", registro.planta ?? ""],
    ["Inspector", registro.inspector ?? ""],
    ["Turno", registro.turno ?? ""],
    ["Hrs operación", registro.hrsOperacion?.toString() ?? ""],
    ...plantilla.campos
      .filter((c) => c.activo || valor(c.id))
      .map((c): [string, string] => [`${c.nombre}${c.unidad ? ` (${c.unidad})` : ""}`, valor(c.id) ?? ""]),
  ];
  const fallas = plantilla.fallas.filter((f) => registro.fallas.includes(f.id!));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={onVolver} className="flex items-center gap-1 text-sm font-bold text-slate-600 hover:text-slate-800 cursor-pointer">
          <ChevronLeft size={16} /> Volver al historial
        </button>
        <div className="flex gap-2">
          <button
            onClick={onEditar}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil size={14} /> Corregir
          </button>
          {esAdmin &&
            (confirmarBorrado ? (
              <span className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-red-700">¿Eliminar este registro?</span>
                <button onClick={onBorrar} className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer">
                  Eliminar
                </button>
                <button onClick={onCancelarBorrado} className="px-3 py-1.5 rounded-lg bg-slate-100 font-bold cursor-pointer">
                  No
                </button>
              </span>
            ) : (
              <button
                onClick={onPedirBorrado}
                className="px-3 py-1.5 rounded-lg border border-red-200 text-sm font-bold text-red-700 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={14} /> Eliminar
              </button>
            ))}
        </div>
      </div>

      <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
        {datos.map(([e, v]) => (
          <div key={e}>
            <dt className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{e}</dt>
            <dd className="text-sm font-semibold text-slate-800">{v || "—"}</dd>
          </div>
        ))}
      </dl>

      {plantilla.secciones.map((s) => {
        const items = s.items.filter((i) => i.activo || respuesta(i.id));
        if (items.length === 0) return null;
        return (
          <div key={s.id} className="rounded-xl border border-slate-200 overflow-hidden">
            <h4 className="px-4 py-2 bg-slate-50 text-sm font-extrabold text-slate-800">
              {s.codigo ? `${s.codigo}. ` : ""}
              {s.nombre}
            </h4>
            <ul>
              {items.map((i) => {
                const r = respuesta(i.id);
                return (
                  <li key={i.id} className="flex items-start gap-3 px-4 py-2 border-t border-slate-100 text-sm">
                    <span className="font-bold text-brand-700 w-8 shrink-0">{i.codigo}</span>
                    <span className="flex-1 text-slate-700">
                      {i.nombre}
                      {r?.observacion && <span className="block text-xs text-slate-500 italic">{r.observacion}</span>}
                    </span>
                    {r?.estado ? (
                      <span className={`text-xs font-bold px-2 py-0.5 rounded border ${estiloEstado[r.estado]}`}>{r.estado}</span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      {fallas.length > 0 && (
        <div>
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Fallas detectadas</h4>
          <div className="flex flex-wrap gap-1.5">
            {fallas.map((f) => (
              <span key={f.id} className="text-xs font-semibold px-2 py-1 rounded bg-red-50 text-red-700 border border-red-100">
                {f.nombre}
              </span>
            ))}
          </div>
        </div>
      )}

      {(registro.observaciones || registro.tecnico || registro.firma) && (
        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-sm space-y-1">
          {registro.observaciones && <p className="text-slate-700 whitespace-pre-line">{registro.observaciones}</p>}
          <p className="text-xs text-slate-500">
            {registro.tecnico && <>Técnico: <strong>{registro.tecnico}</strong> </>}
            {registro.firma && <>· Firma: <strong>{registro.firma}</strong></>}
          </p>
        </div>
      )}
    </div>
  );
}

const ESTILO_EVENTO = {
  mantenimiento: { icono: Wrench, punto: "bg-graphite-800", etiqueta: "Mantenimiento", chip: "bg-slate-100 text-slate-700 border-slate-200" },
  inspeccion: { icono: ClipboardList, punto: "bg-brand-600", etiqueta: "Inspección de campo", chip: "bg-brand-50 text-brand-700 border-brand-100" },
  hojaVida: { icono: FileText, punto: "bg-brand-800", etiqueta: "Hoja de vida", chip: "bg-brand-100 text-brand-800 border-brand-200" },
} as const;

function Bitacora({ eventos }: { eventos: EventoBitacora[] | null }) {
  if (eventos === null) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-500 bg-slate-50 rounded-xl border border-slate-100">
        <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mb-2" />
        <span className="text-sm font-bold">Cargando bitácora…</span>
      </div>
    );
  }
  if (eventos.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
        No hay inspecciones, mantenimientos ni registros de hoja de vida para este equipo.
      </div>
    );
  }
  return (
    <div className="relative border-l border-slate-200 ml-3.5 pl-6 space-y-5">
      {eventos.map((evt) => {
        const estilo = ESTILO_EVENTO[evt.tipo] ?? ESTILO_EVENTO.inspeccion;
        const Icono = estilo.icono;
        return (
          <div key={evt.id} className="relative">
            <div className={`absolute -left-[35px] top-1 p-1.5 rounded-full text-white ${estilo.punto}`}>
              <Icono size={14} />
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className={`text-xs font-extrabold uppercase px-2 py-0.5 rounded border ${estilo.chip}`}>{estilo.etiqueta}</span>
                <span className="text-xs text-slate-500 flex items-center gap-1 font-semibold">
                  <Calendar size={12} />
                  {evt.tipo === "hojaVida"
                    ? fechaCorta(evt.fecha)
                    : `${new Date(evt.fecha).toLocaleDateString()} ${new Date(evt.fecha).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`}
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs text-slate-500 font-semibold">
                <User size={11} /> <span>{evt.usuario}</span>
              </div>
              <p className="text-sm text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">{evt.observacion}</p>
              {evt.detalles.length > 0 && (
                <ul className="pt-1 space-y-1 pl-4 list-disc text-xs text-slate-600">
                  {evt.detalles.map((det, idx) => (
                    <li key={idx} className="font-semibold">
                      {det}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
