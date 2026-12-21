import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import DespieceInteractivo from '@/app/components/equipo/DespieceInteractivo';
import { DIAGRAMAS_DESPIECE } from '@/lib/despiece-data';

export const metadata = {
  title: 'Despiece Interactivo | Sistema de Equipos',
  description: 'Diagrama interactivo de componentes y partes de equipos',
};

interface PageProps {
  searchParams: Promise<{ from?: string; modelo?: string }>;
}

export default async function PaginaDespiece({ searchParams }: PageProps) {
  const params = await searchParams;
  const isFromMantenimiento = params?.from === 'mantenimiento';
  const modeloKey = (params?.modelo || 'destroyer').toLowerCase();

  const equipoActual = DIAGRAMAS_DESPIECE[modeloKey] || DIAGRAMAS_DESPIECE['destroyer'];

  const returnHref = isFromMantenimiento ? '/mantenimiento' : '/equipos';
  const returnLabel = isFromMantenimiento ? 'Volver a Mantenimiento' : 'Volver a Equipos';

  return (
    <main className="space-y-3 pb-8">
      {/* Botón de retorno dinámico */}
      <div>
        <Link
          href={returnHref}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 bg-brand-50 hover:bg-brand-100/70 px-3 py-1.5 rounded-lg border border-brand-200/60 transition-all cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>{returnLabel}</span>
        </Link>
      </div>

      <DespieceInteractivo
        clave={equipoActual.id}
        imageSrc={equipoActual.imagen}
        imagenes={equipoActual.imagenes}
        vistas={equipoActual.vistas}
        initialPiezas={equipoActual.piezas}
        titulo={`Diagrama de Despiece - ${equipoActual.nombre}`}
        subtitulo={equipoActual.subtitulo || 'Selecciona cualquier componente en el diagrama o en la lista para ver sus detalles'}
      />
    </main>
  );
}
