"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

import Dialogo, { CuerpoDialogo, PieDialogo } from "@/app/components/Dialogo";
import EquiposUbicacion from "./EquiposUbicacion";
// Definimos los tipos de datos para las ubicaciones y el formulario
type Ubicacion = {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  // Número de equipos (todos, también los inactivos)
  equipos?: number;
};

// Definimos los tipos de datos para el formulario de ubicaciones
type UbicacionForm = {
  id: number | null;
  nombre: string;
  descripcion: string;
  activo: boolean;
};

// Estado inicial del formulario de ubicaciones
const FORM_INICIAL: UbicacionForm = {
  id: null,
  nombre: "",
  descripcion: "",
  activo: true,
};

// Función para mostrar un valor o un texto alternativo si el valor es nulo o vacío
const mostrarTexto = (valor: string | null | undefined, fallback: string) =>
  valor?.trim() || fallback;

export default function UbicacionesPage() {
  const role = useAuthStore((state) => state.role);
  // Solo admin y usuario pueden gestionar ubicaciones
  const puedeGestionar = role === "admin" || role === "usuario";

  // Estados para manejar las ubicaciones, filtros, paginación y formularios
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroActivo, setFiltroActivo] = useState("");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [seleccionada, setSeleccionada] = useState<Ubicacion | null>(null);
  const [mostrarDetalle, setMostrarDetalle] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editando, setEditando] = useState(false);
  const [formulario, setFormulario] = useState<UbicacionForm>(FORM_INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [paginaActual, setPaginaActual] = useState(1);
  const [mensaje, setMensaje] = useState("");

  // Definimos la cantidad de items por página para la paginación
  const ITEMS_POR_PAGINA = 8;

  // Función para cargar las ubicaciones desde la API
  const cargarUbicaciones = async () => {
    setCargando(true);
    setMensaje("");

    try {
      const res = await fetch("/api/ubicaciones");
      const data = await res.json();
      setUbicaciones(data);
    } catch {
      setMensaje("No se pudieron cargar las ubicaciones.");
    } finally {
      setCargando(false);
    }
  };

  // Efectos para cargar las ubicaciones
  useEffect(() => {
    void cargarUbicaciones();
  }, []);

  // Reiniciamos la página actual cuando cambian los filtros o la búsqueda
  useEffect(() => {
    setPaginaActual(1);
  }, [busqueda, filtroActivo]);

  // Cerramos el detalle si se desactiva la visualización del mismo
  useEffect(() => {
    if (!mostrarDetalle) {
      setEditando(false);
    }
  }, [mostrarDetalle]);

  // Filtramos las ubicaciones según la búsqueda y el filtro de activo
  const ubicacionesFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return ubicaciones.filter((ub) => {
      const coincideBusqueda =
        ub.nombre.toLowerCase().includes(texto) ||
        (ub.descripcion ?? "").toLowerCase().includes(texto) ||
        String(ub.id).includes(texto);

      const coincideActivo =
        !filtroActivo ||
        (filtroActivo === "activo" && ub.activo) ||
        (filtroActivo === "inactivo" && !ub.activo);

      return coincideBusqueda && coincideActivo;
    });
  }, [busqueda, filtroActivo, ubicaciones]);

  // Calculamos la cantidad total de páginas y las ubicaciones a mostrar en la página actual
  const totalPaginas = Math.ceil(ubicacionesFiltradas.length / ITEMS_POR_PAGINA);
  const inicio = (paginaActual - 1) * ITEMS_POR_PAGINA;
  const ubicacionesPagina = ubicacionesFiltradas.slice(inicio, inicio + ITEMS_POR_PAGINA);

  // Funcion para abrir el formulario de nueva ubicación
  const abrirNuevo = () => {
    setFormulario(FORM_INICIAL);
    setEditando(false);
    setMostrarFormulario(true);
  };

  // Abrimos el formulario de edición con los datos de la ubicación seleccionada
  const abrirEditar = (ub: Ubicacion) => {
    setFormulario({
      id: ub.id,
      nombre: ub.nombre,
      descripcion: ub.descripcion ?? "",
      activo: ub.activo,
    });
    setEditando(true);
    setMostrarFormulario(true);
  };

  // Guardamos la ubicación, ya sea creando una nueva o actualizando una existente
  const guardarUbicacion = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGuardando(true);
    setMensaje("");

    try {
      const res = await fetch("/api/ubicaciones", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formulario),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "No se pudo guardar la ubicación");
      }

      await cargarUbicaciones();
      setMostrarFormulario(false);
      setFormulario(FORM_INICIAL);
    } catch (error) {
      setMensaje(
        error instanceof Error ? error.message : "Error al guardar la ubicación"
      );
    } finally {
      setGuardando(false);
    }
  };

  // Función para eliminar una ubicación, con confirmación y manejo de errores
  const eliminarUbicacion = async (id: number, nombre: string) => {
    if (!confirm(`¿Eliminar la ubicación "${nombre}"?`)) {
      return;
    }

    try {
      const res = await fetch("/api/ubicaciones", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "No se pudo eliminar la ubicación");
      }

      await cargarUbicaciones();
      if (seleccionada?.id === id) {
        setMostrarDetalle(false);
        setSeleccionada(null);
      }
    } catch (error) {
      setMensaje(
        error instanceof Error ? error.message : "Error al eliminar la ubicación"
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Ubicaciones
        </h1>
        <div className="flex items-center text-sm text-gray-500">
          <span>Configuración</span>
          <span className="mx-2 text-gray-300">/</span>
          <span className="text-blue-600 font-medium">Ubicaciones</span>
        </div>
      </div>

      {mensaje && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {mensaje}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 md:p-6 flex flex-col gap-4 bg-white border-b border-gray-50">
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
            <div className="relative w-full md:w-96">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="text"
                placeholder="Buscar por ID, nombre o descripción..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <button
                onClick={() => setMostrarFiltros((value) => !value)}
                className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl transition-colors shadow-sm font-medium ${
                  mostrarFiltros
                    ? "bg-blue-50 border-blue-300 text-blue-700"
                    : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                }`}
              >
                <Filter size={18} />
                <span>Filtros</span>
              </button>

              {puedeGestionar && (
                <button
                  onClick={abrirNuevo}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20 font-semibold"
                >
                  <Plus size={20} />
                  <span>Nueva Ubicación</span>
                </button>
              )}
            </div>
          </div>

          {mostrarFiltros && (
            <div className="flex flex-col md:flex-row gap-4 pt-2 border-t border-gray-100">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-gray-500 uppercase">
                  Estado
                </label>
                <select
                  value={filtroActivo}
                  onChange={(e) => setFiltroActivo(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="">Todos</option>
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              </div>

              {(filtroActivo || busqueda) && (
                <div className="flex items-end">
                  <button
                    onClick={() => {
                      setBusqueda("");
                      setFiltroActivo("");
                    }}
                    className="px-3 py-2 text-sm text-red-500 hover:text-red-700 font-medium"
                  >
                    Limpiar filtros
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Teléfono: tarjetas (la tabla queda desde 768 px) */}
        <ul className="md:hidden divide-y divide-gray-100">
          {cargando ? (
            <li className="px-4 py-10 text-center text-gray-400">Cargando ubicaciones...</li>
          ) : ubicacionesPagina.length === 0 ? (
            <li className="px-4 py-10 text-center text-gray-400">No se encontraron ubicaciones</li>
          ) : (
            ubicacionesPagina.map((ub) => (
              <li key={ub.id} className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => {
                    setSeleccionada(ub);
                    setMostrarDetalle(true);
                  }}
                  className="min-w-0 flex-1 px-4 py-3 text-left active:bg-brand-50/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-400">#{ub.id}</span>
                    <span className="min-w-0 truncate text-sm font-semibold text-gray-900">{ub.nombre}</span>
                    <span
                      className={`ml-auto shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        ub.activo
                          ? "bg-green-50 text-green-700 border border-green-200"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      {ub.activo ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500 line-clamp-2">{mostrarTexto(ub.descripcion, "Sin descripción")}</p>
                  <p className="mt-0.5 text-[11px] font-semibold text-gray-400">
                    {ub.equipos ?? 0} {ub.equipos === 1 ? "equipo" : "equipos"}
                  </p>
                </button>
                {puedeGestionar && (
                  <div className="flex shrink-0 items-center pr-2">
                    <button
                      onClick={() => abrirEditar(ub)}
                      className="flex h-11 w-11 items-center justify-center rounded-full text-amber-600 active:bg-amber-50"
                      aria-label={`Editar ${ub.nombre}`}
                    >
                      <Pencil size={18} />
                    </button>
                    {role === "admin" && (
                      <button
                        onClick={() => void eliminarUbicacion(ub.id, ub.nombre)}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-red-600 active:bg-red-50"
                        aria-label={`Eliminar ${ub.nombre}`}
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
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
                  ID
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Nombre
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Descripción
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">
                  Equipos
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">
                  Acciones
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {cargando ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    Cargando ubicaciones...
                  </td>
                </tr>
              ) : ubicacionesPagina.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    No se encontraron ubicaciones
                  </td>
                </tr>
              ) : (
                ubicacionesPagina.map((ub) => (
                  <tr
                    key={ub.id}
                    onClick={() => {
                      setSeleccionada(ub);
                      setMostrarDetalle(true);
                    }}
                    className="transition-colors group cursor-pointer hover:bg-blue-50/30"
                  >
                    <td className="px-6 py-4">
                      <span className="text-sm font-bold text-gray-700">
                        #{ub.id}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-medium text-gray-900">
                        {ub.nombre}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {mostrarTexto(ub.descripcion, "Sin descripción")}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-700 text-right tabular-nums">
                      {ub.equipos ?? 0}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-block ${
                          ub.activo
                            ? "bg-green-50 text-green-700 border border-green-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {ub.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            setSeleccionada(ub);
                            setMostrarDetalle(true);
                          }}
                          className="p-2 rounded-full hover:bg-blue-50 text-blue-600 transition-colors"
                          aria-label="Ver detalle"
                        >
                          <Eye size={18} />
                        </button>

                        {puedeGestionar && (
                          <>
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                abrirEditar(ub);
                              }}
                              className="p-2 rounded-full hover:bg-amber-50 text-amber-600 transition-colors"
                              aria-label="Editar ubicación"
                            >
                              <Pencil size={18} />
                            </button>
                            {role === "admin" && (
                              <button
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void eliminarUbicacion(ub.id, ub.nombre);
                                }}
                                className="p-2 rounded-full hover:bg-red-50 text-red-600 transition-colors"
                                aria-label="Eliminar ubicación"
                              >
                                <Trash2 size={18} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Modal con el detalle completo */}
        {mostrarDetalle && seleccionada && (
          <Dialogo
            ancho="4xl"
            titulo="Detalle de Ubicación"
            descripcion="Información detallada del registro."
            onCerrar={() => setMostrarDetalle(false)}
          >
            <CuerpoDialogo>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    ID
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium">
                    #{seleccionada.id}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Estado
                  </div>
                  <div className="mt-0.5 text-sm font-medium">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-block ${
                        seleccionada.activo
                          ? "bg-green-50 text-green-700 border border-green-200"
                          : "bg-red-50 text-red-700 border border-red-200"
                      }`}
                    >
                      {seleccionada.activo ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                </div>
                <div className="md:col-span-2">
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Nombre
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium">
                    {seleccionada.nombre}
                  </div>
                </div>
                <div className="md:col-span-2">
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Descripción
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium">
                    {mostrarTexto(seleccionada.descripcion, "Sin descripción")}
                  </div>
                </div>
              </div>
              <div className="mt-5 border-t border-gray-100 pt-4">
                <EquiposUbicacion ubicacionId={seleccionada.id} />
              </div>
            </CuerpoDialogo>
            <PieDialogo>
                {puedeGestionar && (
                  <button
                    onClick={() => {
                      setMostrarDetalle(false);
                      abrirEditar(seleccionada);
                    }}
                    className="px-4 py-2 rounded-xl bg-brand-50 text-brand-700 font-semibold hover:bg-brand-100 transition-colors"
                  >
                    Editar
                  </button>
                )}
                <button
                  onClick={() => setMostrarDetalle(false)}
                  className="px-4 py-2 rounded-xl bg-brand-600 text-white font-semibold hover:bg-brand-700 transition-colors"
                >
                  Cerrar
                </button>
            </PieDialogo>
          </Dialogo>
        )}

        {/* Modal para crear o editar */}
        {mostrarFormulario && (
          <Dialogo
            ancho="xl"
            titulo={editando ? "Editar Ubicación" : "Nueva Ubicación"}
            descripcion="Completa los datos para guardar la ubicación."
            onCerrar={() => setMostrarFormulario(false)}
            onSubmit={guardarUbicacion}
          >
            <CuerpoDialogo>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Nombre
                  </label>
                  <input
                    value={formulario.nombre}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        nombre: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    placeholder="Nombre de la ubicación"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Descripción
                  </label>
                  <textarea
                    value={formulario.descripcion}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        descripcion: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all min-h-[100px]"
                    placeholder="Descripción opcional"
                  />
                </div>
                {editando && (
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="activo-chk"
                      checked={formulario.activo}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          activo: e.target.checked,
                        }))
                      }
                      className="h-4.5 w-4.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label htmlFor="activo-chk" className="text-sm font-medium text-gray-700">
                      Ubicación Activa
                    </label>
                  </div>
                )}
              </div>
            </CuerpoDialogo>
            <PieDialogo>
                <button
                  type="button"
                  onClick={() => setMostrarFormulario(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors disabled:opacity-70"
                >
                  {guardando
                    ? "Guardando..."
                    : editando
                    ? "Actualizar"
                    : "Guardar"}
                </button>
            </PieDialogo>
          </Dialogo>
        )}

        {/* Paginación */}
        <div className="p-6 bg-white border-t border-gray-50 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-gray-500">
            Mostrando{" "}
            <span className="font-semibold text-gray-900">
              {ubicacionesFiltradas.length === 0
                ? 0
                : Math.min(inicio + 1, ubicacionesFiltradas.length)}
            </span>{" "}
            a{" "}
            <span className="font-semibold text-gray-900">
              {Math.min(inicio + ITEMS_POR_PAGINA, ubicacionesFiltradas.length)}
            </span>{" "}
            de{" "}
            <span className="font-semibold text-gray-900">
              {ubicacionesFiltradas.length}
            </span>{" "}
            registros
          </p>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPaginaActual((p) => Math.max(p - 1, 1))}
              disabled={paginaActual === 1}
              className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPaginas }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPaginas ||
                    Math.abs(p - paginaActual) <= 1
                )
                .reduce((acc: (number | string)[], p, i, arr) => {
                  if (i > 0 && (p as number) - (arr[i - 1] as number) > 1)
                    acc.push("...");
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, i) =>
                  p === "..." ? (
                    <span key={`dots-${i}`} className="px-2 text-gray-400 text-sm">
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPaginaActual(p as number)}
                      className={`w-9 h-9 flex items-center justify-center rounded-lg font-medium text-sm transition-colors ${
                        paginaActual === p
                          ? "bg-blue-600 text-white shadow-sm"
                          : "hover:bg-gray-50 text-gray-600 border border-transparent hover:border-gray-200"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
            </div>

            <button
              onClick={() =>
                setPaginaActual((p) => Math.min(p + 1, totalPaginas))
              }
              disabled={paginaActual === totalPaginas || totalPaginas === 0}
              className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}