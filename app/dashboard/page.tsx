"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  Activity,
  History,
  AlertOctagon,
  RefreshCw,
  MapPin,
  User,
  Clock,
  CheckCircle,
  Wrench,
  Search,
  Laptop
} from "lucide-react";
import { BRAND } from "@/lib/brand";

type KPI = {
  totalEquipos: number;
  saludables: number;
  enFalla: number;
  sinInspeccionar: number;
  jornadasHoy: number;
  indiceSalud: number;
  totalUbicaciones: number;
  totalModelos: number;
  piezasVencidas?: number;
};

type ItemFallido = {
  nombre: string;
  critico: boolean;
  estado: string;
  observacion: string | null;
  personalizado?: boolean;
};

type EquipoProblema = {
  id: number;
  codigo: string;
  tipoEquipo: string;
  modelo: string;
  ubicacion: string;
  fecha: string;
  inspector: string;
  observacion: string | null;
  itemsFallidos: ItemFallido[];
};

type FallaComun = {
  nombre: string;
  cantidad: number;
};

type JornadaReciente = {
  id: number;
  fecha: string;
  horaInicio: string | null;
  horaFin: string | null;
  estado: string;
  operador: string;
  ubicacion: string;
  equiposInspeccionados: number;
  fallasDetectadas: number;
};

type StatsData = {
  kpi: KPI;
  equiposConProblemas: EquipoProblema[];
  fallasComunes: FallaComun[];
  ultimasJornadas: JornadaReciente[];
  tiposEquipo: { id: number; nombre: string }[];
};

export default function DashboardPage() {
  const [data, setData] = useState<StatsData | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [filtroBuscador, setFiltroBuscador] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");

  const cargarEstadisticas = async (tipoEquipoId = filtroTipo) => {
    setCargando(true);
    setError("");
    try {
      const query = tipoEquipoId ? `?tipoEquipoId=${tipoEquipoId}` : "";
      const res = await fetch(`/api/dashboard/stats${query}`);
      if (!res.ok) throw new Error("Error al obtener las estadísticas.");
      const stats = await res.json();
      setData(stats);
    } catch (err: any) {
      setError(err.message || "Error al conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargarEstadisticas();
  }, []);

  if (cargando) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] text-slate-400">
        <RefreshCw size={36} className="animate-spin text-brand-500 mb-3" />
        <p className="text-sm font-semibold tracking-wide">Cargando tablero de control...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <AlertTriangle size={48} className="text-amber-500 mb-3" />
        <h3 className="text-lg font-black text-slate-800">No se pudo cargar el Dashboard</h3>
        <p className="text-sm text-slate-500 mt-1 max-w-md">{error || "Inténtalo de nuevo."}</p>
        <button
          onClick={() => void cargarEstadisticas()}
          className="mt-4 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all"
        >
          Reintentar Carga
        </button>
      </div>
    );
  }

  const { kpi, equiposConProblemas, fallasComunes, ultimasJornadas, tiposEquipo = [] } = data;

  // Filtrar los equipos con problemas
  const problemasFiltrados = equiposConProblemas.filter((c) =>
    c.codigo.toLowerCase().includes(filtroBuscador.toLowerCase()) ||
    c.ubicacion.toLowerCase().includes(filtroBuscador.toLowerCase()) ||
    c.tipoEquipo.toLowerCase().includes(filtroBuscador.toLowerCase()) ||
    c.itemsFallidos.some((i) => i.nombre.toLowerCase().includes(filtroBuscador.toLowerCase()))
  );

  // Colores dinámicos para el Donut Chart
  const totalConInspeccion = kpi.saludables + kpi.enFalla;
  const pctSaludables = totalConInspeccion > 0 ? (kpi.saludables / totalConInspeccion) * 100 : 100;
  const pctEnFalla = totalConInspeccion > 0 ? (kpi.enFalla / totalConInspeccion) * 100 : 0;

  // Parámetros para Donut Chart SVG (Circunferencia = 2 * PI * r = 2 * 3.1416 * 40 = 251.2)
  const radius = 40;
  const strokeDasharray = 251.2;
  const offsetSaludables = strokeDasharray - (pctSaludables / 100) * strokeDasharray;

  return (
    <div className="space-y-6 pb-10">
      
      {/* Encabezado Principal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-brand-50 text-brand-600 border border-brand-100 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md tracking-wider">
              Control Operativo
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-800 mt-1 tracking-tight">
            Dashboard de Monitoreo {BRAND.nombre}
          </h1>
          <p className="text-slate-500 text-xs mt-0.5">
            Información operativa en tiempo real para la toma de decisiones inmediatas.
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          {tiposEquipo.length > 0 && (
            <select
              value={filtroTipo}
              onChange={(e) => {
                setFiltroTipo(e.target.value);
                void cargarEstadisticas(e.target.value);
              }}
              aria-label="Filtrar por tipo de equipo"
              className="px-3 py-2 bg-white text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-xs focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="">Todos los tipos de equipo</option>
              {tiposEquipo.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => void cargarEstadisticas()}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-all"
          >
            <RefreshCw size={14} className="text-slate-400" />
            <span>Actualizar Datos</span>
          </button>
        </div>
      </div>

      {/* Alerta de piezas vencidas */}
      {kpi.piezasVencidas !== undefined && kpi.piezasVencidas > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-4 shadow-sm animate-pulse-subtle">
          <div className="flex items-center gap-3">
            <div className="bg-amber-100 text-amber-750 p-2.5 rounded-xl shrink-0">
              <Wrench size={18} className="text-amber-800" />
            </div>
            <div>
              <h4 className="text-xs font-black text-amber-900">Alerta de Mantenimiento Preventivo</h4>
              <p className="text-[11px] text-amber-700 font-medium mt-0.5">
                Se han detectado {kpi.piezasVencidas} piezas que superaron su tiempo de duración recomendado.
              </p>
            </div>
          </div>
          <a
            href="/mantenimiento"
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[10px] font-extrabold transition-all shadow-md shrink-0 text-center"
          >
            Gestionar Mantenimiento
          </a>
        </div>
      )}

      {/* Fila de Tarjetas KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* KPI 1: Salud Global */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs flex items-center gap-4 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-full translate-x-6 -translate-y-6 group-hover:scale-110 transition-transform duration-300 -z-0" />
          <div className="bg-emerald-100 text-emerald-600 p-3 rounded-xl shrink-0 z-10">
            <ShieldCheck size={24} />
          </div>
          <div className="z-10 min-w-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Salud de Equipos</span>
            <span className="text-2xl font-black text-slate-800 block mt-0.5">{kpi.indiceSalud}%</span>
            <span className="text-[10px] font-medium text-emerald-600 block mt-0.5">
              {kpi.saludables} de {totalConInspeccion} operativos
            </span>
          </div>
        </div>

        {/* KPI 2: Equipos en Falla */}
        <div className={`bg-white rounded-2xl border border-slate-100 p-5 shadow-xs flex items-center gap-4 relative overflow-hidden group`}>
          <div className={`absolute top-0 right-0 w-24 h-24 bg-rose-50 rounded-full translate-x-6 -translate-y-6 group-hover:scale-110 transition-transform duration-300 -z-0`} />
          <div className={`p-3 rounded-xl shrink-0 z-10 ${kpi.enFalla > 0 ? "bg-rose-100 text-rose-600 animate-pulse" : "bg-slate-100 text-slate-400"}`}>
            <AlertTriangle size={24} />
          </div>
          <div className="z-10 min-w-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Equipos en Falla</span>
            <span className={`text-2xl font-black block mt-0.5 ${kpi.enFalla > 0 ? "text-rose-600" : "text-slate-800"}`}>
              {kpi.enFalla}
            </span>
            <span className="text-[10px] font-medium text-slate-500 block mt-0.5">
              Requieren atención urgente
            </span>
          </div>
        </div>

        {/* KPI 3: Recorridos Hoy */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs flex items-center gap-4 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-brand-50 rounded-full translate-x-6 -translate-y-6 group-hover:scale-110 transition-transform duration-300 -z-0" />
          <div className="bg-brand-100 text-brand-600 p-3 rounded-xl shrink-0 z-10">
            <Activity size={24} />
          </div>
          <div className="z-10 min-w-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Jornadas Hoy</span>
            <span className="text-2xl font-black text-slate-800 block mt-0.5">{kpi.jornadasHoy}</span>
            <span className="text-[10px] font-medium text-brand-600 block mt-0.5">
              Inspecciones de campo hoy
            </span>
          </div>
        </div>

        {/* KPI 4: Total Equipos */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs flex items-center gap-4 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-slate-50 rounded-full translate-x-6 -translate-y-6 group-hover:scale-110 transition-transform duration-300 -z-0" />
          <div className="bg-slate-100 text-slate-600 p-3 rounded-xl shrink-0 z-10">
            <Laptop size={24} />
          </div>
          <div className="z-10 min-w-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Equipos</span>
            <span className="text-2xl font-black text-slate-800 block mt-0.5">{kpi.totalEquipos}</span>
            <span className="text-[10px] font-medium text-slate-500 block mt-0.5">
              {kpi.totalUbicaciones} áreas registradas
            </span>
          </div>
        </div>

      </div>

      {/* Fila de Gráficos (SVG Personalizados de Alta Calidad) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Gráfico 1: Estado de Equipos (Donut Chart) */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs lg:col-span-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-800 tracking-tight">Distribución de Estado</h3>
            <p className="text-[11px] text-slate-400">Porcentaje operativo contra fallas activas.</p>
          </div>
          
          <div className="my-6 flex items-center justify-center relative">
            <svg width="150" height="150" viewBox="0 0 100 100" className="-rotate-90">
              {/* Círculo base (gris) */}
              <circle cx="55" cy="50" r={radius} fill="transparent" stroke="#f1f5f9" strokeWidth="11" />
              {/* Segmento Saludables (verde) */}
              <circle
                cx="55"
                cy="50"
                r={radius}
                fill="transparent"
                stroke="#10b981"
                strokeWidth="11"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={offsetSaludables}
                strokeLinecap="round"
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-xl font-black text-slate-800">{kpi.indiceSalud}%</span>
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Salud</span>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-50 pt-3">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-emerald-500 rounded-full" />
                <span className="text-slate-600 font-semibold">Saludables</span>
              </div>
              <span className="font-extrabold text-slate-800">{kpi.saludables} equipos ({Math.round(pctSaludables)}%)</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 bg-rose-500 rounded-full" />
                <span className="text-slate-600 font-semibold">En Falla</span>
              </div>
              <span className="font-extrabold text-slate-800">{kpi.enFalla} equipos ({Math.round(pctEnFalla)}%)</span>
            </div>
            {kpi.sinInspeccionar > 0 && (
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 bg-slate-300 rounded-full" />
                  <span className="text-slate-600 font-semibold">Sin Inspeccionar</span>
                </div>
                <span className="font-extrabold text-slate-800">{kpi.sinInspeccionar} equipos</span>
              </div>
            )}
          </div>
        </div>

        {/* Gráfico 2: Fallas Más Comunes (Bar Chart) */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs lg:col-span-8 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-black text-slate-800 tracking-tight">Fallas más Frecuentes</h3>
            <p className="text-[11px] text-slate-400">Los ítems del checklist que presentan más fallas activas.</p>
          </div>

          {fallasComunes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-slate-400">
              <CheckCircle size={32} className="text-emerald-500 mb-2" />
              <p className="text-xs font-semibold">No se registran fallas actualmente.</p>
              <p className="text-[10px] text-slate-400">¡Todos los equipos inspeccionados están saludables!</p>
            </div>
          ) : (
            <div className="my-4 space-y-3.5 flex-1 flex flex-col justify-center">
              {fallasComunes.map((f, idx) => {
                const maxFallas = fallasComunes[0]?.cantidad || 1;
                const porcentajeBarra = (f.cantidad / maxFallas) * 100;
                
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700 truncate max-w-[250px] md:max-w-md">{f.nombre}</span>
                      <span className="text-rose-600 font-bold shrink-0">{f.cantidad} {f.cantidad === 1 ? "falla" : "fallas"}</span>
                    </div>
                    <div className="w-full bg-slate-50 h-3 rounded-lg overflow-hidden border border-slate-100">
                      <div
                        className="bg-rose-500 h-full rounded-lg transition-all duration-500"
                        style={{ width: `${porcentajeBarra}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-50 pt-3 text-[10px] text-slate-400 italic">
            * Muestra las fallas detectadas en la última inspección de cada equipo.
          </div>
        </div>

      </div>

      {/* Fila Inferior: Lista de Equipos en Falla y Recorridos Recientes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        
        {/* LADO IZQUIERDO: Equipos en Falla (8 columnas) */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs xl:col-span-8 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-50">
            <div>
              <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-1.5">
                <AlertOctagon size={16} className="text-rose-500" />
                <span>Equipos Reportados en Falla ({problemasFiltrados.length})</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Equipos con novedades negativas activas.</p>
            </div>
            
            {/* Buscador Rápido */}
            <div className="relative w-full sm:w-60">
              <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 text-slate-400">
                <Search size={14} />
              </span>
              <input
                type="text"
                value={filtroBuscador}
                onChange={(e) => setFiltroBuscador(e.target.value)}
                placeholder="Buscar equipo o falla..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-brand-500 focus:outline-hidden transition-all placeholder:text-slate-400"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[450px] divide-y divide-slate-50 no-scrollbar">
            {problemasFiltrados.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                <CheckCircle size={36} className="text-emerald-500 mb-2" />
                <p className="text-xs font-semibold">Sin novedades que reportar.</p>
                <p className="text-[10px] text-slate-400">No hay equipos que coincidan con la búsqueda.</p>
              </div>
            ) : (
              problemasFiltrados.map((equipo) => (
                <div key={equipo.id} className="py-4 first:pt-3.5 last:pb-2.5 space-y-3">
                  
                  {/* Fila Encabezado Equipo */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-black text-slate-900 tracking-tight">{equipo.codigo}</span>
                      <span className="bg-slate-100 text-slate-600 text-[9px] font-bold px-1.5 py-0.5 rounded">
                        {equipo.tipoEquipo} · {equipo.modelo}
                      </span>
                      <span className="bg-amber-55/15 text-amber-700 border border-amber-200/40 text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                        <MapPin size={9} />
                        <span>{equipo.ubicacion}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-slate-400 font-semibold">
                      <span className="flex items-center gap-1">
                        <User size={12} />
                        <span>{equipo.inspector}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        <span>{new Date(equipo.fecha).toLocaleDateString('es-ES', { timeZone: 'UTC' })}</span>
                      </span>
                    </div>
                  </div>

                  {/* Listado de fallas individuales de este equipo */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {equipo.itemsFallidos.map((item: any, iIdx: number) => (
                      <div key={iIdx} className="bg-rose-50/50 border border-rose-100/60 rounded-xl p-2.5 flex items-start gap-2">
                        <Wrench size={14} className="text-rose-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-800 truncate block">{item.nombre}</span>
                            {item.critico && (
                              <span className="bg-rose-100 text-rose-700 text-[8px] font-bold px-1 rounded uppercase tracking-wider">
                                Crítico
                              </span>
                            )}
                            {item.personalizado && (
                              <span className="bg-brand-100 text-brand-700 text-[8px] font-bold px-1 rounded uppercase tracking-wider" title="Evaluado mediante regla de alerta personalizada">
                                Regla Especial
                              </span>
                            )}
                          </div>
                          {item.observacion && (
                            <p className="text-[10px] text-rose-600/90 italic mt-0.5 leading-relaxed truncate">
                              "{item.observacion}"
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Observación General de Inspección si existe */}
                  {equipo.observacion && (
                    <div className="bg-slate-50 rounded-xl p-2.5 text-xs text-slate-600 border border-slate-100/40 leading-relaxed">
                      <span className="font-bold text-slate-700">Nota general del equipo:</span> {equipo.observacion}
                    </div>
                  )}

                </div>
              ))
            )}
          </div>
        </div>

        {/* LADO DERECHO: Últimas Inspecciones (4 columnas) */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs xl:col-span-4 flex flex-col justify-between">
          <div className="pb-4 border-b border-slate-50">
            <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-1.5">
              <History size={16} className="text-brand-500" />
              <span>Jornadas Recientes</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Últimos recorridos registrados en planta.</p>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[450px] divide-y divide-slate-50 pr-0.5 no-scrollbar my-2">
            {ultimasJornadas.length === 0 ? (
              <p className="text-xs text-slate-400 italic text-center py-10">No hay jornadas registradas.</p>
            ) : (
              ultimasJornadas.map((j) => (
                <div key={j.id} className="py-3 first:pt-1 last:pb-1 space-y-2">
                  
                  {/* Fila Info */}
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-extrabold text-slate-800 truncate max-w-[170px]">{j.ubicacion}</span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
                      j.estado === "completada" 
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                        : "bg-amber-50 text-amber-700 border border-amber-100"
                    }`}>
                      {j.estado.toUpperCase()}
                    </span>
                  </div>

                  {/* Operador y Equipos */}
                  <div className="flex justify-between items-center text-[10px] text-slate-500 font-semibold">
                    <div className="flex items-center gap-1">
                      <User size={11} className="text-slate-400" />
                      <span>{j.operador}</span>
                    </div>
                    <span>{j.equiposInspeccionados} equipos</span>
                  </div>

                  {/* Hora y Fallas */}
                  <div className="flex justify-between items-center text-[10px]">
                    <span className="text-slate-400 font-medium">
                      {new Date(j.fecha).toLocaleDateString('es-ES', { timeZone: 'UTC' })} &bull; {j.horaFin ? new Date(j.horaFin).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "---"}
                    </span>
                    {j.fallasDetectadas > 0 ? (
                      <span className="text-rose-600 font-bold bg-rose-50 px-1.5 py-0.5 rounded-sm flex items-center gap-0.5">
                        <AlertTriangle size={10} />
                        <span>{j.fallasDetectadas} fallidos</span>
                      </span>
                    ) : (
                      <span className="text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded-sm">
                        OK
                      </span>
                    )}
                  </div>

                </div>
              ))
            )}
          </div>

          <div className="border-t border-slate-50 pt-3 flex justify-center">
            <a
              href="/reportes"
              className="text-xs font-bold text-brand-600 hover:text-brand-700 transition-colors flex items-center gap-1"
            >
              <span>Ver todo el historial</span>
              <span>&rarr;</span>
            </a>
          </div>
        </div>

      </div>

    </div>
  );
}