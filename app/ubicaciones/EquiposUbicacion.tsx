"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EstadoEquipo } from "@/app/components/EstadoEquipo";
import { fechaCorta } from "@/lib/ordenes-tipos";

type EquipoUbicacion = {
  id: number;
  codigo: string;
  serie: string | null;
  estado: string;
  modelo: { nombre: string };
  tipoEquipo: { nombre: string };
  ultimaInspeccion: string | null;
};

const enlace = (id: number) => `/equipos?equipo=${id}`;

/** Equipos de una ubicación en el orden del recorrido: tabla desde 768 px, tarjetas en el teléfono. */
export default function EquiposUbicacion({ ubicacionId }: { ubicacionId: number }) {
  const [equipos, setEquipos] = useState<EquipoUbicacion[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    fetch(`/api/ubicaciones/${ubicacionId}/equipos`)
      .then(async (r) => {
        const datos = await r.json().catch(() => null);
        if (!r.ok) throw new Error(datos?.message || "No se pudieron cargar los equipos");
        if (vigente) setEquipos(datos);
      })
      .catch((e) => vigente && setError(e instanceof Error ? e.message : "No se pudieron cargar los equipos"));
    return () => {
      vigente = false;
    };
  }, [ubicacionId]);

  const titulo = (
    <div className="flex items-baseline justify-between gap-2">
      <h3 className="text-xs text-gray-400 uppercase font-semibold">
        Equipos{equipos ? ` (${equipos.length})` : ""}
      </h3>
      {equipos && equipos.some((e) => e.estado.toLowerCase() === "inactivo") && (
        <span className="text-[11px] text-gray-400">Los inactivos no entran en las jornadas</span>
      )}
    </div>
  );

  if (error) {
    return (
      <section className="space-y-2">
        {titulo}
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
      </section>
    );
  }
  if (!equipos) {
    return (
      <section className="space-y-2">
        {titulo}
        <p className="py-6 text-center text-sm text-gray-400">Cargando equipos…</p>
      </section>
    );
  }
  if (equipos.length === 0) {
    return (
      <section className="space-y-2">
        {titulo}
        <p className="rounded-xl border border-dashed border-gray-200 py-6 text-center text-sm text-gray-400">
          Esta ubicación todavía no tiene equipos.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-2">
      {titulo}

      {/* Teléfono: tarjetas */}
      <ul className="md:hidden space-y-2">
        {equipos.map((e) => (
          <li key={e.id}>
            <Link
              href={enlace(e.id)}
              className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white px-3 py-2.5 active:bg-brand-50/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-bold text-brand-700">{e.codigo}</span>
                  <EstadoEquipo estado={e.estado} className="ml-auto shrink-0" />
                </div>
                <p className="truncate text-xs text-gray-600">
                  {e.modelo.nombre}
                  {e.serie ? ` · Serie ${e.serie}` : ""}
                </p>
                <p className="text-[11px] text-gray-400">
                  Última inspección: {e.ultimaInspeccion ? fechaCorta(e.ultimaInspeccion) : "nunca"}
                </p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-gray-300" />
            </Link>
          </li>
        ))}
      </ul>

      {/* Desde 768 px: tabla */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-gray-100">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50/70 text-xs font-semibold uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-3 py-2">Código</th>
              <th className="px-3 py-2">Modelo</th>
              <th className="px-3 py-2">Serie</th>
              <th className="px-3 py-2">Estado</th>
              <th className="px-3 py-2 whitespace-nowrap">Última inspección</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {equipos.map((e) => (
              <tr key={e.id} className="hover:bg-brand-50/30">
                <td className="px-3 py-2">
                  <Link href={enlace(e.id)} className="font-bold text-brand-700 hover:underline">
                    {e.codigo}
                  </Link>
                </td>
                <td className="px-3 py-2 text-gray-700">
                  {e.modelo.nombre}
                  <span className="block text-[11px] text-gray-400">{e.tipoEquipo.nombre}</span>
                </td>
                <td className="px-3 py-2 text-gray-600">{e.serie || <span className="text-gray-300">—</span>}</td>
                <td className="px-3 py-2">
                  <EstadoEquipo estado={e.estado} />
                </td>
                <td className="px-3 py-2 whitespace-nowrap text-gray-600">
                  {e.ultimaInspeccion ? fechaCorta(e.ultimaInspeccion) : <span className="text-gray-400">Nunca</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
