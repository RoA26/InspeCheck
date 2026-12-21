import { getUser } from "@/lib/auth";

export type Rol = "admin" | "ingeniero" | "usuario";
export type Sesion = { id: number; user: string; rol: string; admin: boolean };

export async function sesion(): Promise<Sesion | null> {
  const u = await getUser();
  if (!u || typeof u !== "object") return null;
  const { id, user, role } = u as { id?: unknown; user?: unknown; role?: unknown };
  if (!Number.isInteger(id)) return null;
  const rol = String(role ?? "");
  return { id: id as number, user: String(user ?? ""), rol, admin: rol === "admin" };
}

export function noAutorizado() {
  return Response.json({ message: "Inicia sesión para continuar" }, { status: 401 });
}

export function sinPermiso(message = "Tu rol no permite hacer este cambio") {
  return Response.json({ message }, { status: 403 });
}

/** Sesión del usuario si tiene uno de los roles; si no, la respuesta 401/403. */
export async function exigirRol(roles: readonly Rol[] | null, mensaje?: string) {
  const s = await sesion();
  if (!s) return { error: noAutorizado() };
  if (roles && !(roles as readonly string[]).includes(s.rol)) return { error: sinPermiso(mensaje) };
  return { sesion: s };
}

/** Quién puede crear, editar, emitir, anular y duplicar órdenes de compra. */
export const ROLES_ORDENES: readonly Rol[] = ["admin", "ingeniero"];
