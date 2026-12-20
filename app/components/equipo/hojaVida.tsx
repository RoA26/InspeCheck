import React, { useEffect, useState } from "react";
import { X, FileSpreadsheet, Calendar, User, Wrench, ClipboardList, CheckCircle } from "lucide-react";

// Tipos de datos para la hoja de vida
export type Estado = "OK" | "FALLA" | "NA";

export interface ChecklistItem {
  status?: Estado;
  observacion?: string;
}

export interface HojaDeVidaEquipo {
  id?: number;
  plant?: string;
  date?: string;
  hrsOperacion?: number;
  inspector?: string;
  codigoEquipo?: string;
  modelo?: string;
  ubicacion?: string;
  turno?: string;
  presionSET?: number;
  presionREAL?: number;
  tiempoLlenado?: number;
  temperaturaAmb?: number;
  // Checklist grupos
  a1?: ChecklistItem;
  a2?: ChecklistItem;
  a3?: ChecklistItem;
  a4?: ChecklistItem;
  a5?: ChecklistItem;
  a6?: ChecklistItem;
  b1?: ChecklistItem;
  b2?: ChecklistItem;
  b3?: ChecklistItem;
  b4?: ChecklistItem;
  b5?: ChecklistItem;
  b6?: ChecklistItem;
  c1?: ChecklistItem;
  c2?: ChecklistItem;
  c3?: ChecklistItem;
  c4?: ChecklistItem;
  c5?: ChecklistItem;
  c6?: ChecklistItem;
  c7?: ChecklistItem;
  c8?: ChecklistItem;
  d1?: ChecklistItem;
  d2?: ChecklistItem;
  d3?: ChecklistItem;
  // Resumen de los booleanos
  disparoDebil?: boolean;
  presionFueraRango?: boolean;
  fugasNeumaticas?: boolean;
  tiempoLlenadoExcesivo?: boolean;
  solenoideSinRespuesta?: boolean;
  tornillosSueltos?: boolean;
  manometroDañado?: boolean;
  silenciadorDañado?: boolean;
  // Notas adicionales
  observaciones?: string;
  tecnico?: string;
  firma?: string;
  hora?: string;
}

interface Props {
  equipoId: number;
  onClose: () => void;
  onSaved?: () => void;
}

const statusOptions: Estado[] = ["OK", "FALLA", "NA"];

export default function HojaVida({ equipoId, onClose, onSaved }: Props) {
  const [data, setData] = useState<HojaDeVidaEquipo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>("");

  // Control de pestañas
  const [activeTab, setActiveTab] = useState<"ficha" | "bitacora">("ficha");
  const [timeline, setTimeline] = useState<any[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  // Cargar hoja de vida
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`/api/equipos/hojaVida?equipoId=${equipoId}`);
        if (!res.ok) throw new Error("Error al cargar la hoja de vida");
        const json = await res.json();
        setData(json);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Error inesperado");
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [equipoId]);

  // Cargar línea de tiempo
  useEffect(() => {
    if (activeTab === "bitacora") {
      const fetchTimeline = async () => {
        setLoadingTimeline(true);
        try {
          const res = await fetch(`/api/equipos/${equipoId}/timeline`);
          if (res.ok) {
            setTimeline(await res.json());
          }
        } catch (e) {
          console.error(e);
        } finally {
          setLoadingTimeline(false);
        }
      };
      void fetchTimeline();
    }
  }, [activeTab, equipoId]);

  const handleChange = (field: keyof HojaDeVidaEquipo, value: any) => {
    setData((prev) => ({ ...(prev as any), [field]: value }));
  };

  const handleChecklistChange = (
    key: keyof HojaDeVidaEquipo,
    sub: "status" | "observacion",
    value: any,
  ) => {
    setData((prev) => {
      const item = (prev as any)[key] ?? {};
      return { ...(prev as any), [key]: { ...item, [sub]: value } };
    });
  };

  const handleSave = async () => {
    if (!data) return;
    setSaving(true);
    setError("");
    try {
      const method = data.id ? "PUT" : "POST";
      const res = await fetch("/api/equipos/hojaVida", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, equipoId }),
      });
      if (!res.ok) throw new Error("Error al guardar la hoja de vida");
      if (onSaved) onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl p-6 z-10 shadow-lg font-bold">
          Cargando hoja de vida…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative bg-white rounded-2xl p-6 z-10 shadow-lg text-red-600">
          {error}
          <button
            className="mt-4 px-4 py-2 bg-gray-200 rounded font-bold"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  const renderChecklistRow = (
    num: string,
    label: string,
    criterio: string,
    herramienta: string,
    key: keyof HojaDeVidaEquipo,
  ) => (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center py-3 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/30 px-2 transition-colors"
      key={key as string}
    >
      <div className="lg:col-span-1 text-sm font-bold text-brand-600 bg-brand-50 px-2 py-1 rounded text-center w-fit">
        {num}
      </div>
      <div className="lg:col-span-3 text-sm font-semibold text-slate-800">
        {label}
      </div>
      <div className="lg:col-span-4 text-xs font-medium text-slate-500 italic bg-slate-50 p-2 rounded border border-slate-100">
        {criterio}
      </div>
      <div className="lg:col-span-1 text-xs font-bold text-slate-450 uppercase text-center bg-slate-100/50 py-1 rounded">
        {herramienta}
      </div>
      <div className="lg:col-span-1 text-center">
        <select
          value={(data as any)[key]?.status ?? ""}
          onChange={(e) =>
            handleChecklistChange(key, "status", e.target.value as Estado)
          }
          className="w-full text-xs font-semibold px-2 py-1 border border-slate-250 rounded bg-slate-50 focus:outline-none focus:border-brand-500 cursor-pointer h-7"
        >
          <option value="">--</option>
          {statusOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
      <div className="lg:col-span-2">
        <textarea
          rows={2}
          placeholder="Observaciones"
          value={(data as any)[key]?.observacion ?? ""}
          onChange={(e) =>
            handleChecklistChange(key, "observacion", e.target.value)
          }
          className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-slate-700 resize-none overflow-hidden"
        />
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto flex flex-col z-10 animate-in fade-in zoom-in-95 duration-200 border border-slate-100">
        {/* Header */}
        <div className="sticky top-0 bg-white z-25 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Hoja de Vida del Cañón
            </h2>
            <p className="text-xs text-slate-450 font-semibold uppercase mt-0.5 tracking-wider">
              {data?.codigoEquipo} — {data?.modelo}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={`/api/equipos/hojaVida/excel?equipoId=${equipoId}`}
              className="px-4 py-2 rounded-xl bg-green-50 text-green-700 hover:bg-green-100 transition font-bold text-sm flex items-center gap-2 border border-green-200 shadow-sm"
              target="_blank"
              rel="noreferrer"
            >
              <FileSpreadsheet size={18} />
              Exportar Excel
            </a>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-all border border-transparent hover:border-slate-100"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-100 bg-slate-50/50 px-6 z-20">
          <button
            onClick={() => setActiveTab("ficha")}
            className={`px-4 py-3 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === "ficha"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Ficha Técnica / Parámetros
          </button>
          <button
            onClick={() => setActiveTab("bitacora")}
            className={`px-4 py-3 text-sm font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === "bitacora"
                ? "border-brand-600 text-brand-600"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Línea de Tiempo / Bitácora
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 space-y-6 flex-1 overflow-y-auto">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {activeTab === "ficha" ? (
            <>
              {/* Datos basicos */}
              <div className="bg-slate-50/50 p-4.5 rounded-xl border border-slate-100 space-y-3.5">
                <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">
                  Datos de Operación
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Planta
                    </span>
                    <input
                      type="text"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold text-slate-700"
                      value={data?.plant ?? ""}
                      onChange={(e) => handleChange("plant", e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Fecha
                    </span>
                    <input
                      type="date"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold text-slate-700"
                      value={data?.date?.split("T")[0] ?? ""}
                      onChange={(e) => handleChange("date", e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Hrs Operación
                    </span>
                    <input
                      type="number"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold text-slate-700"
                      value={data?.hrsOperacion ?? ""}
                      onChange={(e) =>
                        handleChange(
                          "hrsOperacion",
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Inspector
                    </span>
                    <input
                      type="text"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold text-slate-700"
                      value={data?.inspector ?? ""}
                      onChange={(e) => handleChange("inspector", e.target.value)}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pt-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Turno
                    </span>
                    <input
                      type="text"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none"
                      value={data?.turno ?? ""}
                      onChange={(e) => handleChange("turno", e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Presión SET (PSI)
                    </span>
                    <input
                      type="number"
                      step="any"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none"
                      value={data?.presionSET ?? ""}
                      onChange={(e) =>
                        handleChange(
                          "presionSET",
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Presión REAL (PSI)
                    </span>
                    <input
                      type="number"
                      step="any"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none"
                      value={data?.presionREAL ?? ""}
                      onChange={(e) =>
                        handleChange(
                          "presionREAL",
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Llenado (seg)
                    </span>
                    <input
                      type="number"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none"
                      value={data?.tiempoLlenado ?? ""}
                      onChange={(e) =>
                        handleChange(
                          "tiempoLlenado",
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Temp. Amb. (°C)
                    </span>
                    <input
                      type="number"
                      step="any"
                      className="mt-1.5 w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none"
                      value={data?.temperaturaAmb ?? ""}
                      onChange={(e) =>
                        handleChange(
                          "temperaturaAmb",
                          e.target.value === "" ? null : Number(e.target.value),
                        )
                      }
                    />
                  </label>
                </div>
              </div>

              {/* Secciones de checklist */}
              <div className="space-y-6">
                <div className="bg-white p-5 rounded-xl border border-slate-150/80 shadow-xs space-y-4">
                  <h3 className="text-base font-extrabold text-slate-800 border-b border-slate-100 pb-2 flex items-center justify-between">
                    <span>A. CÁMARA DE DISPARO (TANQUE) Y VÁLVULA DE LLENADO</span>
                    <span className="text-[10px] bg-brand-50 text-brand-600 border border-brand-100 px-2 py-0.5 rounded font-bold uppercase">
                      Llenado
                    </span>
                  </h3>
                  <div className="hidden lg:grid lg:grid-cols-12 gap-3 pb-2 border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider px-2">
                    <div className="lg:col-span-1 text-center">#</div>
                    <div className="lg:col-span-3">Tarea de verificación</div>
                    <div className="lg:col-span-4">Criterio de aceptación</div>
                    <div className="lg:col-span-1 text-center">HTTA</div>
                    <div className="lg:col-span-1">Estado</div>
                    <div className="lg:col-span-2">Observaciones</div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {renderChecklistRow("A1", "Fugas neumáticas en conexiones o tanque", "Sin burbujas en conexiones con jabón, sin sonido de fuga audible", "Sonido/Táctil", "a1")}
                    {renderChecklistRow("A2", "Estado físico del tanque receptor", "Sin corrosión severa, abolladuras o grietas estructurales", "Visual", "a2")}
                    {renderChecklistRow("A3", "Fijación y soportes del tanque", "Pernos de anclaje apretados. Tanque sin movimiento físico", "Llaves/Manual", "a3")}
                    {renderChecklistRow("A4", "Limpieza de válvula check / filtro", "Sin obstrucciones de agua, aceite o partículas sólidas", "Manual", "a4")}
                    {renderChecklistRow("A5", "Presión de alimentación neumática", "Rango según placa (normalmente 80-100 PSI)", "Manómetro", "a5")}
                    {renderChecklistRow("A6", "Funcionamiento de purga manual de condensado", "Drenar agua acumulada. Válvula cierra herméticamente", "Manual", "a6")}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-150/80 shadow-xs space-y-4">
                  <h3 className="text-base font-extrabold text-slate-800 border-b border-slate-100 pb-2 flex items-center justify-between">
                    <span>B. MECANISMO DE ACCIONAMIENTO (PISTÓN Y SELLOS)</span>
                    <span className="text-[10px] bg-amber-50 text-amber-600 border border-amber-100 px-2 py-0.5 rounded font-bold uppercase">
                      Interno
                    </span>
                  </h3>
                  <div className="hidden lg:grid lg:grid-cols-12 gap-3 pb-2 border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider px-2">
                    <div className="lg:col-span-1 text-center">#</div>
                    <div className="lg:col-span-3">Tarea de verificación</div>
                    <div className="lg:col-span-4">Criterio de aceptación</div>
                    <div className="lg:col-span-1 text-center">HTTA</div>
                    <div className="lg:col-span-1">Estado</div>
                    <div className="lg:col-span-2">Observaciones</div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {renderChecklistRow("B1", "Recorrido libre del pistón interno", "Desplazamiento suave sin atoramientos ni ruidos metálicos", "Manual/Oído", "b1")}
                    {renderChecklistRow("B2", "Estado físico del resorte de retorno", "Resorte entero, sin fracturas ni pérdida notable de tensión", "Visual", "b2")}
                    {renderChecklistRow("B3", "Inspección de sello de pistón (O-ring/quadring)", "Sello flexible, sin cortes, desgaste irregular o grietas", "Táctil/Visual", "b3")}
                    {renderChecklistRow("B4", "Inspección de asiento de sello (poliuretano)", "Asiento plano, sin marcas de impacto profundo o deformación", "Visual", "b4")}
                    {renderChecklistRow("B5", "Lubricación de cilindro y pistón", "Película ligera de grasa base silicón/neumática. Sin exceso", "Táctil", "b5")}
                    {renderChecklistRow("B6", "Estado de guías de teflón/bandas de desgaste", "Guías completas, sin rebabas ni incrustaciones de partículas", "Visual", "b6")}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-150/80 shadow-xs space-y-4">
                  <h3 className="text-base font-extrabold text-slate-800 border-b border-slate-100 pb-2 flex items-center justify-between">
                    <span>C. SISTEMA DE PILOTAJE (SOLENOIDE, PURGA Y ESCAPE)</span>
                    <span className="text-[10px] bg-rose-50 text-rose-600 border border-rose-100 px-2 py-0.5 rounded font-bold uppercase">
                      Válvulas
                    </span>
                  </h3>
                  <div className="hidden lg:grid lg:grid-cols-12 gap-3 pb-2 border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider px-2">
                    <div className="lg:col-span-1 text-center">#</div>
                    <div className="lg:col-span-3">Tarea de verificación</div>
                    <div className="lg:col-span-4">Criterio de aceptación</div>
                    <div className="lg:col-span-1 text-center">HTTA</div>
                    <div className="lg:col-span-1">Estado</div>
                    <div className="lg:col-span-2">Observaciones</div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {renderChecklistRow("C1", "Funcionamiento eléctrico de bobina solenoide", "Se energiza correctamente, zumbido normal, sin sobrecalentamiento", "Multímetro", "c1")}
                    {renderChecklistRow("C2", "Estado físico del cableado y conector DIN", "Aislamiento sano, prensaestopas apretado, conector seco", "Visual", "c2")}
                    {renderChecklistRow("C3", "Fugas de aire en válvula piloto/solenoide", "Sin fugas en reposo ni en accionamiento", "Oído/Jabón", "c3")}
                    {renderChecklistRow("C4", "Velocidad de escape rápido (válvula QRV)", "Descompresión instantánea al cortar señal piloto", "Oído", "c4")}
                    {renderChecklistRow("C5", "Estado del diafragma de escape rápido", "Sin perforaciones, flexible, asiento limpio de grasa dura", "Visual/Táctil", "c5")}
                    {renderChecklistRow("C6", "Estado del silenciador de escape", "Limpio, no tapado por polvo/aceite, hilos de rosca sanos", "Visual", "c6")}
                    {renderChecklistRow("C7", "Verificación del botón de accionamiento manual", "Permite activar piloto mecánicamente. Retorna solo", "Manual", "c7")}
                    {renderChecklistRow("C8", "Limpieza de orificio de purga o venteo", "Libre de suciedad, nidos de insectos o grasa acumulada", "Aguja/Visual", "c8")}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-150/80 shadow-xs space-y-4">
                  <h3 className="text-base font-extrabold text-slate-800 border-b border-slate-100 pb-2 flex items-center justify-between">
                    <span>D. TEMPORIZACIÓN Y SECUENCIA DE DISPAROS</span>
                    <span className="text-[10px] bg-indigo-50 text-indigo-600 border border-indigo-100 px-2 py-0.5 rounded font-bold uppercase">
                      Ciclos
                    </span>
                  </h3>
                  <div className="hidden lg:grid lg:grid-cols-12 gap-3 pb-2 border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider px-2">
                    <div className="lg:col-span-1 text-center">#</div>
                    <div className="lg:col-span-3">Tarea de verificación</div>
                    <div className="lg:col-span-4">Criterio de aceptación</div>
                    <div className="lg:col-span-1 text-center">HTTA</div>
                    <div className="lg:col-span-1">Estado</div>
                    <div className="lg:col-span-2">Observaciones</div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {renderChecklistRow("D1", "Secuencia de disparo en PLC/temporizador", "Orden de cañones correcto. Sin cañones saltados o fuera de secuencia", "HMI/PLC", "d1")}
                    {renderChecklistRow("D2", "Tiempo del pulso de apertura del solenoide", "0.20–0.35 seg según modelo. Anotar valor real en observaciones", "HMI", "d2")}
                    {renderChecklistRow("D3", "Intervalo mínimo entre disparos", "≥ tiempo de llenado del tanque. Sin disparos con tanque parcial", "HMI", "d3")}
                  </div>
                </div>
              </div>

              {/* Resumen de campos booleanos */}
              <div className="bg-slate-50/50 p-5 rounded-xl border border-slate-100 space-y-3.5">
                <h3 className="text-xs font-bold text-slate-450 uppercase tracking-wider">
                  Acciones o Fallas Detectadas
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {[
                    { label: "Disparo débil o sin disparo", key: "disparoDebil" },
                    { label: "Presión fuera de rango", key: "presionFueraRango" },
                    { label: "Fugas neumáticas", key: "fugasNeumaticas" },
                    { label: "Tiempo de llenado excesivo", key: "tiempoLlenadoExcesivo" },
                    { label: "Solenoide sin respuesta", key: "solenoideSinRespuesta" },
                    { label: "Tornillos sueltos", key: "tornillosSueltos" },
                    { label: "Manómetro ausente o dañado", key: "manometroDañado" },
                    { label: "Silenciador faltante o dañado", key: "silenciadorDañado" },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 p-3.5 bg-white border border-slate-200/85 rounded-xl hover:bg-slate-100/50 hover:border-slate-300 cursor-pointer transition-all"
                    >
                      <input
                        type="checkbox"
                        checked={(data as any)[item.key] ?? false}
                        onChange={(e) =>
                          handleChange(item.key as any, e.target.checked)
                        }
                        className="rounded border-slate-350 text-brand-600 focus:ring-brand-500 h-4.5 w-4.5"
                      />
                      <span className="text-sm font-semibold text-slate-700">
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Notas adicionales */}
              <div className="space-y-4.5">
                <label className="block">
                  <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">
                    Observaciones / Acción Tomada
                  </span>
                  <textarea
                    rows={3}
                    className="mt-1.5 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-slate-700"
                    value={data?.observaciones ?? ""}
                    onChange={(e) => handleChange("observaciones", e.target.value)}
                  />
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4.5">
                  <label className="block">
                    <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">
                      Técnico
                    </span>
                    <input
                      type="text"
                      className="mt-1.5 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold text-slate-700"
                      value={data?.tecnico ?? ""}
                      onChange={(e) => handleChange("tecnico", e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">
                      Firma
                    </span>
                    <input
                      type="text"
                      className="mt-1.5 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold text-slate-700"
                      value={data?.firma ?? ""}
                      onChange={(e) => handleChange("firma", e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-450 uppercase tracking-wider">
                      Hora Registro
                    </span>
                    <input
                      type="datetime-local"
                      className="mt-1.5 w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all font-semibold text-slate-700"
                      value={
                        data?.hora
                          ? new Date(data.hora).toISOString().slice(0, 16)
                          : ""
                      }
                      onChange={(e) => handleChange("hora", e.target.value)}
                    />
                  </label>
                </div>
              </div>
            </>
          ) : (
            /* Línea de Tiempo / Bitácora consolidada */
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-450 uppercase tracking-wider">
                Bitácora de Eventos Unificada
              </h3>

              {loadingTimeline ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-450 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mb-2" />
                  <span className="text-sm font-bold">Cargando bitácora de eventos...</span>
                </div>
              ) : timeline.length === 0 ? (
                <div className="text-center py-12 text-slate-400 bg-slate-50 border border-dashed border-slate-200 rounded-xl">
                  No hay registros de inspecciones o mantenimientos para este cañón.
                </div>
              ) : (
                <div className="relative border-l border-slate-200 ml-3.5 pl-6 space-y-6">
                  {timeline.map((evt) => {
                    const isMaint = evt.tipo === "mantenimiento";
                    return (
                      <div key={evt.id} className="relative">
                        {/* Indicador lateral */}
                        <div className={`absolute -left-[35px] top-1 p-1.5 rounded-full border shadow-sm ${
                          isMaint 
                            ? "bg-brand-600 text-white border-brand-600" 
                            : "bg-emerald-600 text-white border-emerald-600"
                        }`}>
                          {isMaint ? <Wrench size={14} /> : <ClipboardList size={14} />}
                        </div>

                        {/* Contenido del evento */}
                        <div className="bg-white p-4.5 rounded-xl border border-slate-200 shadow-2xs space-y-2">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <span className={`text-xs font-extrabold uppercase px-2 py-0.5 rounded ${
                              isMaint ? "bg-brand-50 text-brand-700 border border-brand-100" : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                            }`}>
                              {isMaint ? "Mantenimiento Registrado" : "Inspección de Campo"}
                            </span>
                            
                            <span className="text-xs text-slate-400 flex items-center gap-1 font-semibold">
                              <Calendar size={12} />
                              {new Date(evt.fecha).toLocaleDateString()} {new Date(evt.fecha).toLocaleTimeString(undefined, {hour: '2-digit', minute:'2-digit'})}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 text-xs text-slate-400 font-semibold mb-1">
                            <User size={11} />
                            <span>Registrado por: <strong>{evt.usuario}</strong></span>
                          </div>

                          <p className="text-sm font-semibold text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100 italic">
                            "{evt.observacion}"
                          </p>

                          {evt.detalles && evt.detalles.length > 0 && (
                            <div className="pt-2.5 border-t border-dashed border-slate-100 space-y-1.5">
                              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">
                                {isMaint ? "Detalle de intervenciones:" : "Fallas detectadas en checklist:"}
                              </span>
                              <ul className="space-y-1 pl-4 list-disc text-xs text-slate-600">
                                {evt.detalles.map((det: string, idx: number) => (
                                  <li key={idx} className="font-semibold leading-relaxed">
                                    {det}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white px-6 py-4 border-t border-slate-100 flex justify-end gap-3 z-25">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition font-semibold text-sm cursor-pointer"
            disabled={saving}
          >
            Cancelar
          </button>
          {activeTab === "ficha" && (
            <button
              type="button"
              onClick={handleSave}
              className="px-6 py-2.5 rounded-xl bg-brand-600 text-white hover:bg-brand-700 transition font-bold text-sm shadow-lg shadow-brand-500/10 flex items-center justify-center min-w-[120px] cursor-pointer"
              disabled={saving}
            >
              {saving ? "Guardando…" : "Guardar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
