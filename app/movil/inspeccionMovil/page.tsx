"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Play,
  RotateCcw,
  Check,
  X as XIcon,
  Home,
  Search
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";

type ChecklistItem = {
  id: number;
  nombre: string;
  descripcion: string | null;
  tipo: string;
  orden: number;
  critico: boolean;
  obligatorio: boolean;
};

type Canon = {
  id: number;
  codigo: string;
  serie: string | null;
  modelo: { nombre: string };
  descripcion: string | null;
  orden: number;
};

type Ubicacion = {
  id: number;
  nombre: string;
};

type Jornada = {
  id: number;
  ubicacionId: number;
  estado: string;
  ubicacion: {
    nombre: string;
  };
};

type RespuestaForm = {
  itemId: number;
  estado: string;
  observacion: string;
};

export default function InspeccionMovilPage() {
  const router = useRouter();
  const authId = useAuthStore((state) => state.id);
  const topRef = useRef<HTMLDivElement>(null);

  // Pasos: "inicio" | "inspeccionando" | "cierre" | "resumen"
  const [paso, setPaso] = useState<"inicio" | "inspeccionando" | "cierre" | "resumen">("inicio");

  // Datos
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [ubicacionSeleccionada, setUbicacionSeleccionada] = useState<string>("");
  const [jornada, setJornada] = useState<Jornada | null>(null);

  const [canones, setCanones] = useState<Canon[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [canonActualIdx, setCanonActualIdx] = useState<number>(0);

  // Formulario del cañón actual
  const [respuestas, setRespuestas] = useState<Record<number, RespuestaForm>>({});
  const [observacionCanon, setObservacionCanon] = useState<string>("");

  // Cierre de jornada
  const [observacionGeneral, setObservacionGeneral] = useState<string>("");

  // Buscador de Cañones
  const [mostrarBuscador, setMostrarBuscador] = useState(false);
  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  const [inspeccionados, setInspeccionados] = useState<Set<number>>(new Set());

  // Estados UI
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensajeError, setMensajeError] = useState("");

  // Carga inicial
  useEffect(() => {
    const inicializar = async () => {
      setCargando(true);
      try {
        const resUbs = await fetch("/api/ubicaciones");
        const dataUbs = await resUbs.json();
        const ubsActivas = (dataUbs || []).filter((u: any) => u.activo);
        setUbicaciones(ubsActivas);
        if (ubsActivas.length > 0) {
          setUbicacionSeleccionada(String(ubsActivas[0].id));
        }

        if (authId) {
          const resJor = await fetch(`/api/jornadas?active=true&usuarioId=${authId}`);
          const dataJor = await resJor.json();
          if (dataJor) {
            setJornada(dataJor);
            await cargarJornadaDatos(dataJor.id, dataJor.ubicacionId);
          }
        }
      } catch (err) {
        setMensajeError("Error al iniciar el módulo de inspección.");
      } finally {
        setCargando(false);
      }
    };

    if (authId) {
      void inicializar();
    } else {
      router.push("/login");
    }
  }, [authId, router]);

  // Desplazar al inicio de la página al cambiar de cañón
  useEffect(() => {
    if (topRef.current) {
      topRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [canonActualIdx]);

  const cargarJornadaDatos = async (jornadaId: number, ubId: number) => {
    setCargando(true);
    setMensajeError("");
    try {
      const resCan = await fetch("/api/canones");
      const dataCan = await resCan.json();
      const listadoCanones = (dataCan.canones || dataCan || [])
        .filter((c: any) => c.ubicacionId === ubId && c.estado.toLowerCase() !== "inactivo")
        .sort((a: any, b: any) => a.orden - b.orden);

      setCanones(listadoCanones);

      const resCheck = await fetch(`/api/ubicacion-checklist?ubicacionId=${ubId}`);
      const dataCheck = await resCheck.json();
      const itemsCheck = (dataCheck || []).map((assoc: any) => assoc.item);

      setChecklist(itemsCheck);

      const resInspList = await fetch(`/api/inspecciones?jornadaId=${jornadaId}`);
      const dataInspList = await resInspList.json();
      const answeredSet = new Set<number>((dataInspList || []).map((ins: any) => ins.canonId));
      setInspeccionados(answeredSet);

      let primerIndiceNoRespondido = listadoCanones.findIndex((c: any) => !answeredSet.has(c.id));
      if (primerIndiceNoRespondido === -1) {
        primerIndiceNoRespondido = listadoCanones.length;
      }

      setCanonActualIdx(primerIndiceNoRespondido);

      if (primerIndiceNoRespondido >= listadoCanones.length && listadoCanones.length > 0) {
        setPaso("cierre");
      } else {
        setPaso("inspeccionando");
      }
    } catch {
      setMensajeError("Error al cargar los cañones y checklist.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    const cargarRespuestasCanon = async () => {
      if (!jornada || !canones[canonActualIdx]) return;
      setCargando(true);
      setMensajeError("");
      try {
        const canonId = canones[canonActualIdx].id;
        const res = await fetch(`/api/inspecciones?jornadaId=${jornada.id}&canonId=${canonId}`);
        const data = await res.json();

        if (data) {
          setObservacionCanon(data.observacion || "");
          const mapaRespuestas: Record<number, RespuestaForm> = {};
          data.respuestas.forEach((r: any) => {
            mapaRespuestas[r.itemId] = {
              itemId: r.itemId,
              estado: r.estado,
              observacion: r.observacion || "",
            };
          });
          setRespuestas(mapaRespuestas);
        } else {
          setObservacionCanon("");
          setRespuestas({});
        }
      } catch {
        setMensajeError("Error al cargar respuestas previas.");
      } finally {
        setCargando(false);
      }
    };

    if (paso === "inspeccionando" && canones.length > 0) {
      void cargarRespuestasCanon();
    }
  }, [canonActualIdx, paso, canones, jornada]);

  const iniciarJornada = async () => {
    if (!authId || !ubicacionSeleccionada) return;
    setCargando(true);
    setMensajeError("");
    try {
      const res = await fetch("/api/jornadas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuarioId: authId,
          ubicacionId: Number(ubicacionSeleccionada),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al iniciar la jornada");
      }

      const nuevaJornada = await res.json();
      setJornada(nuevaJornada);
      await cargarJornadaDatos(nuevaJornada.id, nuevaJornada.ubicacionId);
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : "Error al iniciar");
      setCargando(false);
    }
  };

  const guardarInspeccionCanon = async () => {
    if (!jornada || !canones[canonActualIdx]) return;

    const incompletas = checklist.filter((item) => {
      const resp = respuestas[item.id];
      if (item.tipo === "text") return false;
      if (!item.obligatorio) return false;
      return !resp || !resp.estado;
    });

    if (incompletas.length > 0) {
      alert("Por favor responde todas las preguntas obligatorias antes de continuar.");
      return;
    }

    setGuardando(true);
    setMensajeError("");

    try {
      const canonId = canones[canonActualIdx].id;
      const payload = {
        jornadaId: jornada.id,
        canonId,
        observacion: observacionCanon,
        respuestas: checklist.map((item) => ({
          itemId: item.id,
          estado: respuestas[item.id]?.estado || "",
          observacion: respuestas[item.id]?.observacion || null,
        })),
      };

      const res = await fetch("/api/inspecciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al guardar");
      }

      setInspeccionados((prev) => {
        const next = new Set(prev);
        next.add(canonId);
        return next;
      });

      if (canonActualIdx < canones.length - 1) {
        setCanonActualIdx((idx) => idx + 1);
      } else {
        setPaso("cierre");
      }
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setGuardando(false);
    }
  };

  const finalizarJornada = async () => {
    if (!jornada) return;
    setGuardando(true);
    setMensajeError("");

    try {
      const res = await fetch("/api/jornadas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: jornada.id,
          observacionGeneral,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Error al finalizar");
      }

      setPaso("resumen");
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : "Error al finalizar");
    } finally {
      setGuardando(false);
    }
  };

  const reiniciarFlujo = () => {
    setJornada(null);
    setCanones([]);
    setChecklist([]);
    setCanonActualIdx(0);
    setRespuestas({});
    setObservacionCanon("");
    setObservacionGeneral("");
    setPaso("inicio");
  };

  const handleRespuesta = (itemId: number, valor: string) => {
    setRespuestas((prev) => {
      const current = prev[itemId];
      // Toggle: si el valor ya está seleccionado, desmarcarlo
      const nuevoEstado = current?.estado === valor ? "" : valor;
      return {
        ...prev,
        [itemId]: {
          itemId,
          estado: nuevoEstado,
          observacion: current?.observacion || "",
        },
      };
    });
  };

  const handleObservacionItem = (itemId: number, obs: string) => {
    setRespuestas((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        itemId,
        observacion: obs,
      },
    }));
  };

  const getButtonClass = (v: string, itemCritico: boolean, isSelected: boolean) => {
    if (!isSelected) return "bg-white border-slate-200 text-slate-500 hover:bg-slate-50";
    if (itemCritico) {
      if (v === "si" || v === "malo") return "bg-red-600 border-red-600 text-white shadow-xs";
      if (v === "no") return "bg-green-600 border-green-600 text-white shadow-xs";
    } else {
      if (v === "si") return "bg-green-600 border-green-600 text-white shadow-xs";
      if (v === "no") return "bg-slate-700 border-slate-700 text-white shadow-xs";
      if (v === "malo") return "bg-red-600 border-red-600 text-white shadow-xs";
    }
    return "bg-slate-400 border-slate-400 text-white";
  };

  const getSiNoButtonClass = (v: string, itemCritico: boolean, isSelected: boolean) => {
    if (!isSelected) return "bg-white border-slate-200 text-slate-500 hover:bg-slate-50";
    if (itemCritico) {
      if (v === "si") return "bg-red-600 border-red-600 text-white shadow-xs";
      if (v === "no") return "bg-green-600 border-green-600 text-white shadow-xs";
    } else {
      if (v === "si") return "bg-green-600 border-green-600 text-white shadow-xs";
      if (v === "no") return "bg-slate-700 border-slate-700 text-white shadow-xs";
    }
    return "bg-slate-400 border-slate-400 text-white";
  };

  return (
    <div ref={topRef} className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      {/* Header móvil */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-4 py-3 flex items-center justify-between shadow-xs">
        <button
          onClick={() => {
            if (paso === "inspeccionando") {
              if (confirm("¿Estás seguro de salir al inicio? La jornada no se perderá y podrás continuarla después.")) {
                router.push("/movil/homeMovil");
              }
            } else {
              router.push("/movil/homeMovil");
            }
          }}
          className="flex items-center gap-1 text-slate-600 font-bold text-sm"
        >
          <ChevronLeft size={18} />
          <span>Atrás</span>
        </button>

        <span className="text-base font-extrabold text-slate-900">
          {paso === "inspeccionando" 
            ? `Cañón ${canonActualIdx + 1}/${canones.length}` 
            : paso === "cierre" 
              ? "Cierre de Jornada" 
              : "Inspección"}
        </span>

        <button
          onClick={() => router.push("/movil/homeMovil")}
          className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600"
          title="Inicio"
        >
          <Home size={18} />
        </button>
      </header>

      {/* Contenido Principal */}
      <main className="flex-1 p-4 max-w-md mx-auto w-full space-y-4">
        {mensajeError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {mensajeError}
          </div>
        )}

        {cargando && paso === "inicio" && (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <ClipboardList size={40} className="animate-pulse text-blue-500 mb-2" />
            <p className="text-sm font-semibold">Cargando datos...</p>
          </div>
        )}

        {/* PASO 1: SELECCIONAR UBICACIÓN */}
        {!cargando && paso === "inicio" && (
          <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs space-y-4 text-center">
            <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto text-blue-600 border border-blue-100">
              <MapPin size={24} />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-slate-900">Iniciar Recorrido</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Selecciona la ubicación de trabajo para cargar los cañones correspondientes.
              </p>
            </div>

            <div className="space-y-3">
              <select
                value={ubicacionSeleccionada}
                onChange={(e) => setUbicacionSeleccionada(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[16px] md:text-sm font-semibold text-slate-700"
              >
                {ubicaciones.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>

              <button
                onClick={iniciarJornada}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs transition-all text-sm"
              >
                <Play size={16} />
                <span>Comenzar</span>
              </button>
            </div>
          </div>
        )}

        {/* PASO 2: INSPECCIONANDO CAÑONES */}
        {!cargando && paso === "inspeccionando" && canones.length > 0 && (
          <div className="space-y-4">
             {/* Información y Progreso de la Jornada */}
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-xs space-y-3.5">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block leading-none mb-1">Ubicación</span>
                <span className="text-xl font-black text-slate-900 leading-tight block">{jornada?.ubicacion.nombre}</span>
              </div>

              <div className="space-y-2 pt-2.5 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Progreso</span>
                  <span className="text-base font-extrabold text-slate-700">
                    {canonActualIdx + 1} de {canones.length} cañones
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-blue-600 h-full rounded-full transition-all duration-300"
                    style={{ width: `${((canonActualIdx + 1) / canones.length) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="sticky top-[48px] z-20 bg-white/95 backdrop-blur-xs p-4 rounded-xl border border-slate-100 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Inspeccionando Cañón</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <h3 className="text-3xl font-black text-blue-600 tracking-tight">
                      {canones[canonActualIdx].codigo}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setTerminoBusqueda("");
                        setMostrarBuscador(true);
                      }}
                      className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-600 transition-colors flex items-center justify-center"
                      title="Buscar cañón"
                    >
                      <Search size={16} />
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Modelo</span>
                  <span className="font-extrabold text-slate-800 text-base">{canones[canonActualIdx].modelo.nombre}</span>
                </div>
              </div>

              {canones[canonActualIdx].serie && (
                <div className="border-t border-slate-50 pt-2 flex justify-between text-sm">
                  <span className="text-slate-400 font-semibold">Nro. Serie:</span>
                  <span className="font-bold text-slate-700">{canones[canonActualIdx].serie}</span>
                </div>
              )}
              {/* 
              Descripcion de los cañones en el movil
              {canones[canonActualIdx].descripcion && (
                <p className="border-t border-slate-50 pt-2 text-xs text-slate-500 leading-normal line-clamp-2">
                  {canones[canonActualIdx].descripcion}
                </p>
              )}
              */}
            </div>

            {/* Lista del Checklist Móvil */}
            <div className="space-y-3">
              {checklist.length === 0 ? (
                <p className="text-base text-slate-400 italic text-center py-6">
                  Sin ítems en el checklist para esta ubicación.
                </p>
              ) : (
                checklist.map((item, index) => {
                  const resp = respuestas[item.id];
                  const activeVal = resp?.estado || "";

                  return (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-100 shadow-xs p-4 space-y-3.5">
                      {/* Título de la Pregunta */}
                      <div className="flex gap-2">
                        <span className="text-sm font-bold text-blue-600 bg-blue-50 w-7 h-7 rounded-md flex items-center justify-center border border-blue-100 shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <span className="font-black text-lg text-slate-800 block leading-tight">
                            {item.nombre}
                            {item.obligatorio && <span className="text-red-500 ml-1 text-sm align-super font-black">*</span>}
                          </span>
                          {item.descripcion && (
                            <p className="text-sm text-slate-400 leading-normal mt-0.5">{item.descripcion}</p>
                          )}
                        </div>
                      </div>

                      {/* Controles de Selección */}
                      <div className="space-y-2.5">
                        {/* Botones de Respuesta */}
                        {(item.tipo === "si_no_malo" || item.tipo === "boolean") && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {["si", "no", "malo"].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v)}
                                className={`py-2.5 rounded-lg text-base font-extrabold border transition-all uppercase ${getButtonClass(v, item.critico, activeVal === v)}`}
                              >
                                {v === "si" ? "Sí" : v === "no" ? "No" : "Malo"}
                              </button>
                            ))}
                          </div>
                        )}

                        {item.tipo === "ok_no" && (
                          <div className="grid grid-cols-2 gap-1.5">
                            {["ok", "no"].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v)}
                                className={`py-2.5 rounded-lg text-base font-extrabold border transition-all uppercase ${
                                  activeVal === v
                                    ? v === "ok"
                                      ? "bg-green-600 border-green-600 text-white"
                                      : "bg-red-600 border-red-600 text-white"
                                    : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        )}

                        {item.tipo === "chulo_x" && (
                          <div className="grid grid-cols-2 gap-1.5">
                            {[
                              { key: "chulo", label: <Check size={16} className="mx-auto font-black" /> },
                              { key: "x", label: <XIcon size={16} className="mx-auto font-black" /> },
                            ].map((v) => (
                              <button
                                key={v.key}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v.key)}
                                className={`py-2.5 rounded-lg border transition-all flex items-center justify-center ${
                                  activeVal === v.key
                                    ? v.key === "chulo"
                                      ? "bg-green-600 border-green-600 text-white"
                                      : "bg-red-600 border-red-600 text-white"
                                    : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"
                                }`}
                              >
                                {v.label}
                              </button>
                            ))}
                          </div>
                        )}

                        {item.tipo === "si_no" && (
                          <div className="grid grid-cols-2 gap-1.5">
                            {["si", "no"].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => handleRespuesta(item.id, v)}
                                className={`py-2.5 rounded-lg text-base font-extrabold border transition-all uppercase ${getSiNoButtonClass(v, item.critico, activeVal === v)}`}
                              >
                                {v === "si" ? "Sí" : "No"}
                              </button>
                            ))}
                          </div>
                        )}

                        {item.tipo === "text" && (
                          <input
                            type="text"
                            value={resp?.observacion || ""}
                            onChange={(e) => handleObservacionItem(item.id, e.target.value)}
                            placeholder="Escribe la respuesta..."
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all"
                          />
                        )}

                        {/* Campo de notas individuales para respuestas no de texto */}
                        {item.tipo !== "text" && (
                          <textarea
                            placeholder="Observación opcional..."
                            value={resp?.observacion || ""}
                            rows={1}
                            onChange={(e) => handleObservacionItem(item.id, e.target.value)}
                            onInput={(e) => {
                              const target = e.target as HTMLTextAreaElement;
                              target.style.height = "auto";
                              target.style.height = target.scrollHeight + "px";
                            }}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-[16px] md:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-all resize-none overflow-hidden"
                          />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Observaciones generales del cañón */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xs space-y-2">
              <label className="text-sm font-extrabold text-slate-700 uppercase tracking-wider block">Notas del Cañón:</label>
              <textarea
                value={observacionCanon}
                onChange={(e) => setObservacionCanon(e.target.value)}
                placeholder="Comentarios adicionales acerca de este cañón..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 text-[16px] md:text-xs min-h-[60px]"
              />
            </div>

            {/* Botones de Control de Cañón */}
            <div className="flex justify-between gap-4 pt-2">
              <button
                type="button"
                disabled={canonActualIdx === 0}
                onClick={() => setCanonActualIdx((idx) => Math.max(0, idx - 1))}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl text-sm font-extrabold hover:bg-slate-50 transition-colors disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                <span>Atrás</span>
              </button>

              <button
                type="button"
                onClick={guardarInspeccionCanon}
                disabled={guardando}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-xs transition-colors"
              >
                <span>{guardando ? "Guardando..." : canonActualIdx === canones.length - 1 ? "Terminar" : "Siguiente Cañón"}</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* PASO 3: CIERRE DE LA JORNADA */}
        {!cargando && paso === "cierre" && (
          <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs space-y-4">
            <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto text-blue-600 border border-blue-100">
              <CheckCircle size={24} />
            </div>

            <div className="space-y-1 text-center">
              <h3 className="text-xl font-extrabold text-slate-900">Recorrido Terminado</h3>
              <p className="text-base text-slate-500 leading-relaxed">
                Ingresa comentarios generales de la jornada para finalizar el registro.
              </p>
            </div>

            <div className="space-y-3">
              <textarea
                value={observacionGeneral}
                onChange={(e) => setObservacionGeneral(e.target.value)}
                placeholder="Observaciones o notas generales de la jornada..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-[16px] md:text-xs min-h-[80px]"
              />

              <button
                onClick={finalizarJornada}
                disabled={guardando}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs transition-all text-sm disabled:opacity-70"
              >
                <span>{guardando ? "Guardando..." : "Finalizar Jornada"}</span>
              </button>
            </div>
          </div>
        )}

        {/* PASO 4: RESUMEN / COMPLETADO */}
        {!cargando && paso === "resumen" && (
          <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-xs space-y-4 text-center">
            <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center mx-auto text-green-600 border border-green-100 shadow-xs">
              <CheckCircle size={28} />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-slate-900">¡Jornada Completada!</h3>
              <p className="text-base text-slate-500 leading-relaxed">
                El recorrido en {jornada?.ubicacion.nombre} se guardó correctamente.
              </p>
            </div>

            <button
              onClick={reiniciarFlujo}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs transition-all text-sm"
            >
              <RotateCcw size={16} />
              <span>Nuevo Recorrido</span>
            </button>
          </div>
        )}

        {/* Buscador de Cañones (Modal Móvil) */}
        {mostrarBuscador && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end">
            {/* Fondo oscuro */}
            <div 
              className="absolute inset-0 bg-black/40 backdrop-blur-xs" 
              onClick={() => setMostrarBuscador(false)} 
            />
            {/* Panel Desplizable */}
            <div className="relative w-full max-h-[80vh] bg-white rounded-t-2xl shadow-2xl flex flex-col z-10 overflow-hidden animate-in slide-in-from-bottom duration-250">
              {/* Header de Búsqueda */}
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <span className="text-sm font-extrabold text-slate-800">
                  Seleccionar Cañón ({canones.length})
                </span>
                <button
                  onClick={() => setMostrarBuscador(false)}
                  className="p-1 text-slate-450 hover:bg-slate-100 hover:text-slate-600 rounded-full transition-all"
                >
                  <XIcon size={18} />
                </button>
              </div>

              {/* Input de Búsqueda */}
              <div className="p-3 border-b border-slate-100">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={terminoBusqueda}
                    onChange={(e) => setTerminoBusqueda(e.target.value)}
                    placeholder="Buscar por código o modelo..."
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[16px] md:text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-550 transition-all font-semibold"
                  />
                  {terminoBusqueda && (
                    <button
                      onClick={() => setTerminoBusqueda("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-slate-200 rounded-full text-slate-400"
                    >
                      <XIcon size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Lista de Cañones */}
              <div className="flex-1 overflow-y-auto p-3 space-y-1.5 min-h-[200px]">
                {canones
                  .filter((c) => {
                    const term = terminoBusqueda.toLowerCase().trim();
                    if (!term) return true;
                    return (
                      c.codigo.toLowerCase().includes(term) ||
                      c.modelo.nombre.toLowerCase().includes(term)
                    );
                  })
                  .map((c, i) => {
                    const isInspected = inspeccionados.has(c.id);
                    const isActive = i === canonActualIdx;
                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          setCanonActualIdx(i);
                          setMostrarBuscador(false);
                        }}
                        className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                          isActive
                            ? "bg-blue-50 border-blue-200 text-blue-800 font-extrabold"
                            : "bg-white hover:bg-slate-50 border-slate-100 text-slate-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-sm font-bold block">{c.codigo}</span>
                          <span className="text-xs text-slate-400 font-semibold uppercase">{c.modelo.nombre}</span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isInspected && (
                            <span className="px-2 py-0.5 bg-green-50 text-green-700 font-bold border border-green-200 rounded-lg text-[11px] flex items-center gap-0.5">
                              <Check size={8} />
                              Respondido
                            </span>
                          )}
                          {!isInspected && (
                            <span className="px-2 py-0.5 bg-slate-50 text-slate-400 font-semibold border border-slate-100 rounded-lg text-[11px]">
                              Pendiente
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
