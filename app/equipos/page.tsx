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
  Shapes,
  FileText,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { claseEstadoEquipo as obtenerBadgeEstado } from "@/app/components/EstadoEquipo";
import HojaVida from "@/app/components/equipo/hojaVida";
import Dialogo, { CuerpoDialogo, PieDialogo } from "@/app/components/Dialogo";

type ModelOption = {
  id: number;
  nombre: string;
  tipoEquipoId: number;
};

type TipoOption = {
  id: number;
  nombre: string;
};

type UbicacionOption = {
  id: number;
  nombre: string;
};

type Equipo = {
  id: number;
  codigo: string;
  serie: string | null;
  tipoEquipoId: number;
  modeloId: number;
  ubicacionId: number;
  estado: string; // "activo", "mantenimiento", "inactivo"
  descripcion: string | null;
  orden: number;
  createdAt: string;
  updatedAt: string;
  tipoEquipo: {
    id: number;
    nombre: string;
  };
  modelo: {
    nombre: string;
  };
  ubicacion: {
    nombre: string;
  };
};

type EquipoForm = {
  id: number | null;
  codigo: string;
  serie: string;
  tipoEquipoId: string;
  modeloId: string;
  ubicacionId: string;
  estado: string;
  descripcion: string;
  orden: string;
};

const FORM_INICIAL: EquipoForm = {
  id: null,
  codigo: "",
  serie: "",
  tipoEquipoId: "",
  modeloId: "",
  ubicacionId: "",
  estado: "activo",
  descripcion: "",
  orden: "0",
};

const mostrarTexto = (valor: string | null | undefined, fallback: string) =>
  valor?.trim() || fallback;

const capitalizar = (texto: string) =>
  texto.charAt(0).toUpperCase() + texto.slice(1);

export default function EquiposPage() {
  const role = useAuthStore((state) => state.role);
  
  // Reglas de acceso
  const puedeCrear = role === "admin" || role === "usuario";
  const puedeEditar = role === "admin" || role === "usuario";
  const puedeEliminar = role === "admin";
  const esSoloUsuario = role === "usuario";

  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [modelos, setModelos] = useState<ModelOption[]>([]);
  const [ubicaciones, setUbicaciones] = useState<UbicacionOption[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoOption[]>([]);

  // Estados de los filtros y búsqueda
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroModelo, setFiltroModelo] = useState("");
  const [filtroUbicacion, setFiltroUbicacion] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [seleccionado, setSeleccionado] = useState<Equipo | null>(null);
  const [mostrarDetalle, setMostrarDetalle] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editando, setEditando] = useState(false);
  const [formulario, setFormulario] = useState<EquipoForm>(FORM_INICIAL);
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

  // Carga los equipos y las opciones de modelos/ubicaciones para el formulario
  const cargarDatos = async () => {
    setCargando(true);
    setMensaje("");

    try {
      const res = await fetch("/api/equipos?options=true");
      const data = await res.json();
      const lista: Equipo[] = data.equipos ?? data;
      setEquipos(lista);
      if (data.equipos) {
        setModelos(data.modelos || []);
        setUbicaciones(data.ubicaciones || []);
        setTiposEquipo(data.tiposEquipo || []);
      }
      // Enlace directo a un equipo (?equipo=ID, p. ej. desde Ubicaciones): se abre su detalle
      const pedido = Number(new URLSearchParams(window.location.search).get("equipo"));
      const equipo = pedido ? lista.find((e) => e.id === pedido) : undefined;
      if (equipo) {
        setSeleccionado(equipo);
        setMostrarDetalle(true);
      }
      if (pedido) window.history.replaceState(null, "", window.location.pathname);
    } catch {
      setMensaje("No se pudieron cargar los datos de los equipos.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargarDatos();
  }, []);

  useEffect(() => {
    setPaginaActual(1);
  }, [busqueda, filtroTipo, filtroModelo, filtroUbicacion, filtroEstado]);

  // Al cambiar de tipo, el filtro de modelo solo se conserva si es de ese tipo
  const cambiarFiltroTipo = (tipo: string) => {
    setFiltroTipo(tipo);
    const modelo = modelos.find((m) => String(m.id) === filtroModelo);
    if (tipo && modelo && String(modelo.tipoEquipoId) !== tipo) setFiltroModelo("");
  };

  const modelosDelFiltro = filtroTipo
    ? modelos.filter((m) => String(m.tipoEquipoId) === filtroTipo)
    : modelos;
  const modelosDelFormulario = modelos.filter(
    (m) => String(m.tipoEquipoId) === formulario.tipoEquipoId
  );
  const nombreTipoFormulario =
    tiposEquipo.find((t) => String(t.id) === formulario.tipoEquipoId)?.nombre ?? "";


  // Filtrado de equipos
  const equiposFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();

    return equipos.filter((cn) => {
      const coincideBusqueda =
        cn.codigo.toLowerCase().includes(texto) ||
        (cn.serie ?? "").toLowerCase().includes(texto) ||
        (cn.descripcion ?? "").toLowerCase().includes(texto) ||
        cn.modelo.nombre.toLowerCase().includes(texto) ||
        cn.tipoEquipo.nombre.toLowerCase().includes(texto) ||
        cn.ubicacion.nombre.toLowerCase().includes(texto) ||
        String(cn.id).includes(texto);

      const coincideTipo = !filtroTipo || String(cn.tipoEquipoId) === filtroTipo;
      const coincideModelo = !filtroModelo || String(cn.modeloId) === filtroModelo;
      const coincideUbicacion = !filtroUbicacion || String(cn.ubicacionId) === filtroUbicacion;
      const coincideEstado = !filtroEstado || cn.estado.toLowerCase() === filtroEstado.toLowerCase();

      return coincideBusqueda && coincideTipo && coincideModelo && coincideUbicacion && coincideEstado;
    });
  }, [busqueda, filtroTipo, filtroModelo, filtroUbicacion, filtroEstado, equipos]);

  const totalPaginas = Math.ceil(equiposFiltrados.length / ITEMS_POR_PAGINA);
  const inicio = (paginaActual - 1) * ITEMS_POR_PAGINA;
  const equiposPagina = equiposFiltrados.slice(inicio, inicio + ITEMS_POR_PAGINA);

  const abrirNuevo = () => {
    // Si hay un tipo filtrado (o uno solo), el nuevo equipo arranca con ese tipo
    const tipoInicial = filtroTipo || (tiposEquipo.length === 1 ? String(tiposEquipo[0].id) : "");
    setFormulario({ ...FORM_INICIAL, tipoEquipoId: tipoInicial });
    setEditando(false);
    setMostrarFormulario(true);
  };

  const abrirEditar = (cn: Equipo) => {
    setFormulario({
      id: cn.id,
      codigo: cn.codigo,
      serie: cn.serie ?? "",
      tipoEquipoId: String(cn.tipoEquipoId),
      modeloId: String(cn.modeloId),
      ubicacionId: String(cn.ubicacionId),
      estado: cn.estado,
      descripcion: cn.descripcion ?? "",
      orden: String(cn.orden),
    });
    setEditando(true);
    setMostrarFormulario(true);
  };

  const guardarEquipo = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGuardando(true);
    setMensaje("");

    try {
      const res = await fetch("/api/equipos", {
        method: editando ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formulario),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "No se pudo guardar el equipo");
      }

      await cargarDatos();
      setMostrarFormulario(false);
      setFormulario(FORM_INICIAL);
    } catch (error) {
      setMensaje(
        error instanceof Error ? error.message : "Error al guardar el equipo"
      );
    } finally {
      setGuardando(false);
    }
  };

  const guardarNuevoModelo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoModeloNombre.trim() || !formulario.tipoEquipoId) return;
    setCreandoModelo(true);
    setErrorModelo("");

    try {
      const res = await fetch("/api/modelos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nuevoModeloNombre,
          descripcion: nuevoModeloDesc,
          tipoEquipoId: Number(formulario.tipoEquipoId),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al crear el modelo");
      }

      const modeloCreado = await res.json();
      // Agregamos al estado de modelos y lo ordenamos por nombre
      setModelos((prev) =>
        [
          ...prev,
          {
            id: modeloCreado.id,
            nombre: modeloCreado.nombre,
            tipoEquipoId: modeloCreado.tipoEquipoId,
          },
        ].sort(
          (a, b) => a.nombre.localeCompare(b.nombre)
        )
      );
      // Lo auto-seleccionamos en el formulario del equipo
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

  const eliminarEquipo = async (id: number, codigo: string) => {
    if (!confirm(`¿Eliminar el equipo con código "${codigo}"?`)) {
      return;
    }

    try {
      const res = await fetch("/api/equipos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "No se pudo eliminar el equipo");
      }

      await cargarDatos();
      if (seleccionado?.id === id) {
        setMostrarDetalle(false);
        setSeleccionado(null);
      }
    } catch (error) {
      setMensaje(
        error instanceof Error ? error.message : "Error al eliminar el equipo"
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Equipos
        </h1>
        <div className="flex items-center text-sm text-gray-500">
          <span>Configuración</span>
          <span className="mx-2 text-gray-300">/</span>
          <span className="text-brand-600 font-medium">Equipos</span>
        </div>
      </div>

      {mensaje && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {mensaje}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 md:p-6 flex flex-col gap-4 bg-white border-b border-gray-50">
          <div className="flex flex-col 2xl:flex-row gap-3 2xl:gap-4 justify-between 2xl:items-center">
            <div className="flex flex-col sm:flex-row gap-3 w-full 2xl:w-auto 2xl:flex-1 2xl:min-w-0">
            <div className="relative w-full sm:flex-1 sm:max-w-xl">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={18}
              />
              <input
                type="text"
                placeholder="Buscar por código, serie, tipo, modelo, ubicación..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
              />
            </div>
            <div className="relative w-full sm:w-56">
              <Shapes
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                size={18}
              />
              <select
                value={filtroTipo}
                onChange={(e) => cambiarFiltroTipo(e.target.value)}
                aria-label="Filtrar por tipo de equipo"
                className="w-full pl-10 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
              >
                <option value="">Todos los tipos</option>
                {tiposEquipo.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            </div>
            </div>

            {/* Botones: pasan a otra línea si no caben */}
            <div className="flex flex-wrap 2xl:flex-nowrap items-center gap-2 sm:gap-3 w-full 2xl:w-auto [&>*]:whitespace-nowrap">
              <button
                onClick={() => setMostrarFiltros((value) => !value)}
                className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl transition-colors shadow-sm font-medium ${
                  mostrarFiltros
                    ? "bg-brand-50 border-brand-300 text-brand-700"
                    : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                }`}
              >
                <Filter size={18} />
                <span>Filtros</span>
              </button>

              {puedeCrear && (
                <button
                  onClick={abrirNuevo}
                  className="flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors shadow-lg shadow-brand-500/20 font-semibold"
                >
                  <Plus size={20} />
                  <span>Nuevo Equipo</span>
                </button>
              )}

              {role === "admin" && (
                <Link
                  href="/configuracion/tipos-equipo"
                  className="flex items-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors text-gray-700 font-medium"
                >
                  <Shapes size={18} />
                  <span>Tipos y modelos</span>
                </Link>
              )}

              <Link
                href="/equipos/despiece?from=equipos"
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
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                >
                  <option value="">Todos</option>
                  {modelosDelFiltro.map((m) => (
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
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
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
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                >
                  <option value="">Todos</option>
                  <option value="activo">Activo</option>
                  <option value="mantenimiento">Mantenimiento</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              </div>

              {(filtroTipo || filtroModelo || filtroUbicacion || filtroEstado || busqueda) && (
                <div className="flex items-end">
                  <button
                    onClick={() => {
                      setBusqueda("");
                      setFiltroTipo("");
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

        {/* Teléfono: tarjetas (la tabla queda desde 768 px) */}
        <ul className="md:hidden divide-y divide-gray-100">
          {cargando ? (
            <li className="px-4 py-10 text-center text-gray-400">Cargando equipos...</li>
          ) : equiposPagina.length === 0 ? (
            <li className="px-4 py-10 text-center text-gray-400">No se encontraron equipos</li>
          ) : (
            equiposPagina.map((cn) => (
              <li key={cn.id} className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => {
                    setSeleccionado(cn);
                    setMostrarDetalle(true);
                  }}
                  className="min-w-0 flex-1 px-4 py-3 text-left active:bg-brand-50/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-800">{cn.codigo}</span>
                    <span className="text-[11px] font-semibold text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded-md border border-brand-100">
                      {cn.orden}
                    </span>
                    <span className={`ml-auto px-2 py-0.5 rounded-full text-[11px] font-semibold ${obtenerBadgeEstado(cn.estado)}`}>
                      {capitalizar(cn.estado)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-gray-700 truncate">
                    {cn.tipoEquipo.nombre} · {cn.modelo.nombre}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {cn.ubicacion.nombre}
                    {cn.serie ? ` · Serie ${cn.serie}` : ""}
                  </p>
                </button>
                {(puedeEditar || puedeEliminar) && (
                  <div className="flex shrink-0 items-center pr-2">
                    {puedeEditar && (
                      <button
                        onClick={() => abrirEditar(cn)}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-amber-600 active:bg-amber-50"
                        aria-label={`Editar ${cn.codigo}`}
                      >
                        <Pencil size={18} />
                      </button>
                    )}
                    {puedeEliminar && (
                      <button
                        onClick={() => void eliminarEquipo(cn.id, cn.codigo)}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-red-600 active:bg-red-50"
                        aria-label={`Eliminar ${cn.codigo}`}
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
                  Código
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Orden
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Serie
                </th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Tipo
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
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    Cargando equipos...
                  </td>
                </tr>
              ) : equiposPagina.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-400">
                    No se encontraron equipos
                  </td>
                </tr>
              ) : (
                equiposPagina.map((cn) => (
                  <tr
                    key={cn.id}
                    onClick={() => {
                      setSeleccionado(cn);
                      setMostrarDetalle(true);
                    }}
                    className="transition-colors group cursor-pointer hover:bg-brand-50/30"
                  >
                    <td className="px-6 py-4">
                      <span className="text-sm font-bold text-gray-700">
                        {cn.codigo}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded-md border border-brand-100">
                        {cn.orden}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {mostrarTexto(cn.serie, "---")}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700">
                      {cn.tipoEquipo.nombre}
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
                          className="p-2 rounded-full hover:bg-brand-50 text-brand-600 transition-colors"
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
                            aria-label="Editar equipo"
                          >
                            <Pencil size={18} />
                          </button>
                        )}

                        {/* Solo Admin puede Eliminar */}
                        {puedeEliminar && (
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              void eliminarEquipo(cn.id, cn.codigo);
                            }}
                            className="p-2 rounded-full hover:bg-red-50 text-red-600 transition-colors"
                            aria-label="Eliminar equipo"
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
          <Dialogo
            ancho="2xl"
            titulo="Detalle de Equipo"
            descripcion="Información detallada del equipo registrado."
            onCerrar={() => setMostrarDetalle(false)}
          >
            <CuerpoDialogo>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-gray-400 uppercase font-semibold">
                    Código de Equipo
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
                  <div className="mt-0.5 text-sm text-brand-600 font-bold">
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
                    Tipo y modelo
                  </div>
                  <div className="mt-0.5 text-sm text-gray-800 font-medium">
                    {seleccionado.tipoEquipo.nombre} · {seleccionado.modelo.nombre}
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

            </CuerpoDialogo>
            <PieDialogo>
                <a
                  href={`/api/equipos/${seleccionado.id}/ficha`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 transition-colors"
                >
                  <FileText size={16} />
                  Imprimir ficha (PDF)
                </a>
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

        {/* Modal con la Hoja de Vida */}
        {mostrarHojaVida && seleccionado && (
          <HojaVida
            equipoId={seleccionado.id}
            onClose={() => setMostrarHojaVida(false)}
            onSaved={() => void cargarDatos()}
          />
        )}

        {/* Modal para crear o editar */}
        {mostrarFormulario && (
          <Dialogo
            ancho="xl"
            titulo={editando ? "Editar Equipo" : "Nuevo Equipo"}
            descripcion={
              editando && role !== "admin"
                ? "Puedes editar el estado y la descripción de este equipo."
                : "Completa los datos del equipo."
            }
            onCerrar={() => setMostrarFormulario(false)}
            onSubmit={guardarEquipo}
            bloqueado={guardando}
          >
            <CuerpoDialogo>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Código del Equipo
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
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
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
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="Número de serie opcional"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Tipo de Equipo
                  </label>
                  <select
                    value={formulario.tipoEquipoId}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        tipoEquipoId: e.target.value,
                        modeloId: "", // el modelo depende del tipo
                      }))
                    }
                    disabled={editando && role !== "admin"}
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                    required
                  >
                    <option value="">Selecciona un tipo...</option>
                    {tiposEquipo.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Modelo de Equipo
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
                      disabled={(editando && role !== "admin") || !formulario.tipoEquipoId}
                      className="flex-1 min-w-0 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                      required
                    >
                      <option value="">
                        {formulario.tipoEquipoId ? "Selecciona un modelo..." : "Elige primero el tipo"}
                      </option>
                      {modelosDelFormulario.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre}
                        </option>
                      ))}
                    </select>
                    {/* Boton añadir Modelo solo admin */}
                    {role === "admin" && (
                      <button
                        type="button"
                        disabled={!formulario.tipoEquipoId}
                        onClick={() => setMostrarFormModelo(true)}
                        className="p-2.5 bg-brand-50 text-brand-600 rounded-xl hover:bg-brand-100 transition-colors border border-brand-200 flex items-center justify-center shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                        title={formulario.tipoEquipoId ? "Crear nuevo modelo" : "Elige primero el tipo de equipo"}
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
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed"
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
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    placeholder="Ej: 1"
                    min="0"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                    Estado del Equipo
                  </label>
                  <select
                    value={formulario.estado}
                    onChange={(e) =>
                      setFormulario((prev) => ({
                        ...prev,
                        estado: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm"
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
                    className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm min-h-[80px]"
                    placeholder="Descripción o notas adicionales del equipo..."
                  />
                </div>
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
                  className="px-5 py-2 rounded-xl bg-brand-600 text-white font-semibold hover:bg-brand-700 transition-colors disabled:opacity-70"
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
              {equiposFiltrados.length === 0
                ? 0
                : Math.min(inicio + 1, equiposFiltrados.length)}
            </span>{" "}
            a{" "}
            <span className="font-semibold text-gray-900">
              {Math.min(inicio + ITEMS_POR_PAGINA, equiposFiltrados.length)}
            </span>{" "}
            de{" "}
            <span className="font-semibold text-gray-900">
              {equiposFiltrados.length}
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
                          ? "bg-brand-600 text-white shadow-sm"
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
        <Dialogo
          encima
          titulo="Nuevo Modelo de Equipo"
          descripcion={`Se agregará al tipo ${nombreTipoFormulario}.`}
          onCerrar={() => setMostrarFormModelo(false)}
          onSubmit={guardarNuevoModelo}
          bloqueado={creandoModelo}
        >
          <CuerpoDialogo>
            {errorModelo && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorModelo}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">
                  Nombre
                </label>
                <input
                  value={nuevoModeloNombre}
                  onChange={(e) => setNuevoModeloNombre(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm"
                  placeholder="Ej: Modelo A"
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
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm min-h-[80px]"
                  placeholder="Descripción opcional"
                />
              </div>
            </div>

          </CuerpoDialogo>
          <PieDialogo>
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
                className="px-4 py-1.5 rounded-xl bg-brand-600 text-white font-semibold hover:bg-brand-700 transition-colors disabled:opacity-70 text-sm"
              >
                {creandoModelo ? "Guardando..." : "Guardar Modelo"}
              </button>
          </PieDialogo>
        </Dialogo>
      )}
    </div>
  );
}