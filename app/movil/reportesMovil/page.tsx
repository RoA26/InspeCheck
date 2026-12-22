"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Search,
  Calendar,
  MapPin,
  X,
  User,
  Eye,
  CheckCircle,
  AlertCircle,
  MessageSquare,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowLeft,
  Home,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import Impresion from "@/app/components/reportes/Impresion";
import PiezasFallaReporte, { type PiezaFallaReporte } from "@/app/components/despiece/PiezasFallaReporte";
import { DetalleCancelacion, EstadoJornada, MarcaIncompleta, MarcaNoAplica } from "@/app/components/jornada/EstadoJornada";
import { esFalla } from "@/lib/respuestas";

type Ubicacion = {
  id: number;
  nombre: string;
};

type Jornada = {
  id: number;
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
    modeloId: number | null;
    modelo: {
      nombre: string;
    };
  };
  respuestas: RespuestaChecklist[];
  piezasFalla?: PiezaFallaReporte[];
};

export default function ReportesMovilPage() {
  const router = useRouter();
  const authId = useAuthStore((state) => state.id);

  const [jornadas, setJornadas] = useState<Jornada[]>([]);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensajeError, setMensajeError] = useState("");

  // Filtros
  const [filtroUbicacion, setFiltroUbicacion] = useState("");
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("");
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  // Detalle de Jornada Seleccionada
  const [jornadaSeleccionada, setJornadaSeleccionada] =
    useState<Jornada | null>(null);
  const [detallesInspecciones, setDetallesInspecciones] = useState<
    InspeccionDetail[]
  >([]);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [configAlertas, setConfigAlertas] = useState<any[]>([]);

  const cargarDatos = async () => {
    setCargando(true);
    setMensajeError("");
    try {
      const resJor = await fetch("/api/jornadas");
      const dataJor = await resJor.json();
      setJornadas(dataJor || []);

      const resUbi = await fetch("/api/ubicaciones");
      const dataUbi = await resUbi.json();
      setUbicaciones(dataUbi || []);

      const resConf = await fetch("/api/alertas-config");
      const dataConf = await resConf.json();
      setConfigAlertas(dataConf || []);
    } catch {
      setMensajeError("Error al cargar el historial.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (!authId) {
      router.push("/login");
      return;
    }
    void cargarDatos();
  }, [authId, router]);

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
      alert("Error al cargar los detalles.");
      setJornadaSeleccionada(null);
    } finally {
      setCargandoDetalle(false);
    }
  };

  const jornadasFiltradas = jornadas.filter((j) => {
    if (filtroUbicacion && String(j.ubicacionId) !== filtroUbicacion) {
      return false;
    }
    // Fecha de la jornada en formato UTC (evitando desplazamientos de zona horaria)
    const d = new Date(j.fecha);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    const fechaJornada = `${year}-${month}-${day}`;

    if (filtroFechaDesde && fechaJornada < filtroFechaDesde) {
      return false;
    }
    if (filtroFechaHasta && fechaJornada > filtroFechaHasta) {
      return false;
    }
    return true;
  });

  const limpiarFiltros = () => {
    setFiltroUbicacion("");
    setFiltroFechaDesde("");
    setFiltroFechaHasta("");
  };

  const renderBadgeRespuesta = (
    equipoId: number,
    itemId: number,
    estado: string,
    criticoPorDefecto: boolean,
  ) => {
    const est = estado.toLowerCase().trim();
    const config = configAlertas.find(
      (c) => c.equipoId === equipoId && c.itemId === itemId,
    );

    const critico = config && config.valorFalla !== "ignorar" && config.valorFalla !== "ninguno" ? config.critico : criticoPorDefecto;
    const falla = esFalla(estado, criticoPorDefecto, config);

    if (falla) {
      return (
        <span
          className={`px-2 py-0.5 font-bold border rounded-lg text-xs flex items-center gap-1 w-fit ${
            critico
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-amber-50 text-amber-700 border-amber-200"
          }`}
        >
          <AlertCircle size={10} />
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
        <CheckCircle size={10} />
        {estado.toUpperCase() === "CHULO" ? "✓" : estado.toUpperCase()}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      {/* Header móvil */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between shadow-xs">
        <button
          onClick={() => {
            if (jornadaSeleccionada) {
              setJornadaSeleccionada(null);
            } else {
              router.push("/movil/homeMovil");
            }
          }}
          className="flex items-center gap-1 text-slate-600 font-bold text-base"
        >
          <ChevronLeft size={18} />
          <span>Atrás</span>
        </button>

        <span className="text-lg font-extrabold text-slate-900">
          {jornadaSeleccionada
            ? `Detalle Jornada #${jornadaSeleccionada.id}`
            : "Historial de Inspecciones"}
        </span>

        {!jornadaSeleccionada ? (
          <button
            onClick={cargarDatos}
            className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600"
            title="Actualizar"
          >
            <RefreshCw size={18} className={cargando ? "animate-spin" : ""} />
          </button>
        ) : (
          <button
            onClick={() => router.push("/movil/homeMovil")}
            className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600"
            title="Inicio"
          >
            <Home size={20} />
          </button>
        )}
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 p-4 max-w-md mx-auto w-full space-y-4">
        {mensajeError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-base text-red-700">
            {mensajeError}
          </div>
        )}

        {!jornadaSeleccionada ? (
          <>
            {/* Panel de Filtros Colapsable */}
            <div className="bg-white rounded-xl border border-slate-100 shadow-xs overflow-hidden">
              <button
                onClick={() => setMostrarFiltros(!mostrarFiltros)}
                className="w-full px-4 py-3.5 flex items-center justify-between font-bold text-base text-slate-700 bg-slate-50/50 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <Filter size={16} className="text-brand-600" />
                  <span>Filtros de Búsqueda</span>
                </div>
                <span className="text-sm text-brand-600 font-bold bg-brand-50 px-2 py-0.5 rounded-full border border-brand-100">
                  {mostrarFiltros ? "Ocultar" : "Mostrar"}
                </span>
              </button>

              {mostrarFiltros && (
                <div className="p-4 border-t border-slate-100 space-y-3 bg-white">
                  <div>
                    <label className="block text-sm font-bold text-slate-450 uppercase mb-1">
                      Ubicación
                    </label>
                    <select
                      value={filtroUbicacion}
                      onChange={(e) => setFiltroUbicacion(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm font-semibold text-slate-700"
                    >
                      <option value="">Todas las ubicaciones</option>
                      {ubicaciones.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-sm font-bold text-slate-450 uppercase mb-1">
                        Desde
                      </label>
                      <input
                        type="date"
                        value={filtroFechaDesde}
                        onChange={(e) => setFiltroFechaDesde(e.target.value)}
                        className="text-center w-full py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-xs font-semibold text-slate-700"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-450 uppercase mb-1">
                        Hasta
                      </label>
                      <input
                        type="date"
                        value={filtroFechaHasta}
                        onChange={(e) => setFiltroFechaHasta(e.target.value)}
                        className="text-center w-full py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-xs font-semibold text-slate-700"
                      />
                    </div>
                  </div>

                  <button
                    onClick={limpiarFiltros}
                    disabled={
                      !filtroUbicacion && !filtroFechaDesde && !filtroFechaHasta
                    }
                    className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-600 font-bold rounded-lg text-base flex items-center justify-center gap-1"
                  >
                    <X size={14} />
                    <span>Limpiar Filtros</span>
                  </button>
                </div>
              )}
            </div>

            {/* Listado de Jornadas (Cards Móviles) */}
            <div className="space-y-3">
              {cargando ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                  <RefreshCw
                    size={24}
                    className="animate-spin text-brand-500 mb-2"
                  />
                  <p className="text-base font-semibold">
                    Cargando historial...
                  </p>
                </div>
              ) : jornadasFiltradas.length === 0 ? (
                <p className="text-base text-slate-400 italic text-center py-12 bg-white rounded-xl border border-slate-100">
                  No se encontraron jornadas registradas.
                </p>
              ) : (
                jornadasFiltradas.map((j) => (
                  <div
                    key={j.id}
                    onClick={() => void verDetalleJornada(j)}
                    className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs hover:border-brand-200 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-brand-600 bg-brand-50 border border-brand-100 px-1.5 py-0.5 rounded uppercase leading-none">
                          Jornada #{j.id}
                        </span>
                        <EstadoJornada estado={j.estado} className="leading-none" />
                      </div>

                      <div className="flex items-center gap-1.5 text-base font-extrabold text-slate-800">
                        <MapPin size={14} className="text-brand-500 shrink-0" />
                        <span className="truncate">{j.ubicacion.nombre}</span>
                      </div>

                      <div className="flex items-center gap-4 text-sm text-slate-450 font-medium">
                        <span className="flex items-center gap-1">
                          <Calendar size={12} />
                          {new Date(j.fecha).toLocaleDateString("es-ES", {
                            timeZone: "UTC",
                          })}
                        </span>
                        <span className="flex items-center gap-1">
                          <User size={12} />
                          {j.usuario.user}
                        </span>
                      </div>
                    </div>

                    <ChevronRight
                      size={20}
                      className="text-slate-350 shrink-0"
                    />
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          /* DETALLE DE INSPECCIÓN SELECCIONADA */
          <div className="space-y-4 pb-8">
            {/* Tarjeta de Resumen */}
            <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-xs space-y-2.5">
              <div className="flex justify-between border-b border-slate-50 pb-2">
                <div>
                  <span className="text-sm font-bold text-slate-400 uppercase tracking-wider block">
                    Ubicación
                  </span>
                  <span className="text-base font-bold text-slate-800">
                    {jornadaSeleccionada.ubicacion.nombre}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-slate-400 uppercase tracking-wider block">
                    Operador
                  </span>
                  <span className="text-base font-bold text-slate-800">
                    {jornadaSeleccionada.usuario.user}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-sm pt-1">
                <div>
                  <span className="text-slate-400 font-bold uppercase tracking-tight block text-sm">
                    Fecha
                  </span>
                  <span className="font-semibold text-slate-650">
                    {new Date(jornadaSeleccionada.fecha).toLocaleDateString(
                      "es-ES",
                      { timeZone: "UTC" },
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase tracking-tight block text-sm">
                    Inicio
                  </span>
                  <span className="font-semibold text-slate-650">
                    {jornadaSeleccionada.horaInicio
                      ? new Date(
                          jornadaSeleccionada.horaInicio,
                        ).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "---"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase tracking-tight block text-sm">
                    Fin
                  </span>
                  <span className="font-semibold text-slate-650">
                    {jornadaSeleccionada.horaFin
                      ? new Date(
                          jornadaSeleccionada.horaFin,
                        ).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "---"}
                  </span>
                </div>
              </div>

              {jornadaSeleccionada.observacionGeneral && (
                <div className="border-t border-slate-50 pt-2.5 mt-2">
                  <span className="text-sm font-bold text-slate-400 uppercase tracking-wider block">
                    Observación General
                  </span>
                  <p className="text-base text-slate-600 leading-relaxed whitespace-pre-wrap mt-0.5">
                    {jornadaSeleccionada.observacionGeneral}
                  </p>
                </div>
              )}
              <div className="mt-2">
                <DetalleCancelacion jornada={jornadaSeleccionada} />
              </div>
            </div>
            {/* Opciones de Impresión y Descarga */}
            <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-xs flex justify-center no-print">
              {/* Como el Excel: solo las inspecciones completas */}
              <Impresion
                jornada={jornadaSeleccionada}
                detalles={detallesInspecciones.filter((d) => d.completa)}
              />
            </div>

            {/* Listado de Equipos e Inspecciones */}
            <div className="space-y-4 seccion-imprimible">
              <h4 className="text-sm font-bold text-slate-400 uppercase tracking-wider block px-1">
                Equipos Inspeccionados ({detallesInspecciones.length})
              </h4>

              {cargandoDetalle ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                  <RefreshCw
                    size={24}
                    className="animate-spin text-brand-500 mb-2"
                  />
                  <p className="text-base font-semibold">
                    Cargando detalles...
                  </p>
                </div>
              ) : detallesInspecciones.length === 0 ? (
                <p className="text-base text-slate-400 italic text-center py-6 bg-white rounded-xl border border-slate-100 shadow-xs">
                  No se registraron equipos en esta jornada.
                </p>
              ) : (
                detallesInspecciones.map((insp) => (
                  <div
                    key={insp.id}
                    className="bg-white rounded-xl border border-slate-100 shadow-xs"
                  >
                    {/* Cabecera Equipo - Sticky dentro del Scroll de la página */}
                    <div className="sticky top-[48px] z-10 bg-brand-50/95 backdrop-blur-sm px-4 py-2.5 border-b border-slate-100 rounded-t-xl flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-brand-600 bg-brand-50 border border-brand-100 px-1.5 py-0.5 rounded mr-1.5 uppercase leading-none">
                          {insp.equipo.modelo.nombre}
                        </span>
                        <span className="font-extrabold text-lg text-slate-905">
                          {insp.equipo.codigo}
                        </span>
                        {insp.noAplica ? (
                          <span className="ml-1.5 align-middle"><MarcaNoAplica motivo={insp.motivoNoAplica} /></span>
                        ) : (
                          !insp.completa && <span className="ml-1.5 align-middle"><MarcaIncompleta /></span>
                        )}
                      </div>
                      {insp.equipo.serie && (
                        <span className="text-sm font-semibold text-slate-400">
                          S/N: {insp.equipo.serie}
                        </span>
                      )}
                    </div>

                    {/* Respuestas del Checklist */}
                    <div className="p-4 space-y-3">
                      {insp.respuestas.length === 0 ? (
                        <p className="text-base text-slate-400 italic">
                          No hay respuestas registradas.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-50 space-y-2.5">
                          {insp.respuestas.map((resp) => (
                            <div
                              key={resp.id}
                              className="flex flex-col pt-2.5 first:pt-0 gap-1"
                            >
                              <div className="flex justify-between items-start gap-2">
                                <span className="font-bold text-base text-slate-800 leading-tight">
                                  {resp.item.nombre}
                                </span>
                                <div className="shrink-0">
                                  {renderBadgeRespuesta(
                                    insp.equipoId,
                                    resp.itemId,
                                    resp.estado,
                                    resp.item.critico,
                                  )}
                                </div>
                              </div>
                              {resp.item.descripcion && (
                                <span className="text-sm text-slate-400 block">
                                  {resp.item.descripcion}
                                </span>
                              )}
                              {resp.observacion && (
                                <div className="flex items-center gap-1 text-sm text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-100 w-fit mt-1">
                                  <MessageSquare
                                    size={12}
                                    className="text-slate-400 shrink-0"
                                  />
                                  <span>{resp.observacion}</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Piezas con falla sobre el plano del modelo */}
                      <div className="pt-2.5">
                        <PiezasFallaReporte
                          modeloId={insp.equipo.modeloId}
                          fallas={insp.piezasFalla ?? []}
                          nombreItem={(itemId) => insp.respuestas.find((r) => r.itemId === itemId)?.item.nombre}
                          apilado
                        />
                      </div>

                      {/* Notas particulares del Equipo */}
                      {insp.observacion && (
                        <div className="border-t border-slate-50 pt-2.5 mt-2 bg-amber-50/10 p-2 rounded-lg border border-amber-100/50">
                          <span className="text-sm font-bold text-amber-700 uppercase tracking-wider block">
                            Notas del Equipo
                          </span>
                          <p className="text-base text-slate-600 mt-0.5 leading-normal whitespace-pre-wrap">
                            {insp.observacion}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
