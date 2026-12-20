import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import DespieceInteractivo from '@/app/components/canon/DespieceInteractivo';
import { CANONES_DISPONIBLES } from '@/lib/canones-data';

export const metadata = {
  title: 'Despiece Interactivo | Sistema de Cañones',
  description: 'Diagrama interactivo de componentes y partes de cañones',
};

interface PageProps {
  searchParams: Promise<{ from?: string; modelo?: string }>;
}

export default async function PaginaDespiece({ searchParams }: PageProps) {
  const params = await searchParams;
  const isFromMantenimiento = params?.from === 'mantenimiento';
  const modeloKey = (params?.modelo || 'destroyer').toLowerCase();

  const canonActual = CANONES_DISPONIBLES[modeloKey] || CANONES_DISPONIBLES['destroyer'];

  const returnHref = isFromMantenimiento ? '/mantenimiento' : '/canones';
  const returnLabel = isFromMantenimiento ? 'Volver a Mantenimiento' : 'Volver a Cañones';

  return (
    <main className="space-y-3 pb-8">
      {/* Botón de retorno dinámico */}
      <div>
        <Link
          href={returnHref}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/70 px-3 py-1.5 rounded-lg border border-blue-200/60 transition-all cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>{returnLabel}</span>
        </Link>
      </div>

      <DespieceInteractivo
        canonId={canonActual.id}
        imageSrc={canonActual.imagen}
        imagenes={canonActual.imagenes}
        vistas={canonActual.vistas}
        initialPiezas={canonActual.piezas}
        titulo={`Diagrama de Despiece - ${canonActual.nombre}`}
        subtitulo={canonActual.subtitulo || 'Selecciona cualquier componente en el diagrama o en la lista para ver sus detalles'}
      />
    </main>
  );
}
