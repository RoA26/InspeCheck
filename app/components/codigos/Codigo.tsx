import { AlertTriangle } from "lucide-react";
import { CLASE_ESTADO, ETIQUETA_ESTADO, SIN_CODIGO, requiereAviso, type EstadoCodigo } from "@/lib/codigos";

/** Etiqueta de color con el estado del código (dudoso en ámbar). */
export function EtiquetaEstado({ estado, compacta }: { estado: EstadoCodigo; compacta?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold whitespace-nowrap ${CLASE_ESTADO[estado]} ${
        compacta ? "px-1.5 py-0 text-[10px]" : "px-2 py-0.5 text-[11px]"
      }`}
    >
      {ETIQUETA_ESTADO[estado]}
    </span>
  );
}

/** Código de cliente, «sin código» si falta, y aviso si está por revisar o es dudoso. */
export function CodigoCliente({ codigo, estado }: { codigo: string | null | undefined; estado?: EstadoCodigo | null }) {
  if (!codigo) return <span className="text-xs italic text-gray-400">{SIN_CODIGO}</span>;
  const aviso = requiereAviso(estado);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="font-mono text-sm font-semibold text-graphite-900">{codigo}</span>
      {aviso && estado && (
        <span
          title={estado === "DUDOSO" ? "Código dudoso: confírmalo con el cliente" : "Código por revisar"}
          className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 text-[10px] font-semibold ${CLASE_ESTADO[estado]}`}
        >
          <AlertTriangle size={10} aria-hidden />
          {ETIQUETA_ESTADO[estado]}
        </span>
      )}
    </span>
  );
}
