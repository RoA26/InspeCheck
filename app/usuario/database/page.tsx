"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import {
  Database,
  Download,
  Upload,
  ShieldAlert,
  CheckCircle,
  RefreshCw,
  AlertTriangle,
  ChevronLeft,
} from "lucide-react";

export default function DatabaseConfigPage() {
  const router = useRouter();
  const authRole = useAuthStore((state) => state.role);
  const [mensaje, setMensaje] = useState<{ tipo: "success" | "error"; texto: string } | null>(null);

  // Importar Backup
  const [archivoBackup, setArchivoBackup] = useState<File | null>(null);
  const [restaurando, setRestaurando] = useState(false);

  useEffect(() => {
    // Redirigir si no es admin
    if (authRole && authRole !== "admin") {
      router.push("/");
    }
  }, [authRole, router]);

  const handleExportarBackup = () => {
    window.open("/api/backup/export", "_blank");
  };

  const handleImportarBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archivoBackup) return;

    const confirmar = confirm(
      "¡ATENCIÓN! Restaurar una copia de seguridad eliminará todos los datos actuales del sistema y los reemplazará con los del archivo. ¿Estás completamente seguro de continuar?"
    );
    if (!confirmar) return;

    setRestaurando(true);
    setMensaje(null);

    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const jsonText = event.target?.result as string;
          const backupData = JSON.parse(jsonText);

          const res = await fetch("/api/backup/import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(backupData),
          });
          const data = await res.json();

          if (!res.ok) throw new Error(data.message || "Error al restaurar el backup.");

          setMensaje({ tipo: "success", texto: "Copia de seguridad restaurada con éxito." });
          setArchivoBackup(null);
        } catch (err: any) {
          setMensaje({ tipo: "error", texto: "Formato de archivo inválido o error: " + err.message });
        } finally {
          setRestaurando(false);
        }
      };
      reader.readAsText(archivoBackup);
    } catch (err: any) {
      setMensaje({ tipo: "error", texto: "Error al leer el archivo: " + err.message });
      setRestaurando(false);
    }
  };

  if (authRole && authRole !== "admin") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] text-red-500 gap-2">
        <ShieldAlert size={40} />
        <p className="font-bold">Acceso Denegado. Solo administradores pueden ver esta sección.</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 max-w-4xl mx-auto sm:px-4 text-gray-900">
      
      {/* Botón de Atrás y Encabezado */}
      <div className="space-y-2">
        <button
          onClick={() => router.push("/usuario")}
          className="flex items-center gap-1 text-gray-500 hover:text-gray-800 font-bold text-xs transition-colors"
        >
          <ChevronLeft size={16} />
          <span>Volver a Usuarios</span>
        </button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Database className="text-amber-600" size={32} />
              Copia de Seguridad y Restauración
            </h1>
            <p className="text-base text-gray-500 mt-1">
              Exporta y restaura la base de datos completa del sistema.
            </p>
          </div>
        </div>
      </div>

      {mensaje && (
        <div
          className={`rounded-xl border p-4 text-base flex items-center gap-2 ${
            mensaje.tipo === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {mensaje.tipo === "success" ? <CheckCircle size={20} /> : <ShieldAlert size={20} />}
          <span className="font-semibold">{mensaje.texto}</span>
        </div>
      )}

      {/* Grid de Operaciones de Base de Datos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Card: Exportar */}
        <div className="bg-white p-6 rounded-2xl border border-gray-150 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Download className="text-brand-600" size={24} />
              <h2 className="text-lg font-black text-gray-800">Exportar Datos</h2>
            </div>
            <p className="text-sm text-gray-500 leading-relaxed">
              Descarga una copia completa de toda la información del sistema (usuarios, ubicaciones, equipos, checklists e historial de inspecciones) en un archivo en formato JSON.
            </p>
            <p className="text-xs text-gray-500 leading-relaxed">
              Incluye las imágenes de los planos de despiece. Las fotos de las piezas en falla no se incluyen: quedan en la carpeta de archivos del servidor (uploads).
            </p>
          </div>
          <button
            onClick={handleExportarBackup}
            className="w-full flex items-center justify-center gap-2 py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-md transition-all text-sm mt-4"
          >
            <Download size={16} />
            <span>Exportar Base de Datos</span>
          </button>
        </div>

        {/* Card: Importar/Restaurar */}
        <div className="bg-white p-6 rounded-2xl border border-gray-150 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="text-amber-600" size={24} />
            <h2 className="text-lg font-black text-gray-800">Importar Datos</h2>
          </div>
          <p className="text-sm text-gray-500 leading-relaxed">
            Sube un archivo de copia de seguridad JSON previamente exportado para restaurar el estado del sistema. 
          </p>
          
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs text-amber-700 flex items-start gap-2.5">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <p className="font-semibold leading-normal">
              Esta acción sobrescribirá todos los registros actuales. Asegúrate de tener una copia de seguridad antes de proceder.
            </p>
          </div>

          <form onSubmit={handleImportarBackup} className="space-y-4 pt-2">
            <input
              type="file"
              accept=".json"
              onChange={(e) => setArchivoBackup(e.target.files?.[0] || null)}
              className="w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200 file:cursor-pointer"
              required
            />

            <button
              type="submit"
              disabled={!archivoBackup || restaurando}
              className="w-full flex items-center justify-center gap-2 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-md transition-all text-sm disabled:opacity-50"
            >
              {restaurando ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Restaurando...</span>
                </>
              ) : (
                <>
                  <Upload size={16} />
                  <span>Restaurar Copia de Seguridad</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
