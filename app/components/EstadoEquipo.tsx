/** Etiqueta del estado de un equipo: activo, mantenimiento o inactivo. */
export function claseEstadoEquipo(estado: string) {
  switch (estado.toLowerCase()) {
    case "activo":
      return "bg-green-50 text-green-700 border border-green-200";
    case "mantenimiento":
      return "bg-amber-50 text-amber-700 border border-amber-200";
    case "inactivo":
      return "bg-red-50 text-red-700 border border-red-200";
    default:
      return "bg-gray-50 text-gray-700 border border-gray-200";
  }
}

export function EstadoEquipo({ estado, className = "" }: { estado: string; className?: string }) {
  return (
    <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${claseEstadoEquipo(estado)} ${className}`}>
      {estado.charAt(0).toUpperCase() + estado.slice(1)}
    </span>
  );
}
