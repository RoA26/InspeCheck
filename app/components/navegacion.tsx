// Entradas del menú, con los roles que las ven. Las usan el menú lateral de
// escritorio, el cajón del móvil y la barra de accesos rápidos, para que las
// tres muestren lo mismo. Los roles siguen los permisos de middleware.ts.
import type { LucideIcon } from "lucide-react";
import {
  ClipboardCheck,
  ClipboardList,
  Factory,
  FileText,
  ImageIcon,
  LayoutDashboard,
  MapPin,
  Shapes,
  ShoppingCart,
  Smartphone,
  Tags,
  UserCog,
  Wrench,
} from "lucide-react";

export type EntradaMenu = {
  href: string;
  etiqueta: string;
  icono: LucideIcon;
  roles: string[];
  activo: (pathname: string) => boolean;
};

export type SeccionMenu = { titulo: string; entradas: EntradaMenu[] };

const TODOS = ["admin", "usuario", "ingeniero"];
const OPERACION = ["admin", "usuario"];
const ADMIN = ["admin"];

export const SECCIONES_MENU: SeccionMenu[] = [
  {
    titulo: "Menú Principal",
    entradas: [
      { href: "/dashboard", etiqueta: "Dashboard", icono: LayoutDashboard, roles: TODOS, activo: (p) => p === "/dashboard" },
      { href: "/inspeccion", etiqueta: "Inspección", icono: ClipboardCheck, roles: OPERACION, activo: (p) => p === "/inspeccion" },
      { href: "/mantenimiento", etiqueta: "Mantenimiento", icono: Wrench, roles: OPERACION, activo: (p) => p.startsWith("/mantenimiento") },
      { href: "/ubicaciones", etiqueta: "Ubicaciones", icono: MapPin, roles: OPERACION, activo: (p) => p === "/ubicaciones" },
      { href: "/equipos", etiqueta: "Equipos", icono: Factory, roles: OPERACION, activo: (p) => p.startsWith("/equipos") },
      { href: "/checklist", etiqueta: "Checklist", icono: ClipboardList, roles: OPERACION, activo: (p) => p === "/checklist" },
    ],
  },
  {
    titulo: "Reportes",
    entradas: [
      { href: "/reportes", etiqueta: "Reportes", icono: FileText, roles: TODOS, activo: (p) => p === "/reportes" },
      { href: "/ordenes-compra", etiqueta: "Órdenes", icono: ShoppingCart, roles: TODOS, activo: (p) => p.startsWith("/ordenes-compra") },
    ],
  },
  {
    titulo: "Otros",
    entradas: [
      {
        href: "/configuracion/tipos-equipo",
        etiqueta: "Tipos de equipo",
        icono: Shapes,
        roles: ADMIN,
        activo: (p) =>
          p.startsWith("/configuracion") &&
          !p.startsWith("/configuracion/catalogos-codigos") &&
          !p.startsWith("/configuracion/logos"),
      },
      { href: "/configuracion/catalogos-codigos", etiqueta: "Códigos", icono: Tags, roles: ADMIN, activo: (p) => p.startsWith("/configuracion/catalogos-codigos") },
      { href: "/configuracion/logos", etiqueta: "Logo de la empresa", icono: ImageIcon, roles: ADMIN, activo: (p) => p.startsWith("/configuracion/logos") },
      { href: "/usuario", etiqueta: "Usuario Config", icono: UserCog, roles: ADMIN, activo: (p) => p.startsWith("/usuario") },
    ],
  },
];

// Vuelta a la vista móvil de inspección (solo en el cajón)
export const ENTRADA_VISTA_MOVIL: EntradaMenu = {
  href: "/movil/homeMovil",
  etiqueta: "Inspección (vista móvil)",
  icono: Smartphone,
  roles: OPERACION,
  activo: (p) => p.startsWith("/movil"),
};

// Accesos rápidos de la barra inferior en el teléfono. Inspección abre la vista
// móvil de inspección, pensada para el recorrido en campo.
export const ACCESOS_RAPIDOS: EntradaMenu[] = [
  { href: "/movil/inspeccionMovil", etiqueta: "Inspección", icono: ClipboardCheck, roles: OPERACION, activo: (p) => p === "/inspeccion" || p.startsWith("/movil/inspeccion") },
  { href: "/ordenes-compra", etiqueta: "Órdenes", icono: ShoppingCart, roles: TODOS, activo: (p) => p.startsWith("/ordenes-compra") },
  { href: "/reportes", etiqueta: "Reportes", icono: FileText, roles: TODOS, activo: (p) => p === "/reportes" },
];

export function seccionesDelRol(role: string | null): SeccionMenu[] {
  if (!role) return [];
  return SECCIONES_MENU.map((s) => ({ ...s, entradas: s.entradas.filter((e) => e.roles.includes(role)) })).filter(
    (s) => s.entradas.length > 0,
  );
}

export function visible(entrada: EntradaMenu, role: string | null): boolean {
  return !!role && entrada.roles.includes(role);
}
