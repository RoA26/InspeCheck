"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Wrench,
  ChevronLeft,
  Calendar,
  User,
  History,
  Info,
  ListFilter,
  ChevronDown,
  ChevronUp,
  Search
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

type UbicacionOption = {
  id: number;
  nombre: string;
};

type EquipoOption = {
  id: number;
  codigo: string;
  modeloId: number;
  ubicacionId: number;
  modelo: { nombre: string };
  ubicacion: { nombre: string };
};

type MaintenanceHistory = {
  id: number;
  equipoId: number;
  usuarioId: number;
  fecha: string;
  tipo: string;
  observacionGeneral: string | null;
  equipo: {
    codigo: string;
    modeloId: number;
    ubicacionId: number;
    modelo: { nombre: string };
    ubicacion: { nombre: string };
  };
  usuario: {
    user: string;
  };
  detalles: {
    id: number;
    piezaId: number;
    accion: string;
    observacion: string | null;
    pieza: {
      nombre: string;
      codigoParte: string;
    };
  }[];
};

export default function HistorialMantenimientoMovilPage() {
  const router = useRouter();

  // Estados de datos
  const [historial, setHistorial] = useState<MaintenanceHistory[]>([]);
  const [ubicaciones, setUbicaciones] = useState<UbicacionOption[]>([]);
  const [equipos, setEquipos] = useState<EquipoOption[]>([]);

  // Estados de filtros
  const [filtroUbicacionId, setFiltroUbicacionId] = useState<string>("");
  const [filtroEquipoId, setFiltroEquipoId] = useState<string>("");
  const [filtroFecha, setFiltroFecha] = useState<string>("");
  const [mostrarFiltros, setMostrarFiltros] = useState<boolean>(false);

  // Estados UI
  const [cargando, setCargando] = useState<boolean>(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [resHist, resUbs, resCan] = await Promise.all([
          fetch("/api/mantenimientos"),
          fetch("/api/ubicaciones"),
          fetch("/api/equipos")
        ]);

        if (resHist.ok) {
          setHistorial(await resHist.json());
        }
        if (resUbs.ok) {
          const dataUbs = await resUbs.json();
          setUbicaciones(dataUbs.filter((u: any) => u.activo));
        }
        if (resCan.ok) {
          const dataCan = await resCan.json();
          setEquipos(dataCan.equipos || dataCan || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setCargando(false);
      }
    };
    cargarDatos();
  }, []);

  // Filtrar equipos por ubicación seleccionada en filtros
  const equiposFiltrados = useMemo(() => {
    if (!filtroUbicacionId) return equipos;
    return equipos.filter((c) => c.ubicacionId === Number(filtroUbicacionId));
  }, [equipos, filtroUbicacionId]);

  // Resetear equipo cuando cambia ubicación en filtros
  useEffect(() => {
    setFiltroEquipoId("");
  }, [filtroUbicacionId]);

  // Filtrar e invertir el historial (más reciente primero)
  const historialFiltrado = useMemo(() => {
    return historial
      .filter((m) => {
        if (filtroUbicacionId && m.equipo.ubicacionId !== Number(filtroUbicacionId)) {
          return false;
        }
        if (filtroEquipoId && m.equipoId !== Number(filtroEquipoId)) {
          return false;
        }
        if (filtroFecha) {
          const mFecha = new Date(m.fecha).toISOString().split("T")[0];
          if (mFecha !== filtroFecha) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [historial, filtroUbicacionId, filtroEquipoId, filtroFecha]);

  const limpiarFiltros = () => {
    setFiltroUbicacionId("");
    setFiltroEquipoId("");
    setFiltroFecha("");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800 pb-8">
      {/* Header móvil */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between shadow-xs">
        <button
          onClick={() => router.push("/movil/homeMovil")}
          className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 text-sm font-bold cursor-pointer"
        >
          <ChevronLeft size={18} />
          <span>Atrás</span>
        </button>
        <span className="text-lg font-extrabold text-slate-900">Historial Mantenimientos</span>
        <div className="w-10" /> {/* Spacer */}
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 p-4 max-w-md mx-auto w-full space-y-4">
        
        {/* Panel de Filtros Colapsable (Accordion) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <button
            onClick={() => setMostrarFiltros(!mostrarFiltros)}
            className="w-full px-4 py-3.5 flex items-center justify-between font-bold text-base text-slate-700 bg-slate-50/50 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-1.5">
              <ListFilter size={16} className="text-brand-600" />
              <span>Filtros de Búsqueda</span>
            </div>
            <span className="text-sm text-brand-600 font-bold bg-brand-50 px-2 py-0.5 rounded-full border border-brand-100">
              {mostrarFiltros ? "Ocultar" : "Mostrar"}
            </span>
          </button>

          {mostrarFiltros && (
            <div className="p-4 border-t border-slate-100 space-y-3 bg-white">
              <div>
                <label className="block text-sm font-bold text-slate-450 uppercase mb-1">Ubicación</label>
                <select
                  value={filtroUbicacionId}
                  onChange={(e) => setFiltroUbicacionId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 h-10"
                >
                  <option value="">Todas las ubicaciones</option>
                  {ubicaciones.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-450 uppercase mb-1">Equipo</label>
                <select
                  value={filtroEquipoId}
                  onChange={(e) => setFiltroEquipoId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 h-10"
                >
                  <option value="">Todos los equipos</option>
                  {equiposFiltrados.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.codigo}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-450 uppercase mb-1">Fecha exacta</label>
                <input
                  type="date"
                  value={filtroFecha}
                  onChange={(e) => setFiltroFecha(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700 h-10 text-center"
                />
              </div>

              <button
                onClick={limpiarFiltros}
                disabled={!filtroUbicacionId && !filtroEquipoId && !filtroFecha}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-600 font-bold rounded-lg text-base flex items-center justify-center gap-1 cursor-pointer"
              >
                Limpiar Filtros
              </button>
            </div>
          )}
        </div>

        {/* Listado de intervenciones */}
        {cargando ? (
          <div className="flex flex-col items-center justify-center p-12 bg-white rounded-xl border border-slate-100">
            <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mb-3" />
            <span className="text-sm font-bold text-slate-400">Cargando historial...</span>
          </div>
        ) : historialFiltrado.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 bg-white border border-dashed border-slate-200 rounded-xl text-center space-y-2">
            <History size={32} className="text-slate-300" />
            <p className="text-sm font-bold text-slate-550">No se encontraron mantenimientos</p>
            <p className="text-xs text-slate-400">Pruebe limpiando o modificando los filtros superiores.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {historialFiltrado.map((m) => {
              const isExpanded = expandedId === m.id;
              return (
                <div
                  key={m.id}
                  className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden"
                >
                  {/* Fila principal */}
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : m.id)}
                    className="p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/50"
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-brand-50 text-brand-600 p-2 rounded-xl">
                        <Wrench size={18} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-800">Equipo: {m.equipo.codigo}</span>
                          <span className="bg-slate-100 text-slate-700 text-xs font-extrabold uppercase px-2 py-0.5 rounded">
                            {m.tipo}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 mt-1">
                          <span className="flex items-center gap-1">
                            <Calendar size={11} />
                            {new Date(m.fecha).toLocaleDateString()}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <User size={11} />
                            {m.usuario.user}
                          </span>
                        </div>
                      </div>
                    </div>
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </div>

                  {/* Detalle expandible */}
                  {isExpanded && (
                    <div className="bg-slate-50/60 border-t border-slate-100 p-4 space-y-3.5">
                      {m.observacionGeneral && (
                        <div className="bg-white p-3 rounded-lg border border-slate-100">
                          <span className="text-xs text-slate-450 block font-bold uppercase tracking-wider">
                            Comentario General
                          </span>
                          <p className="text-sm text-slate-700 mt-1 font-medium leading-relaxed">
                            {m.observacionGeneral}
                          </p>
                        </div>
                      )}

                      <div className="space-y-2">
                        <span className="text-xs text-slate-450 block font-bold uppercase tracking-wider">
                          Componentes Intervenidos ({m.detalles.length})
                        </span>
                        
                        <div className="space-y-2">
                          {m.detalles.map((d) => {
                            let badgeColor = "bg-brand-100 text-brand-700";
                            if (d.accion === "cambio") badgeColor = "bg-emerald-100 text-emerald-700";
                            if (d.accion === "limpieza") badgeColor = "bg-indigo-100 text-indigo-700";
                            if (d.accion === "reparacion") badgeColor = "bg-amber-100 text-amber-700";

                            return (
                              <div
                                key={d.id}
                                className="bg-white border border-slate-100 rounded-lg p-3 space-y-1.5 shadow-2xs"
                              >
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-slate-800">
                                    {d.pieza.nombre}
                                  </span>
                                  <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${badgeColor}`}>
                                    {d.accion}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-450">
                                  Código: <span className="font-semibold text-slate-500">{d.pieza.codigoParte}</span>
                                </div>
                                {d.observacion && (
                                  <div className="mt-1 text-xs bg-slate-50 p-1.5 rounded text-slate-600 italic">
                                    "{d.observacion}"
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
