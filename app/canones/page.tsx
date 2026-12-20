"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import HojaVida from "@/app/components/canon/hojaVida";

type ModelOption = {
  id: number;
  nombre: string;
};

type UbicacionOption = {
  id: number;
  nombre: string;
};

type Canon = {
  id: number;
  codigo: string;
  serie: string | null;
  modeloId: number;
  ubicacionId: number;
  estado: string; // "activo", "mantenimiento", "inactivo"
  descripcion: string | null;
  orden: number;
  createdAt: string;
  updatedAt: string;
  modelo: {
    nombre: string;
  };
  ubicacion: {
    nombre: string;
  };
};

type CanonForm = {
  id: number | null;
  codigo: string;
  serie: string;
  modeloId: string;
  ubicacionId: string;
  estado: string;
  descripcion: string;
  orden: string;
};

const FORM_INICIAL: CanonForm = {
  id: null,
  codigo: "",
  serie: "",
  modeloId: "",
  ubicacionId: "",
  estado: "activo",
  descripcion: "",
  orden: "0",
};

const mostrarTexto = (valor: string | null | undefined, fallback: string) =>
  valor?.trim() || fallback;

// Devuelve clases de estilo según el estado para una etiqueta visual hermosa
const obtenerBadgeEstado = (estado: string) => {
  switch (estado.toLowerCase()) {
    case "activo":
      return "bg-green-50 text-green-700 border border-green-200";
    case "mantenimiento":
      return "bg-amber-50 text-amber-700 border border-amber-200";
    case "inactivo":
      return "bg-red-50 text-red-700 border border-red-200";
    default:
      return "bg-gray-50 text-gray-700 border border-gray-200";
  }
};

const capitalizar = (texto: string) =>
  texto.charAt(0).toUpperCase() + texto.slice(1);

export default function CanonesPage() {
  const role = useAuthStore((state) => state.role);
  
  // Reglas de acceso
  const puedeCrear = role === "admin" || role === "usuario";
  const puedeEditar = role === "admin" || role === "usuario";
  const puedeEliminar = role === "admin";
  const esSoloUsuario = role === "usuario";

  const [canones, setCanones] = useState<Canon[]>([]);
  const [modelos, setModelos] = useState<ModelOption[]>([]);
  const [ubicaciones, setUbicaciones] = useState<UbicacionOption[]>([]);

  // Estados de los filtros y búsqueda
  const [busqueda, setBusqueda] = useState("");
  const [filtroModelo, setFiltroModelo] = useState("");
  const [filtroUbicacion, setFiltroUbicacion] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [seleccionado, setSeleccionado] = useState<Canon | null>(null);
  const [mostrarDetalle, setMostrarDetalle] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editando, setEditando] = useState(false);
  const [formulario, setFormulario] = useState<CanonForm>(FORM_INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [paginaActual, setPaginaActual] = useState(1);
  const [mensaje, setMensaje] = useState("");
  const [mostrarHojaVida, setMostrarHojaVida] = useState(false);

  // Estados para creación rápida de modelos en la misma vista
  const [mostrarFormModelo, setMostrarFormModelo] = useState(false);
  const [nuevoModeloNombre, setNuevoModeloNombre] = useState("");
  const [nuevoModeloDesc, setNuevoModeloDesc] = useState("");
  const [creandoModelo, setCreandoModelo] = useState(false);
  const [errorModelo, setErrorModelo] = useState("");

  const ITEMS_POR_PAGINA = 8;

  // Carga los cañones y las opciones de modelos/ubicaciones para el formulario
  const cargarDatos = async () => {
    setCargando(true);
    setMensaje("");

    try {
      const res = await fetch("/api/canones?options=true");
      const data = await res.json();
      if (data.canones) {
        setCanones(data.canones);
        setModelos(data.modelos || []);
        setUbicaciones(data.ubicaciones || []);
      } else {
        setCanones(data);
      }
    } catch {
      setMensaje("No se pudieron cargar los datos de los cañones.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargarDatos();
  }, []);

  useEffect(() => {
    setPaginaActual(1);
  }, [busqueda, filtroModelo, filtroUbicacion, filtroEstado]);


  // Filtrado de cañones
  const canonesFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return canones.filter((cn) => {
      const coincideBusqueda =
        cn.codigo.toLowerCase().includes(texto) ||
        (cn.serie ?? "").toLowerCase().includes(texto) ||
        (cn.descripcion ?? "").toLowerCase().includes(texto) ||
        cn.modelo.nombre.toLowerCase().includes(texto) ||
        cn.ubicacion.nombre.toLowerCase().includes(texto) ||
        String(cn.id).includes(texto);

      const coincideModelo = !filtroModelo || String(cn.modeloId) === filtroModelo;
      const coincideUbicacion = !filtroUbicacion || String(cn.ubicacionId) === filtroUbicacion;
      const coincideEstado = !filtroEstado || cn.estado.toLowerCase() === filtroEstado.toLowerCase();

      return coincideBusqueda && coincideModelo && coincideUbicacion && coincideEstado;
    });
  }, [busqueda, filtroModelo, filtroUbicacion, filtroEstado, canones]);

  const totalPaginas = Math.ceil(canonesFiltrados.length / ITEMS_POR_PAGINA);
  const inicio = (paginaActual - 1) * ITEMS_POR_PAGINA;
  const canonesPagina = canonesFiltrados.slice(inicio, inicio + ITEMS_POR_PAGINA);

  const abrirNuevo = () => {
    setFormulario(FORM_INICIAL);
    setEditando(false);
    setMostrarFormulario(true);
  };

  const abrirEditar = (cn: Canon) => {
    setFormulario({
      id: cn.id,
      codigo: cn.codigo,
      serie: cn.serie ?? "",
      modeloId: String(cn.modeloId),
      ubicacionId: String(cn.ubicacionId),
      estado: cn.estado,
      descripcion: cn.descripcion ?? "",
      orden: String(cn.orden),
    });
    setEditando(true);
    setMostrarFormulario(true);
  };

  const guardarCanon = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGuardando(true);
    setMensaje("");

    try {
      const res = await fetch("/api/canones", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formulario),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "No se pudo guardar el cañón");
      }

      await cargarDatos();
      setMostrarFormulario(false);
      setFormulario(FORM_INICIAL);
    } catch (error) {
      setMensaje(
        error instanceof Error ? error.message : "Error al guardar el cañón"
      );
    } finally {
      setGuardando(false);
    }
  };

  const guardarNuevoModelo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoModeloNombre.trim()) return;
    setCreandoModelo(true);
    setErrorModelo("");

    try {
      const res = await fetch("/api/modelos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nuevoModeloNombre,
          descripcion: nuevoModeloDesc,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al crear el modelo");
      }

      const modeloCreado = await res.json();
      // Agregamos al estado de modelos y lo ordenamos por nombre
      setModelos((prev) =>
        [...prev, { id: modeloCreado.id, nombre: modeloCreado.nombre }].sort(
          (a, b) => a.nombre.localeCompare(b.nombre)
        )
      );
      // Lo auto-seleccionamos en el formulario del cañón
      setFormulario((prev) => ({ ...prev, modeloId: String(modeloCreado.id) }));
      
      setNuevoModeloNombre("");
      setNuevoModeloDesc("");
      setMostrarFormModelo(false);
    } catch (err) {
      setErrorModelo(
        err instanceof Error ? err.message : "Error al guardar el modelo"
      );
    } finally {
      setCreandoModelo(false);
    }
  };

  const eliminarCanon = async (id: number, codigo: string) => {
    if (!confirm(`¿Eliminar el cañón con código "${codigo}"?`)) {
      return;
    }

    try {
      const res = await fetch("/api/canones", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "No se pudo eliminar el cañón");
      }

      await cargarDatos();
      if (seleccionado?.id === id) {
        setMostrarDetalle(false);
        setSeleccionado(null);
      }
    } catch (error) {
      setMensaje(
        error instanceof Error ? error.message : "Error al eliminar el cañón"
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
          Cañones
        </h1>
        <div className="flex items-center text-sm text-gray-500">
          <span>Configuración</span>
          <span className="mx-2 text-gray-300">/</span>
          <span className="text-blue-600 font-medium">Cañones</span>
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
                placeholder="Buscar por código, serie, modelo, ubicación..."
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

              {puedeCrear && (
                <button
                  onClick={abrirNuevo}
                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20 font-semibold"
                >
                  <Plus size={20} />
                  <span>Nuevo Cañón</span>
                </button>
              )}

              <Link
                href="/canones/despiece?from=canones"
                className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-700 font-medium"
              >
                <Wrench size={18} />
                <span>Diagrama Despiece</span>
              </Link>
            </div>
          </div>

          {mostrarFiltros && (
            <div className="flex flex-wrap gap-4 pt-2 border-t border-gray-100">
              <div className="flex flex-col gap-1 min-w-[150px]">
                <label className="text-xs font-semibold text-gray-500 uppercase">
                  Modelo
                </label>
                <select
                  value={filtroModelo}
                  onChange={(e) => setFiltroModelo(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="">Todos</option>
                  {modelos.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1 min-w-[150px]">
                <label className="text-xs font-semibold text-gray-500 uppercase">
                  Ubicación
                </label>
                <select
                  value={filtroUbicacion}
                  onChange={(e) => setFiltroUbicacion(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="">Todas</option>
                  {ubicaciones.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1 min-w-[120px]">
                <label className="text-xs font-semibold text-gray-500 uppercase">
                  Estado
                </label>
                <select
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="">Todos</option>
                  <option value="activo">Activo</option>
                  <option value="mantenimiento">Mantenimiento</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              </div>

              {(filtroModelo || filtroUbicacion || filtroEstado || busqueda) && (
                <div className="flex items-end">
                  <button
                    onClick={() => {
                      setBusqueda("");
                      setFiltroModelo("");
                      setFiltroUbicacion("");
                      setFiltroEstado("");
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

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50">
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Código
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Orden
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Serie
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Modelo
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Ubicación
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
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                    Cargando cañones...
                  </td>
                </tr>
              ) : canonesPagina.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-400">
                    No se encontraron cañones
                  </td>
                </tr>
              ) : (
                canonesPagina.map((cn) => (
                  <tr
                    key={cn.id}
                    onClick={() => {
                      setSeleccionado(cn);
                      setMostrarDetalle(true);
                    }}
                    className="transition-colors group cursor-pointer hover:bg-blue-50/30"
                  >
                    <td className="px-6 py-4">
                      <span className="text-sm font-bold text-gray-700">
                        {cn.codigo}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                        {cn.orden}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {mostrarTexto(cn.serie, "---")}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {cn.modelo.nombre}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {cn.ubicacion.nombre}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-block ${obtenerBadgeEstado(
                          cn.estado
                        )}`}
                      >
                        {capitalizar(cn.estado)}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            setSeleccionado(cn);
                            setMostrarDetalle(true);
                          }}
                          className="p-2 rounded-full hover:bg-blue-50 text-blue-600 transition-colors"
                          aria-label="Ver detalle"
                        >
                          <Eye size={18} />
                        </button>

                        {/* Tanto Admin como Usuario pueden presionar Editar */}
                        {puedeEditar && (
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              abrirEditar(cn);
                            }}
                            className="p-2 rounded-full hover:bg-amber-50 text-amber-600 transition-colors"
                            aria-label="Editar cañón"
                          >
                            <Pencil size={18} />
                          </button>
                        )}

                        {/* Solo Admin puede Eliminar */}
                        {puedeEliminar && (
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              void eliminarCanon(cn.id, cn.codigo);
                            }}
                            className="p-2 rounded-full hover:bg-red-50 text-red-600 transition-colors"
                            aria-label="Eliminar cañón"
                          >
                            <Trash2 size={18} />
                          </button>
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
        {mostrarDetalle && seleccionado && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setMostrarDetalle(false)}
            />
            <div className="relative bg-white rounded-2xl shadow-lg w-full max-w-2xl mx-4 p-6 z-10">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Detalle de Cañón
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    Información detallada del cañón registrado.
                  </p>
                </div>
                <button
                  onClick={() => setMostrarDetalle(false)}
                  className="p-2 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Código de Cañón
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-bold">
                    {seleccionado.codigo}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Estado
                  </div>
                  <div className="mt-0.5 text-sm font-medium">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-block ${obtenerBadgeEstado(
                        seleccionado.estado
                      )}`}
                    >
                      {capitalizar(seleccionado.estado)}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Orden (en Ubicación)
                  </div>
                  <div className="mt-0.5 text-sm text-blue-600 font-bold">
                    {seleccionado.orden}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Número de Serie
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium">
                    {mostrarTexto(seleccionado.serie, "Sin número de serie")}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Modelo
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium">
                    {seleccionado.modelo.nombre}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Ubicación Asignada
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium">
                    {seleccionado.ubicacion.nombre}
                  </div>
                </div>
                <div className="md:col-span-2">
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Descripción
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium whitespace-pre-wrap">
                    {mostrarTexto(seleccionado.descripcion, "Sin descripción")}
                  </div>
                </div>

                {/* Campos visibles solo para Admin */}
                {role === "admin" && (
                  <>
                    <div className="border-t border-gray-100 pt-3 md:col-span-2">
                      <div className="text-xs text-gray-400 uppercase font-semibold">
                        Fecha de Ingreso
                      </div>
                      <div className="mt-0.5 text-sm text-gray-600">
                        {new Date(seleccionado.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <div className="text-xs text-gray-400 uppercase font-semibold">
                        Última Actualización
                      </div>
                      <div className="mt-0.5 text-sm text-gray-600">
                        {new Date(seleccionado.updatedAt).toLocaleString()}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end gap-2">
                <button
                  onClick={() => {
                    setMostrarHojaVida(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 transition-colors mr-auto"
                >
                  Hoja de Vida
                </button>
                {puedeEditar && (
                  <button
                    onClick={() => {
                      setMostrarDetalle(false);
                      abrirEditar(seleccionado);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100 transition-colors"
                  >
                    Editar
                  </button>
                )}
                <button
                  onClick={() => setMostrarDetalle(false)}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal con la Hoja de Vida */}
        {mostrarHojaVida && seleccionado && (
          <HojaVida
            canonId={seleccionado.id}
            onClose={() => setMostrarHojaVida(false)}
            onSaved={() => void cargarDatos()}
          />
        )}

        {/* Modal para crear o editar */}
        {mostrarFormulario && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setMostrarFormulario(false)}
            />
            <form
              onSubmit={guardarCanon}
              className="relative bg-white rounded-2xl shadow-lg w-full max-w-xl mx-4 p-6 z-10"
            >
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {editando ? "Editar Cañón" : "Nuevo Cañón"}
                  </h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {editando && role !== "admin"
                      ? "Puedes editar el estado y la descripción de este cañón."
                      : "Completa los datos del cañón."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMostrarFormulario(false)}
                  className="p-2 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Código del Cañón
                  </label>
                  <input
                    value={formulario.codigo}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        codigo: e.target.value,
                      }))
                    }
                    disabled={editando && role !== "admin"}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="Código único"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Número de Serie
                  </label>
                  <input
                    value={formulario.serie}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        serie: e.target.value,
                      }))
                    }
                    disabled={editando && role !== "admin"}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="Número de serie opcional"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Modelo de Cañón
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formulario.modeloId}
                      onChange={(e) =>
                        setFormulario((prev) => ({
                          ...prev,
                          modeloId: e.target.value,
                        }))
                      }
                      disabled={editando && role !== "admin"}
                      className="flex-1 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                      required
                    >
                      <option value="">Selecciona un modelo...</option>
                      {modelos.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre}
                        </option>
                      ))}
                    </select>
                    {/* Boton añadir Modelo solo admin */}
                    {role === "admin" && (
                      <button
                        type="button"
                        onClick={() => setMostrarFormModelo(true)}
                        className="p-2.5 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-colors border border-blue-200 flex items-center justify-center shrink-0"
                        title="Crear Nuevo Modelo"
                      >
                        <Plus size={20} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Ubicación Asignada
                  </label>
                  <select
                    value={formulario.ubicacionId}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        ubicacionId: e.target.value,
                      }))
                    }
                    disabled={editando && role !== "admin"}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                    required
                  >
                    <option value="">Selecciona una ubicación...</option>
                    {ubicaciones.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Orden en la Ubicación
                  </label>
                  <input
                    type="number"
                    value={formulario.orden}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        orden: e.target.value,
                      }))
                    }
                    disabled={editando && role !== "admin"}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="Ej: 1"
                    min="0"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Estado del Cañón
                  </label>
                  <select
                    value={formulario.estado}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        estado: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                    required
                  >
                    <option value="activo">Activo</option>
                    <option value="mantenimiento">Mantenimiento</option>
                    <option value="inactivo">Inactivo</option>
                  </select>
                </div>

                <div className="md:col-span-2">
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
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm min-h-[80px]"
                    placeholder="Descripción o notas adicionales del cañón..."
                  />
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end gap-2">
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
              </div>
            </form>
          </div>
        )}

        {/* Paginación */}
        <div className="p-6 bg-white border-t border-gray-50 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-gray-500">
            Mostrando{" "}
            <span className="font-semibold text-gray-900">
              {canonesFiltrados.length === 0
                ? 0
                : Math.min(inicio + 1, canonesFiltrados.length)}
            </span>{" "}
            a{" "}
            <span className="font-semibold text-gray-900">
              {Math.min(inicio + ITEMS_POR_PAGINA, canonesFiltrados.length)}
            </span>{" "}
            de{" "}
            <span className="font-semibold text-gray-900">
              {canonesFiltrados.length}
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

      {/* Modal secundario para creación rápida de modelos */}
      {mostrarFormModelo && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setMostrarFormModelo(false)}
          />
          <form
            onSubmit={guardarNuevoModelo}
            className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 z-10 border border-gray-100"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Nuevo Modelo de Cañón
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  Crea un nuevo modelo/tipo de cañón.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMostrarFormModelo(false)}
                className="p-2 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {errorModelo && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorModelo}
              </div>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                  Nombre
                </label>
                <input
                  value={nuevoModeloNombre}
                  onChange={(e) => setNuevoModeloNombre(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  placeholder="Ej: DESTROY / XHV"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                  Descripción
                </label>
                <textarea
                  value={nuevoModeloDesc}
                  onChange={(e) => setNuevoModeloDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm min-h-[80px]"
                  placeholder="Descripción opcional"
                />
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMostrarFormModelo(false)}
                className="px-3 py-1.5 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200 transition-colors text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creandoModelo}
                className="px-4 py-1.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors disabled:opacity-70 text-sm"
              >
                {creandoModelo ? "Guardando..." : "Guardar Modelo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}