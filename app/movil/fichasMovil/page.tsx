"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, FileText, Search } from "lucide-react";
import { BotonMenu } from "@/app/components/CajonMenu";

type EquipoFila = {
  id: number;
  codigo: string;
  serie: string | null;
  orden: number;
  modelo: { nombre: string };
  ubicacion: { nombre: string };
  tipoEquipo: { nombre: string };
};

const normal = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Fichas PDF de los equipos desde el teléfono: buscar y abrir. */
export default function FichasMovilPage() {
  const router = useRouter();
  const [equipos, setEquipos] = useState<EquipoFila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [ubicacion, setUbicacion] = useState("");

  useEffect(() => {
    let vigente = true;
    fetch("/api/equipos", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("No se pudieron cargar los equipos");
        const data = await res.json();
        if (vigente) setEquipos(Array.isArray(data) ? data : (data.equipos ?? []));
      })
      .catch((e) => vigente && setError(e instanceof Error ? e.message : "No se pudieron cargar los equipos"))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, []);

  const ubicaciones = useMemo(
    () => [...new Set(equipos.map((e) => e.ubicacion.nombre))].sort((a, b) => a.localeCompare(b, "es")),
    [equipos],
  );

  const visibles = useMemo(() => {
    const q = normal(busqueda.trim());
    return equipos
      .filter((e) => !ubicacion || e.ubicacion.nombre === ubicacion)
      .filter(
        (e) =>
          !q ||
          normal(`${e.codigo} ${e.serie ?? ""} ${e.modelo.nombre} ${e.tipoEquipo.nombre} ${e.ubicacion.nombre}`).includes(q),
      )
      .sort((a, b) => a.ubicacion.nombre.localeCompare(b.ubicacion.nombre, "es") || a.orden - b.orden);
  }, [equipos, busqueda, ubicacion]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-100 px-4 py-2.5 flex items-center justify-between gap-2 shadow-xs">
        <button
          onClick={() => router.push("/movil/homeMovil")}
          className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900 text-sm font-bold"
        >
          <ChevronLeft size={18} />
          <span>Atrás</span>
        </button>
        <span className="text-lg font-extrabold text-slate-900">Fichas de equipos</span>
        <BotonMenu className="-mr-2" />
      </header>

      <main className="flex-1 p-4 max-w-md mx-auto w-full space-y-3">
        <p className="text-sm text-slate-500">
          Toca un equipo para abrir su ficha en PDF: datos, piezas con sus códigos, fallas, inspecciones, mantenimientos y planos.
        </p>
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por código, serie o modelo"
            aria-label="Buscar equipo"
            className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>
        {ubicaciones.length > 1 && (
          <select
            value={ubicacion}
            onChange={(e) => setUbicacion(e.target.value)}
            aria-label="Ubicación"
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          >
            <option value="">Todas las ubicaciones</option>
            {ubicaciones.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        )}

        {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {cargando ? (
          <p className="text-sm text-slate-400">Cargando equipos…</p>
        ) : visibles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
            {equipos.length === 0 ? "No hay equipos registrados." : "Ningún equipo coincide con la búsqueda."}
          </p>
        ) : (
          <ul className="space-y-2">
            {visibles.map((e) => (
              <li key={e.id}>
                <a
                  href={`/api/equipos/${e.id}/ficha`}
                  target="_blank"
                  rel="noopener"
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3.5 shadow-xs hover:bg-slate-50 active:bg-slate-100"
                >
                  <span className="rounded-lg border border-brand-100 bg-brand-50 p-2 text-brand-600">
                    <FileText size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold text-slate-900">{e.codigo}</span>
                    <span className="block truncate text-sm text-slate-500">
                      {e.tipoEquipo.nombre} · {e.modelo.nombre}
                      {e.serie ? ` · ${e.serie}` : ""}
                    </span>
                    <span className="block truncate text-xs text-slate-400">{e.ubicacion.nombre}</span>
                  </span>
                  <span className="shrink-0 text-xs font-bold text-brand-700">PDF</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
