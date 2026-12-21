"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  Search,
  Calendar,
  MapPin,
  X,
  ClipboardList,
  User,
  Eye,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import Impresion from "@/app/components/reportes/Impresion";
import { esFalla } from "@/lib/respuestas";
import PiezasFallaReporte, { type PiezaFallaReporte } from "@/app/components/despiece/PiezasFallaReporte";
import { DetalleCancelacion, EstadoJornada, MarcaIncompleta, MarcaNoAplica } from "@/app/components/jornada/EstadoJornada";

import Dialogo, { CuerpoDialogo, PieDialogo } from "@/app/components/Dialogo";
type Ubicacion = {
  id: number;
  nombre: string;
};

type TipoEquipo = {
  id: number;
  nombre: string;
};

type Jornada = {
  id: number;
  tiposEquipoIds?: number[];
  usuarioId: number;
  ubicacionId: number;
  fecha: string;
  horaInicio: string | null;
  horaFin: string | null;
  estado: string;
  observacionGeneral: string | null;
  motivoCancelacion?: string | null;
  canceladaPor?: { user: string } | null;
  usuario: {
    user: string;
  };
  ubicacion: {
    nombre: string;
  };
};

type RespuestaChecklist = {
  id: number;
  itemId: number;
  estado: string;
  observacion: string | null;
  item: {
    nombre: string;
    descripcion: string | null;
    tipo: string;
    critico: boolean;
  };
};

type InspeccionDetail = {
  id: number;
  equipoId: number;
  observacion: string | null;
  // false: borrador del autoguardado (jornada pausada o cancelada a medias)
  completa: boolean;
  // Equipo marcado «no aplica» en la jornada, con su motivo
  noAplica?: boolean;
  motivoNoAplica?: string | null;
  equipo: {
    codigo: string;
    serie: string | null;
    tipoEquipoId: number;
    modeloId: number | null;
    tipoEquipo: {
      nombre: string;
    };
    modelo: {
      nombre: string;
    };
  };
  respuestas: RespuestaChecklist[];
  piezasFalla?: PiezaFallaReporte[];
};

export default function ReportesPage() {
  const [jornadas, setJornadas] = useState<Jornada[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoEquipo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensajeError, setMensajeError] = useState("");

  // Filtros
  const [filtroUbicacion, setFiltroUbicacion] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("");
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("");

  // Detalle de Jornada Seleccionada
  const [jornadaSeleccionada, setJornadaSeleccionada] = useState<Jornada | null>(null);
  const [detallesInspecciones, setDetallesInspecciones] = useState<InspeccionDetail[]>([]);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [configAlertas, setConfigAlertas] = useState<any[]>([]);

  // Cargar datos al montar
  const cargarDatos = async () => {
    setCargando(true);
    setMensajeError("");
    try {
      // 1. Cargar todas las jornadas
      const resJor = await fetch("/api/jornadas");
      const dataJor = await resJor.json();
      setJornadas(dataJor || []);

      // 2. Cargar ubicaciones para los filtros
      const resUbi = await fetch("/api/ubicaciones");
      const dataUbi = await resUbi.json();
      setUbicaciones(dataUbi || []);

      const resTipos = await fetch("/api/tipos-equipo?activos=true");
      setTiposEquipo(resTipos.ok ? await resTipos.json() : []);

      // 3. Cargar configuraciones de alertas
      const resConf = await fetch("/api/alertas-config");
      const dataConf = await resConf.json();
      setConfigAlertas(dataConf || []);
    } catch {
      setMensajeError("Error al cargar el historial de jornadas.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargarDatos();
  }, []);

  // Cargar inspecciones detalladas para una jornada
  const verDetalleJornada = async (jornada: Jornada) => {
    setJornadaSeleccionada(jornada);
    setCargandoDetalle(true);
    setDetallesInspecciones([]);
    try {
      const res = await fetch(`/api/inspecciones?jornadaId=${jornada.id}`);
      if (!res.ok) throw new Error("Error al obtener los detalles");
      const data = await res.json();
      setDetallesInspecciones(data || []);
    } catch {
      alert("Error al cargar los detalles de la jornada seleccionada.");
      setJornadaSeleccionada(null);
    } finally {
      setCargandoDetalle(false);
    }
  };

  // Filtrado de Jornadas en el cliente
  const jornadasFiltradas = jornadas.filter((j) => {
    // Filtro por ubicación
    if (filtroUbicacion && String(j.ubicacionId) !== filtroUbicacion) {
      return false;
    }

    // Filtro por tipo de equipo inspeccionado
    if (filtroTipo && !j.tiposEquipoIds?.includes(Number(filtroTipo))) {
      return false;
    }

    // Fecha de la jornada en formato YYYY-MM-DD directamente de la cadena serializada
    const fechaJornada = j.fecha.split("T")[0];

    // Filtro fecha desde
    if (filtroFechaDesde && fechaJornada < filtroFechaDesde) {
      return false;
    }

    // Filtro fecha hasta
    if (filtroFechaHasta && fechaJornada > filtroFechaHasta) {
      return false;
    }

    return true;
  });

  // En el detalle, solo los equipos del tipo filtrado
  const inspeccionesVisibles = filtroTipo
    ? detallesInspecciones.filter((i) => String(i.equipo.tipoEquipoId) === filtroTipo)
    : detallesInspecciones;

  const limpiarFiltros = () => {
    setFiltroTipo("");
    setFiltroUbicacion("");
    setFiltroFechaDesde("");
    setFiltroFechaHasta("");
  };

  // Renderizador de badge de respuesta de checklist considerando lógica de criticidad y alertas personalizadas
  const renderBadgeRespuesta = (equipoId: number, itemId: number, estado: string, criticoPorDefecto: boolean) => {
    const est = estado.toLowerCase().trim();
    const config = configAlertas.find(c => c.equipoId === equipoId && c.itemId === itemId);

    const critico = config && config.valorFalla !== "ignorar" && config.valorFalla !== "ninguno" ? config.critico : criticoPorDefecto;
    const falla = esFalla(estado, criticoPorDefecto, config);

    if (falla) {
      return (
        <span className={`px-2 py-0.5 font-bold border rounded-lg text-xs flex items-center gap-1 w-fit ${
          critico
            ? "bg-red-50 text-red-700 border-red-200"
            : "bg-amber-50 text-amber-700 border-amber-200"
        }`}>
          <AlertCircle size={12} />
          {estado.toUpperCase() === "X" ? "✗" : estado.toUpperCase()}
        </span>
      );
    }

    // Si es "no_aplica" o "n/a"
    if (est === "no_aplica" || est === "n/a" || est === "na") {
      return (
        <span className="px-2 py-0.5 bg-slate-50 text-slate-400 font-bold border border-slate-200 rounded-lg text-xs w-fit">
          N/A
        </span>
      );
    }

    return (
      <span className="px-2 py-0.5 bg-green-50 text-green-700 font-bold border border-green-200 rounded-lg text-xs flex items-center gap-1 w-fit">
        <CheckCircle size={12} />
        {estado.toUpperCase() === "CHULO" ? "✓" : estado.toUpperCase()}
      </span>
    );
  };


  return (
    <div className="w-full space-y-6 max-w-7xl mx-auto sm:px-4 text-gray-900">
      
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="text-brand-600" size={32} />
            Historial de Inspecciones
          </h1>
          <p className="text-base text-gray-500 mt-1">
            Consulta y filtra el historial de jornadas de inspección y el estado de los equipos.
          </p>
        </div>

        <button
          onClick={cargarDatos}
          className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 bg-white hover:bg-gray-50 rounded-xl text-sm font-semibold shadow-sm transition-all"
        >
          <RefreshCw size={14} className={cargando ? "animate-spin" : ""} />
          <span>Actualizar</span>
        </button>
      </div>

      {mensajeError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-700">
          {mensajeError}
        </div>
      )}

      {/* Panel de Filtros */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <div>
          <label className="block text-sm font-bold text-gray-400 uppercase mb-1.5">Tipo de equipo</label>
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm font-semibold text-gray-700"
          >
            <option value="">Todos los tipos</option>
            {tiposEquipo.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-400 uppercase mb-1.5">Ubicación</label>
          <select
            value={filtroUbicacion}
            onChange={(e) => setFiltroUbicacion(e.target.value)}
            className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm font-semibold text-gray-700"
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
          <label className="block text-sm font-bold text-gray-400 uppercase mb-1.5">Desde</label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="date"
              value={filtroFechaDesde}
              onChange={(e) => setFiltroFechaDesde(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm font-semibold text-gray-700"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-400 uppercase mb-1.5">Hasta</label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="date"
              value={filtroFechaHasta}
              onChange={(e) => setFiltroFechaHasta(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm font-semibold text-gray-700"
            />
          </div>
        </div>

        <button
          onClick={limpiarFiltros}
          disabled={!filtroTipo && !filtroUbicacion && !filtroFechaDesde && !filtroFechaHasta}
          className="w-full py-2 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-gray-100 text-gray-600 font-bold rounded-xl transition-all text-sm flex items-center justify-center gap-1.5"
        >
          <X size={14} />
          <span>Limpiar Filtros</span>
        </button>
      </div>

      {/* Tabla Histórica */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Teléfono: tarjetas (la tabla queda desde 768 px) */}
        <ul className="md:hidden divide-y divide-gray-100">
          {cargando ? (
            <li className="px-4 py-10 text-center text-gray-400 text-sm font-medium">Cargando historial...</li>
          ) : jornadasFiltradas.length === 0 ? (
            <li className="px-4 py-10 text-center text-gray-400 text-sm font-medium">
              No se encontraron jornadas registradas con los filtros seleccionados.
            </li>
          ) : (
            jornadasFiltradas.map((j) => (
              <li key={j.id}>
                <button
                  type="button"
                  onClick={() => void verDetalleJornada(j)}
                  className="w-full px-4 py-3 text-left active:bg-brand-50/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-800">
                      {new Date(j.fecha).toLocaleDateString("es-ES", { timeZone: "UTC" })}
                      {j.horaInicio
                        ? ` - ${new Date(j.horaInicio).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                        : ""}
                    </span>
                    <span className="ml-auto shrink-0">
                      <EstadoJornada estado={j.estado} />
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-gray-800">
                    <MapPin size={14} className="shrink-0 text-brand-500" />
                    <span className="truncate">{j.ubicacion.nombre}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                    <User size={13} className="shrink-0 text-gray-400" />
                    {j.usuario.user}
                    <span className="ml-auto inline-flex items-center gap-1 text-brand-600">
                      <Eye size={14} /> Ver
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500 line-clamp-2">
                    {j.observacionGeneral ||
                      (j.estado === "cancelada" && j.motivoCancelacion ? `Motivo: ${j.motivoCancelacion}` : "Sin comentarios")}
                  </p>
                </button>
              </li>
            ))
          )}
        </ul>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 border-b border-gray-100">
                <th className="px-6 py-4 text-sm font-semibold text-gray-500 uppercase tracking-wider">Fecha / Hora</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-500 uppercase tracking-wider">Ubicación</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-500 uppercase tracking-wider">Operador</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-500 uppercase tracking-wider">Estado</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-500 uppercase tracking-wider">Observaciones Generales</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-500 uppercase tracking-wider text-right">Detalle</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {cargando ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 text-sm font-medium">
                    Cargando historial...
                  </td>
                </tr>
              ) : jornadasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 text-sm font-medium">
                    No se encontraron jornadas registradas con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                jornadasFiltradas.map((j) => (
                  <tr key={j.id} className="hover:bg-brand-50/20 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-gray-800">
                      {new Date(j.fecha).toLocaleDateString('es-ES', { timeZone: 'UTC' })} {j.horaInicio ? `- ${new Date(j.horaInicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ""}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-gray-800">
                        <MapPin size={14} className="text-brand-500" />
                        {j.ubicacion.nombre}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-700">
                        <User size={14} className="text-gray-400" />
                        {j.usuario.user}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <EstadoJornada estado={j.estado} />
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate">
                      {j.observacionGeneral ||
                        (j.estado === "cancelada" && j.motivoCancelacion ? `Motivo: ${j.motivoCancelacion}` : "Sin comentarios")}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => void verDetalleJornada(j)}
                        className="p-1.5 hover:bg-brand-50 text-brand-600 rounded-lg transition-all inline-flex items-center gap-1 text-sm font-bold"
                        title="Ver detalle de inspección"
                      >
                        <Eye size={16} />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DETALLADO DE INSPECCIÓN */}
      {jornadaSeleccionada && (
        <Dialogo
          ancho="4xl"
          titulo={
            <>
              <span className="block w-fit text-[10px] font-bold text-brand-600 bg-brand-50 border border-brand-100 px-2 py-0.5 rounded-md uppercase tracking-wider">
                Reporte de Recorrido
              </span>
              <span className="mt-1 block">Detalle Jornada #{jornadaSeleccionada.id}</span>
            </>
          }
          onCerrar={() => setJornadaSeleccionada(null)}
          acciones={
            // Como el Excel: solo las inspecciones completas
            <Impresion jornada={jornadaSeleccionada} detalles={detallesInspecciones.filter((d) => d.completa)} />
          }
        >
            <CuerpoDialogo className="px-4 pb-6 sm:px-6 space-y-6">

              {/* Tarjeta de Resumen de Jornada */}
              <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3 mt-6">
                <div className="grid grid-cols-2 md:grid-cols-12 gap-3">
                  <div className="col-span-2 md:col-span-4">
                    <span className="text-xs font-bold text-gray-400 uppercase">Ubicación</span>
                    <p className="text-sm font-bold text-gray-800">{jornadaSeleccionada.ubicacion.nombre}</p>
                  </div>
                  <div className="col-span-1 md:col-span-2">
                    <span className="text-xs font-bold text-gray-400 uppercase">Operador</span>
                    <p className="text-sm font-semibold text-gray-700">{jornadaSeleccionada.usuario.user}</p>
                  </div>
                  <div className="col-span-1 md:col-span-2">
                    <span className="text-xs font-bold text-gray-400 uppercase">Fecha</span>
                    <p className="text-sm font-semibold text-gray-700">
                      {new Date(jornadaSeleccionada.fecha).toLocaleDateString('es-ES', { timeZone: 'UTC' })}
                    </p>
                  </div>
                  <div className="col-span-1 md:col-span-2">
                    <span className="text-xs font-bold text-gray-400 uppercase">Hora Inicio</span>
                    <p className="text-sm font-semibold text-gray-700">
                      {jornadaSeleccionada.horaInicio
                        ? new Date(jornadaSeleccionada.horaInicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                        : "---"}
                    </p>
                  </div>
                  <div className="col-span-1 md:col-span-2">
                    <span className="text-xs font-bold text-gray-400 uppercase">Hora Fin</span>
                    <p className="text-sm font-semibold text-gray-700">
                      {jornadaSeleccionada.horaFin
                        ? new Date(jornadaSeleccionada.horaFin).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                        : "---"}
                    </p>
                  </div>
                </div>

                {jornadaSeleccionada.observacionGeneral && (
                  <div className="border-t border-gray-200/60 pt-2.5">
                    <span className="text-xs font-bold text-gray-400 uppercase">Observación General de Jornada</span>
                    <p className="text-sm text-gray-600 whitespace-pre-wrap leading-relaxed mt-0.5">
                      {jornadaSeleccionada.observacionGeneral}
                    </p>
                  </div>
                )}
                <DetalleCancelacion jornada={jornadaSeleccionada} />
              </div>

              {/* Listado de Equipos e Inspecciones */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                  Equipos Inspeccionados (
                  {filtroTipo
                    ? `${inspeccionesVisibles.length} de ${detallesInspecciones.length}`
                    : detallesInspecciones.length}
                  )
                </h4>

                {cargandoDetalle ? (
                  <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                    <RefreshCw size={24} className="animate-spin text-brand-500 mb-2" />
                    <p className="text-xs font-medium">Cargando detalles...</p>
                  </div>
                ) : inspeccionesVisibles.length === 0 ? (
                  <p className="text-xs text-gray-400 italic text-center py-6">
                    No se registraron equipos en esta jornada.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {inspeccionesVisibles.map((insp) => (
                      <div key={insp.id} className="bg-white rounded-xl border border-gray-100 shadow-sm">
                        
                        {/* Cabecera Equipo */}
                        <div className="sticky top-0 z-10 bg-brand-50/95 backdrop-blur-sm px-4 py-2.5 border-b border-gray-50 rounded-t-xl flex items-center justify-between gap-2">
                          <div>
                            <span className="text-xs font-bold text-brand-600 bg-brand-50 border border-brand-100 px-1.5 py-0.5 rounded mr-2 uppercase">
                              {insp.equipo.modelo.nombre}
                            </span>
                            <span className="font-extrabold text-base text-gray-900">{insp.equipo.codigo}</span>
                            <span className="ml-2 text-xs font-medium text-gray-500">{insp.equipo.tipoEquipo?.nombre}</span>
                            {insp.noAplica ? (
                              <span className="ml-2"><MarcaNoAplica motivo={insp.motivoNoAplica} /></span>
                            ) : (
                              !insp.completa && <span className="ml-2"><MarcaIncompleta /></span>
                            )}
                          </div>
                          {insp.equipo.serie && (
                            <span className="text-xs font-semibold text-gray-500">
                              S/N: {insp.equipo.serie}
                            </span>
                          )}
                        </div>

                        {/* Respuestas del Checklist */}
                        <div className="p-4 space-y-3">
                          
                          {insp.respuestas.length === 0 ? (
                            <p className="text-xs text-gray-400 italic">No hay respuestas registradas.</p>
                          ) : (
                            <div className="divide-y divide-gray-50 space-y-2.5">
                              {insp.respuestas.map((resp) => (
                                <div key={resp.id} className="flex flex-col md:flex-row md:items-center justify-between pt-2.5 first:pt-0 gap-2">
                                  <div className="min-w-0 flex-1">
                                    <span className="font-bold text-base text-gray-800 block">{resp.item.nombre}</span>
                                    {resp.item.descripcion && (
                                      <span className="text-xs text-gray-400 block">{resp.item.descripcion}</span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    {renderBadgeRespuesta(insp.equipoId, resp.itemId, resp.estado, resp.item.critico)}
                                    {resp.observacion && (
                                      <div className="flex items-center gap-1 text-xs text-gray-500 bg-gray-50 px-2 py-0.5 rounded border border-gray-100 max-w-xs truncate" title={resp.observacion}>
                                        <MessageSquare size={12} className="text-gray-400 shrink-0" />
                                        <span>{resp.observacion}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Piezas con falla sobre el plano del modelo */}
                          <PiezasFallaReporte
                            modeloId={insp.equipo.modeloId}
                            fallas={insp.piezasFalla ?? []}
                            nombreItem={(itemId) => insp.respuestas.find((r) => r.itemId === itemId)?.item.nombre}
                          />

                          {/* Notas particulares del Equipo */}
                          {insp.observacion && (
                            <div className="border-t border-gray-50 pt-2.5 mt-2 bg-amber-50/10 p-2 rounded-lg border border-amber-100/50">
                              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">Notas del Equipo</span>
                              <p className="text-sm text-gray-600 mt-0.5 leading-normal whitespace-pre-wrap">{insp.observacion}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CuerpoDialogo>

            <PieDialogo>
              <button
                onClick={() => setJornadaSeleccionada(null)}
                className="px-5 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                Cerrar Reporte
              </button>
            </PieDialogo>
        </Dialogo>
      )}
    </div>
  );
}
