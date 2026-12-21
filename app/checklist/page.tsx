"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Info,
  TriangleAlert,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

import Dialogo, { CuerpoDialogo, PieDialogo } from "@/app/components/Dialogo";
type ChecklistItem = {
  id: number;
  nombre: string;
  descripcion: string | null;
  tipo: string; // "boolean" | "text"
  orden: number;
  activo: boolean;
  critico: boolean;
  obligatorio: boolean;
  columnMapping?: { column: string } | null;
};

type Ubicacion = {
  id: number;
  nombre: string;
};

type UbicacionChecklistAssociation = {
  ubicacionId: number;
  itemId: number;
  orden: number;
  item: ChecklistItem;
};

type ItemForm = {
  id: number | null;
  nombre: string;
  descripcion: string;
  tipo: string;
  orden: string;
  activo: boolean;
  critico: boolean;
  obligatorio: boolean;
  excelColumn: string; // Excel Column (e.g. C)
};

const FORM_INICIAL: ItemForm = {
  id: null,
  nombre: "",
  descripcion: "",
  tipo: "boolean",
  orden: "0",
  activo: true,
  critico: false,
  obligatorio: true,
  excelColumn: "",
};

// Nombre de cada tipo de respuesta (el mismo que muestra la tabla)
const ETIQUETA_TIPO: Record<string, string> = {
  boolean: "Sí / No / Malo",
  si_no_malo: "Sí / No / Malo",
  ok_no: "OK / NO",
  chulo_x: "✓ / ✗",
  si_no: "Sí / No",
  text: "Texto Libre",
};

export default function ChecklistPage() {
  const role = useAuthStore((state) => state.role);
  const esAdmin = role === "admin";

  const [activoTab, setActivoTab] = useState<"items" | "ubicaciones">("items");

  // Estados para Tab 1 (Ítems)
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargandoItems, setCargandoItems] = useState(true);
  const [mostrarFormItem, setMostrarFormItem] = useState(false);
  const [editandoItem, setEditandoItem] = useState(false);
  const [formularioItem, setFormularioItem] = useState<ItemForm>(FORM_INICIAL);
  const [guardandoItem, setGuardandoItem] = useState(false);
  const [mensajeItem, setMensajeItem] = useState("");

  // Estados para Tab 2 (Asignación)
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [ubicacionSeleccionada, setUbicacionSeleccionada] = useState<string>("");
  const [asociaciones, setAsociaciones] = useState<UbicacionChecklistAssociation[]>([]);
  const [cargandoAsociaciones, setCargandoAsociaciones] = useState(false);
  const [guardandoAsociaciones, setGuardandoAsociaciones] = useState(false);
  const [mensajeAsociaciones, setMensajeAsociaciones] = useState("");

  // Carga inicial de datos
  const cargarItems = async () => {
    setCargandoItems(true);
    try {
      const res = await fetch("/api/checklist-items");
      const data = await res.json();
      setItems(data || []);
    } catch {
      setMensajeItem("Error al cargar los ítems del checklist.");
    } finally {
      setCargandoItems(false);
    }
  };

  const cargarUbicaciones = async () => {
    try {
      const res = await fetch("/api/ubicaciones");
      const data = await res.json();
      setUbicaciones(data || []);
      if (data && data.length > 0) {
        setUbicacionSeleccionada(String(data[0].id));
      }
    } catch {
      setMensajeAsociaciones("Error al cargar las ubicaciones.");
    }
  };

  // Las cargas cambian estado: se lanzan fuera del cuerpo del efecto
  useEffect(() => {
    void Promise.resolve().then(() => Promise.all([cargarItems(), cargarUbicaciones()]));
  }, []);

  // Carga asociaciones de la ubicación seleccionada
  const cargarAsociaciones = async (ubId: string) => {
    if (!ubId) return;
    setCargandoAsociaciones(true);
    setMensajeAsociaciones("");
    try {
      const res = await fetch(`/api/ubicacion-checklist?ubicacionId=${ubId}`);
      const data = await res.json();
      setAsociaciones(data || []);
    } catch {
      setMensajeAsociaciones("Error al cargar la configuración de checklist para esta ubicación.");
    } finally {
      setCargandoAsociaciones(false);
    }
  };

  useEffect(() => {
    if (ubicacionSeleccionada) {
      void Promise.resolve().then(() => cargarAsociaciones(ubicacionSeleccionada));
    }
  }, [ubicacionSeleccionada]);

  // Filtrado de items para la búsqueda
  const itemsFiltrados = items.filter(
    (it) =>
      it.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      (it.descripcion ?? "").toLowerCase().includes(busqueda.toLowerCase())
  );

  // Tab 1 CRUD Handlers
  const abrirNuevoItem = () => {
    setFormularioItem(FORM_INICIAL);
    setEditandoItem(false);
    setMostrarFormItem(true);
  };

  const abrirEditarItem = (it: ChecklistItem) => {
    setFormularioItem({
      id: it.id,
      nombre: it.nombre,
      descripcion: it.descripcion ?? "",
      tipo: it.tipo,
      orden: String(it.orden),
      activo: it.activo,
      critico: it.critico,
      obligatorio: it.obligatorio,
      excelColumn: it.columnMapping?.column ?? "",
    });
    setEditandoItem(true);
    setMostrarFormItem(true);
  };

  const guardarItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardandoItem(true);
    setMensajeItem("");

    try {
      const res = await fetch("/api/checklist-items", {
        method: editandoItem ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formularioItem,
          orden: Number(formularioItem.orden),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al guardar el ítem");
      }

      await cargarItems();
      if (ubicacionSeleccionada) {
        await cargarAsociaciones(ubicacionSeleccionada);
      }
      setMostrarFormItem(false);
    } catch (err) {
      setMensajeItem(err instanceof Error ? err.message : "Error al procesar la solicitud");
    } finally {
      setGuardandoItem(false);
    }
  };

  const eliminarItem = async (id: number, nombre: string) => {
    if (!confirm(`¿Estás seguro de eliminar el ítem "${nombre}"?`)) return;

    try {
      const res = await fetch("/api/checklist-items", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al eliminar el ítem");
      }

      await cargarItems();
      if (ubicacionSeleccionada) {
        await cargarAsociaciones(ubicacionSeleccionada);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Error al eliminar");
    }
  };

  // Tab 2 Configuración Handlers
  const agregarItemAUbicacion = (itemId: number) => {
    const itemData = items.find((it) => it.id === itemId);
    if (!itemData) return;

    if (asociaciones.some((a) => a.itemId === itemId)) {
      alert("Este ítem ya está agregado en este checklist");
      return;
    }

    const nuevaAsociacion: UbicacionChecklistAssociation = {
      ubicacionId: Number(ubicacionSeleccionada),
      itemId,
      orden: asociaciones.length + 1,
      item: itemData,
    };

    setAsociaciones((prev) => [...prev, nuevaAsociacion]);
  };

  const removerItemDeUbicacion = (itemId: number) => {
    setAsociaciones((prev) => {
      const filtrados = prev.filter((a) => a.itemId !== itemId);
      return filtrados.map((a, index) => ({ ...a, orden: index + 1 }));
    });
  };

  const subirItem = (index: number) => {
    if (index === 0) return;
    setAsociaciones((prev) => {
      const copia = [...prev];
      const temp = copia[index];
      copia[index] = copia[index - 1];
      copia[index - 1] = temp;
      return copia.map((a, idx) => ({ ...a, orden: idx + 1 }));
    });
  };

  const bajarItem = (index: number) => {
    if (index === asociaciones.length - 1) return;
    setAsociaciones((prev) => {
      const copia = [...prev];
      const temp = copia[index];
      copia[index] = copia[index + 1];
      copia[index + 1] = temp;
      return copia.map((a, idx) => ({ ...a, orden: idx + 1 }));
    });
  };

  const guardarChecklistUbicacion = async () => {
    setGuardandoAsociaciones(true);
    setMensajeAsociaciones("");

    try {
      const res = await fetch("/api/ubicacion-checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ubicacionId: Number(ubicacionSeleccionada),
          items: asociaciones.map((a, index) => ({
            itemId: a.itemId,
            orden: index + 1,
          })),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al guardar la asignación");
      }

      setMensajeAsociaciones("Checklist guardado correctamente.");
      setTimeout(() => setMensajeAsociaciones(""), 3000);
    } catch (err) {
      setMensajeAsociaciones(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setGuardandoAsociaciones(false);
    }
  };

  // Ítems activos cuyas respuestas no tienen dónde ir en el formato Excel
  const sinColumna = items.filter((it) => it.activo && !it.columnMapping?.column);

  const itemsDisponibles = items.filter(
    (it) => it.activo && !asociaciones.some((a) => a.itemId === it.id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Checklist
        </h1>
        <div className="flex items-center text-sm text-gray-500">
          <span>Configuración</span>
          <span className="mx-2 text-gray-300">/</span>
          <span className="text-blue-600 font-medium">Checklist</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActivoTab("items")}
          className={`px-5 py-3 font-semibold text-sm transition-colors border-b-2 -mb-px ${
            activoTab === "items"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Ítems del Checklist
        </button>
        <button
          onClick={() => setActivoTab("ubicaciones")}
          className={`px-5 py-3 font-semibold text-sm transition-colors border-b-2 -mb-px ${
            activoTab === "ubicaciones"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          Checklist por Ubicación
        </button>
      </div>

      {/* CONTENIDO TAB 1: ÍTEMS DEL CHECKLIST */}
      {activoTab === "items" && (
        <div className="space-y-4">
          {mensajeItem && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {mensajeItem}
            </div>
          )}

          {!cargandoItems && sinColumna.length > 0 && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <TriangleAlert size={18} className="mt-0.5 shrink-0" />
              <p>
                <strong>
                  {sinColumna.length === 1
                    ? "1 ítem activo sin columna de Excel"
                    : `${sinColumna.length} ítems activos sin columna de Excel`}
                  :
                </strong>{" "}
                {sinColumna.map((it) => it.nombre).join(", ")}. Sus respuestas no aparecen en el formato del checklist; el
                Excel y el PDF de la jornada las muestran aparte, en la hoja «Sin columna».
                {esAdmin && " Asigna la columna al editar cada ítem."}
              </p>
            </div>
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-4 md:p-6 flex flex-col md:flex-row gap-4 justify-between items-center bg-white border-b border-gray-50">
              <div className="relative w-full md:w-96">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="text"
                  placeholder="Buscar ítem por nombre o descripción..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                />
              </div>

              {esAdmin && (
                <button
                  onClick={abrirNuevoItem}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20 font-semibold text-sm w-full md:w-auto justify-center"
                >
                  <Plus size={18} />
                  <span>Nuevo Item</span>
                </button>
              )}
            </div>

            {/* Teléfono: tarjetas (la tabla queda desde 768 px) */}
            <ul className="md:hidden divide-y divide-gray-100">
              {cargandoItems ? (
                <li className="px-4 py-10 text-center text-gray-400 text-sm">Cargando ítems...</li>
              ) : itemsFiltrados.length === 0 ? (
                <li className="px-4 py-10 text-center text-gray-400 text-sm">No se encontraron ítems de checklist</li>
              ) : (
                itemsFiltrados.map((it) => (
                  <li key={it.id} className="flex items-start gap-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2">
                        <span className="min-w-0 flex-1 text-sm font-bold text-gray-800">{it.nombre}</span>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            it.activo
                              ? "bg-green-50 text-green-700 border border-green-200"
                              : "bg-red-50 text-red-700 border border-red-200"
                          }`}
                        >
                          {it.activo ? "Activo" : "Inactivo"}
                        </span>
                      </div>
                      {it.descripcion && <p className="mt-0.5 text-xs text-gray-500 line-clamp-2">{it.descripcion}</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full font-medium bg-gray-100 text-gray-700">
                          {ETIQUETA_TIPO[it.tipo] ?? it.tipo}
                        </span>
                        {it.columnMapping?.column ? (
                          <span className="font-semibold text-brand-700">Columna {it.columnMapping.column}</span>
                        ) : it.activo ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-bold text-amber-700">
                            <TriangleAlert size={11} />
                            Sin columna
                          </span>
                        ) : null}
                        <span className="text-gray-500">Orden {it.orden}</span>
                        {it.critico && (
                          <span className="px-1.5 py-0.5 bg-red-50 text-red-600 border border-red-100 font-bold rounded uppercase tracking-wider">
                            Condición de Falla
                          </span>
                        )}
                        {!it.obligatorio && (
                          <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 font-bold rounded uppercase tracking-wider">
                            Opcional
                          </span>
                        )}
                      </div>
                    </div>
                    {esAdmin && (
                      <div className="-mr-2 flex shrink-0 flex-col">
                        <button
                          onClick={() => abrirEditarItem(it)}
                          className="flex h-11 w-11 items-center justify-center rounded-full text-amber-600 active:bg-amber-50"
                          aria-label={`Editar ${it.nombre}`}
                        >
                          <Pencil size={18} />
                        </button>
                        <button
                          onClick={() => void eliminarItem(it.id, it.nombre)}
                          className="flex h-11 w-11 items-center justify-center rounded-full text-red-600 active:bg-red-50"
                          aria-label={`Eliminar ${it.nombre}`}
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    )}
                  </li>
                ))
              )}
            </ul>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50">
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Nombre
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Descripción
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Tipo de Respuesta
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Columna Excel
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Orden Inicial
                    </th>
                    <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Estado
                    </th>
                    {esAdmin && (
                      <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">
                        Acciones
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {cargandoItems ? (
                    <tr>
                      <td colSpan={esAdmin ? 7 : 6} className="px-6 py-12 text-center text-gray-400 text-sm">
                        Cargando ítems...
                      </td>
                    </tr>
                  ) : itemsFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={esAdmin ? 7 : 6} className="px-6 py-12 text-center text-gray-400 text-sm">
                        No se encontraron ítems de checklist
                      </td>
                    </tr>
                  ) : (
                    itemsFiltrados.map((it) => (
                      <tr key={it.id} className="transition-colors hover:bg-blue-50/30">
                        <td className="px-6 py-4">
                          <span className="text-sm font-bold text-gray-800">{it.nombre}</span>
                          {it.critico && (
                            <span className="ml-2 px-1.5 py-0.5 bg-red-50 text-red-600 border border-red-100 text-[10px] font-bold rounded uppercase tracking-wider">
                              Condición de Falla
                            </span>
                          )}
                          {!it.obligatorio && (
                            <span className="ml-2 px-1.5 py-0.5 bg-amber-50 text-amber-600 border border-amber-100 text-[10px] font-bold rounded uppercase tracking-wider">
                              Opcional
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">
                          {it.descripcion || "---"}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                            {it.tipo === "boolean" && "Sí / No / Malo"}
                            {it.tipo === "si_no_malo" && "Sí / No / Malo"}
                            {it.tipo === "ok_no" && "OK / NO"}
                            {it.tipo === "chulo_x" && "✓ / ✗"}
                            {it.tipo === "si_no" && "Sí / No"}
                            {it.tipo === "text" && "Texto Libre"}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold text-blue-600">
                          {it.columnMapping?.column ? (
                            `Columna ${it.columnMapping.column}`
                          ) : it.activo ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                              <TriangleAlert size={12} />
                              Sin columna
                            </span>
                          ) : (
                            "---"
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {it.orden}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-block ${
                              it.activo
                                ? "bg-green-50 text-green-700 border border-green-200"
                                : "bg-red-50 text-red-700 border border-red-200"
                            }`}
                          >
                            {it.activo ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        {esAdmin && (
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => abrirEditarItem(it)}
                                className="p-2 rounded-full hover:bg-amber-50 text-amber-600 transition-colors"
                                title="Editar ítem"
                              >
                                <Pencil size={18} />
                              </button>
                              <button
                                onClick={() => void eliminarItem(it.id, it.nombre)}
                                className="p-2 rounded-full hover:bg-red-50 text-red-600 transition-colors"
                                title="Eliminar ítem"
                              >
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO TAB 2: CONFIGURACIÓN POR UBICACIÓN */}
      {activoTab === "ubicaciones" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna Izquierda: Selección de Ubicación y Agregar Ítems */}
          <div className="space-y-4 lg:col-span-1">
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
                  Selecciona la Ubicación
                </label>
                <select
                  value={ubicacionSeleccionada}
                  onChange={(e) => setUbicacionSeleccionada(e.target.value)}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm font-semibold text-gray-700"
                >
                  {ubicaciones.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre}
                    </option>
                  ))}
                </select>
              </div>

              {esAdmin && (
                <div className="border-t border-gray-100 pt-4 space-y-3">
                  <h4 className="text-xs font-bold text-gray-500 uppercase">
                    Agregar Ítem al Checklist
                  </h4>
                  {itemsDisponibles.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">
                      Todos los ítems activos ya han sido agregados a esta ubicación.
                    </p>
                  ) : (
                    <div className="max-h-[300px] overflow-y-auto divide-y divide-gray-55 border border-gray-100 rounded-xl">
                      {itemsDisponibles.map((it) => (
                        <div
                          key={it.id}
                          className="flex items-center justify-between p-3 hover:bg-gray-50 transition-colors text-sm"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="font-semibold text-gray-800 truncate">{it.nombre}</p>
                            <p className="text-xs text-gray-400 truncate">{it.descripcion || "Sin descripción"}</p>
                          </div>
                          <button
                            onClick={() => agregarItemAUbicacion(it.id)}
                            className="px-2.5 py-1 text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold rounded-lg transition-colors border border-blue-100"
                          >
                            Añadir
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Columna Derecha: Checklist de la Ubicación y Ordenación */}
          <div className="lg:col-span-2 space-y-4">
            {mensajeAsociaciones && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                {mensajeAsociaciones}
              </div>
            )}

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-4 md:p-6 bg-white border-b border-gray-50 flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    Estructura del Checklist
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Items asignados a esta ubicación y el orden en que se responderán.
                  </p>
                </div>

                {esAdmin && asociaciones.length > 0 && (
                  <button
                    onClick={guardarChecklistUbicacion}
                    disabled={guardandoAsociaciones}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 font-semibold rounded-xl text-sm transition-all shadow-md"
                  >
                    {guardandoAsociaciones ? "Guardando..." : "Guardar Estructura"}
                  </button>
                )}
              </div>

              {cargandoAsociaciones ? (
                <div className="p-12 text-center text-gray-400 text-sm">
                  Cargando estructura de checklist...
                </div>
              ) : asociaciones.length === 0 ? (
                <div className="p-12 text-center text-gray-400 text-sm italic">
                  Esta ubicación aún no tiene ítems de checklist asignados. Usa el panel izquierdo para añadir ítems.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {asociaciones.map((a, index) => {
                    const esObservaciones = a.item.nombre.toLowerCase().includes("observa");
                    return (
                      <div
                        key={a.itemId}
                        className={`flex items-center justify-between p-4 hover:bg-gray-50/50 transition-colors ${
                          esObservaciones ? "bg-amber-50/20" : ""
                        }`}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 font-bold text-xs flex items-center justify-center border border-blue-100 shrink-0">
                            {index + 1}
                          </span>

                          <div className="min-w-0">
                            <p className="font-bold text-gray-800 flex items-center gap-2">
                              {a.item.nombre}
                              {esObservaciones && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                  Observación recomendada al final
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-gray-400 truncate">
                              {a.item.descripcion || "Sin descripción"}
                            </p>
                          </div>
                        </div>

                        {/* Controles de Orden y Remoción */}
                        <div className="flex items-center gap-2 shrink-0 ml-4">
                          {esAdmin && (
                            <>
                              <button
                                onClick={() => subirItem(index)}
                                disabled={index === 0}
                                className="p-1.5 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 disabled:opacity-30 transition-colors"
                                title="Subir orden"
                              >
                                <ArrowUp size={14} />
                              </button>
                              <button
                                onClick={() => bajarItem(index)}
                                disabled={index === asociaciones.length - 1}
                                className="p-1.5 border border-gray-200 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 disabled:opacity-30 transition-colors"
                                title="Bajar orden"
                              >
                                <ArrowDown size={14} />
                              </button>
                              <button
                                onClick={() => removerItemDeUbicacion(a.itemId)}
                                className="p-1.5 border border-red-100 text-red-500 hover:bg-red-50 rounded-lg transition-colors ml-2"
                                title="Quitar del checklist"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="p-4 bg-gray-50/50 border-t border-gray-100 flex items-start gap-2.5 text-xs text-gray-500">
                <Info size={16} className="text-blue-500 shrink-0 mt-0.5" />
                <p>
                  <strong>Tip:</strong> Puedes ordenar los elementos arrastrándolos con las flechas de ordenación. 
                  Se recomienda colocar los ítems de tipo <em>Texto Abierto</em> u <em>Observaciones</em> al final del checklist para una mejor experiencia de inspección en el flujo de campo.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA CREAR O EDITAR ÍTEM */}
      {mostrarFormItem && (
        <Dialogo
          titulo={editandoItem ? "Editar Ítem del Checklist" : "Nuevo Ítem del Checklist"}
          descripcion="Completa los datos del ítem del checklist."
          onCerrar={() => setMostrarFormItem(false)}
          onSubmit={guardarItem}
        >
          <CuerpoDialogo>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                  Nombre del Ítem
                </label>
                <input
                  value={formularioItem.nombre}
                  onChange={(e) =>
                    setFormularioItem((prev) => ({
                      ...prev,
                      nombre: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  placeholder="Ej: Presión de Aire / Fuga detectada / Observaciones"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                  Descripción
                </label>
                <textarea
                  value={formularioItem.descripcion}
                  onChange={(e) =>
                    setFormularioItem((prev) => ({
                      ...prev,
                      descripcion: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm min-h-[80px]"
                  placeholder="Instrucciones para el inspector al responder esta pregunta..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Tipo de Respuesta
                  </label>
                  <select
                    value={formularioItem.tipo}
                    onChange={(e) =>
                      setFormularioItem((prev) => ({
                        ...prev,
                        tipo: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                    required
                  >
                    <option value="si_no_malo">Sí / No / Malo</option>
                    <option value="ok_no">OK / NO</option>
                    <option value="chulo_x">✓ / ✗ (Check / X)</option>
                    <option value="si_no">Sí / No</option>
                    <option value="text">Texto Libre (Comentarios)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Orden Inicial
                  </label>
                  <input
                    type="number"
                    value={formularioItem.orden}
                    onChange={(e) =>
                      setFormularioItem((prev) => ({
                        ...prev,
                        orden: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                    placeholder="Ej: 1"
                    min="0"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                  Letra Columna Excel (Mapeo)
                </label>
                <input
                  type="text"
                  maxLength={2}
                  value={formularioItem.excelColumn}
                  onChange={(e) =>
                    setFormularioItem((prev) => ({
                      ...prev,
                      excelColumn: e.target.value.toUpperCase(),
                    }))
                  }
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  placeholder="Ej: C, D, E, F... (Opcional)"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Define en qué columna fija de la plantilla Excel se guardará la respuesta de este ítem (Ej: C, D, V).
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="activoItem"
                  checked={formularioItem.activo}
                  onChange={(e) =>
                    setFormularioItem((prev) => ({
                      ...prev,
                      activo: e.target.checked,
                    }))
                  }
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="activoItem" className="text-sm text-gray-700 font-medium cursor-pointer">
                  Ítem activo para asignar
                </label>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="criticoItem"
                  checked={formularioItem.critico}
                  onChange={(e) =>
                    setFormularioItem((prev) => ({
                      ...prev,
                      critico: e.target.checked,
                    }))
                  }
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="criticoItem" className="text-sm text-gray-700 font-medium cursor-pointer">
                  ¿Es condición de falla / crítico? (Ej. Fugas, Roturas)
                </label>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="obligatorioItem"
                  checked={!formularioItem.obligatorio}
                  onChange={(e) =>
                    setFormularioItem((prev) => ({
                      ...prev,
                      obligatorio: !e.target.checked,
                    }))
                  }
                  className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                />
                <label htmlFor="obligatorioItem" className="text-sm text-gray-700 font-medium cursor-pointer">
                  No es obligatorio (puede dejarse sin responder)
                </label>
              </div>
            </div>
          </CuerpoDialogo>
          <PieDialogo>
              <button
                type="button"
                onClick={() => setMostrarFormItem(false)}
                className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoItem}
                className="px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors disabled:opacity-70"
              >
                {guardandoItem ? "Guardando..." : editandoItem ? "Actualizar" : "Guardar"}
              </button>
          </PieDialogo>
        </Dialogo>
      )}
    </div>
  );
}
