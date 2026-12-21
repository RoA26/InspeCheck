import {
  Boxes,
  Cog,
  Container,
  Cpu,
  Droplets,
  Factory,
  Fan,
  Flame,
  Forklift,
  Gauge,
  Package,
  Thermometer,
  Truck,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";

// Íconos disponibles para los tipos de equipo. La clave es lo que se guarda en TipoEquipo.icono.
export const ICONOS_EQUIPO: Record<string, { icono: LucideIcon; etiqueta: string }> = {
  cog: { icono: Cog, etiqueta: "Engranaje" },
  wind: { icono: Wind, etiqueta: "Aire" },
  fan: { icono: Fan, etiqueta: "Ventilador" },
  gauge: { icono: Gauge, etiqueta: "Presión" },
  zap: { icono: Zap, etiqueta: "Eléctrico" },
  flame: { icono: Flame, etiqueta: "Térmico" },
  droplets: { icono: Droplets, etiqueta: "Fluidos" },
  thermometer: { icono: Thermometer, etiqueta: "Temperatura" },
  cpu: { icono: Cpu, etiqueta: "Control" },
  factory: { icono: Factory, etiqueta: "Planta" },
  container: { icono: Container, etiqueta: "Tanque" },
  boxes: { icono: Boxes, etiqueta: "Almacén" },
  package: { icono: Package, etiqueta: "Empaque" },
  forklift: { icono: Forklift, etiqueta: "Montacargas" },
  truck: { icono: Truck, etiqueta: "Vehículo" },
  wrench: { icono: Wrench, etiqueta: "Herramienta" },
};

export function IconoTipoEquipo({
  nombre,
  size = 18,
  className,
}: {
  nombre?: string | null;
  size?: number;
  className?: string;
}) {
  const Icono = (nombre && ICONOS_EQUIPO[nombre]?.icono) || Cog;
  return <Icono size={size} className={className} aria-hidden="true" />;
}
