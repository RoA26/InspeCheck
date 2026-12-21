"use client";

import { Download, FileText } from "lucide-react";
import { BRAND } from "@/lib/brand";

type Ubicacion = {
  id?: number;
  nombre: string;
};

type Usuario = {
  id?: number;
  user: string;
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
  usuario: Usuario;
  ubicacion: Ubicacion;
};

type ChecklistItem = {
  nombre: string;
  descripcion: string | null;
  tipo: string;
  critico: boolean;
};

type RespuestaChecklist = {
  id: number;
  estado: string;
  observacion: string | null;
  item: ChecklistItem;
};

type InspeccionDetail = {
  id: number;
  equipoId: number;
  observacion: string | null;
  equipo: {
    codigo: string;
    serie: string | null;
    modelo: {
      nombre: string;
    };
  };
  respuestas: RespuestaChecklist[];
};

type ImpresionProps = {
  jornada: Jornada;
  detalles: InspeccionDetail[];
};

export default function Impresion({ jornada, detalles }: ImpresionProps) {
  const exportarAExcel = async () => {
    try {
      const res = await fetch(`/api/reportes/inspeccion/${jornada.id}/excel`);
      if (!res.ok) {
        throw new Error("No se pudo generar el archivo de Excel");
      }

      const blob = await res.blob();

      const fechaJornada = new Date(jornada.fecha);
      const day = String(fechaJornada.getUTCDate()).padStart(2, "0");
      const month = String(fechaJornada.getUTCMonth() + 1).padStart(2, "0");
      const year = fechaJornada.getUTCFullYear();
      const fechaFormateada = `${day}/${month}/${year}`;

      const cleanUbicacion = jornada.ubicacion.nombre
        .replace(/[^a-zA-Z0-9]/g, "_")
        .slice(0, 10);
      const cleanFecha = fechaFormateada.replace(/\//g, "-");
      const filename = `Inspeccion_${jornada.id}_${cleanUbicacion}_${cleanFecha}.xlsx`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error: any) {
      alert("Error al descargar el Excel Oficial: " + error.message);
    }
  };

  const exportarAPDF = async () => {
    try {
      const res = await fetch(`/api/reportes/inspeccion/${jornada.id}/pdf`);
      if (!res.ok) {
        // El servidor explica el motivo (por ejemplo, otra conversión en curso)
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "No se pudo generar el archivo PDF");
      }

      const blob = await res.blob();

      const fechaJornada = new Date(jornada.fecha);
      const day = String(fechaJornada.getUTCDate()).padStart(2, "0");
      const month = String(fechaJornada.getUTCMonth() + 1).padStart(2, "0");
      const year = fechaJornada.getUTCFullYear();
      const fechaFormateada = `${day}-${month}-${year}`;

      const cleanUbicacion = jornada.ubicacion.nombre
        .replace(/[^a-zA-Z0-9]/g, "_")
        .slice(0, 10);
      const filename = `Inspeccion_${jornada.id}_${cleanUbicacion}_${fechaFormateada}.pdf`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error: any) {
      alert("Error al descargar el PDF: " + error.message);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Botón Excel */}
      <button
        onClick={exportarAExcel}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer"
        title={`Descargar Excel oficial ${BRAND.nombre}`}
      >
        <Download size={14} />
        <span className="hidden sm:inline">Exportar Excel (Formato Oficial)</span>
        <span className="sm:hidden">Excel</span>
      </button>

      {/* Botón PDF 
      <button
        onClick={exportarAPDF}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer border border-slate-600"
        title={`Descargar PDF oficial ${BRAND.nombre}`}
      >
        <FileText size={14} />
        <span>Exportar PDF (Formato Oficial)</span>
      </button>
      */}
    </div>
  );
}