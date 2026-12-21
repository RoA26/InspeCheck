import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function getUser() {
  const cookieStore = await cookies();

  const token = cookieStore.get("token")?.value;

  if (!token) return null;

  try {
    return jwt.verify(token, process.env.JWT_SECRET!);
  } catch {
    return null;
  }
}

// true si la sesión actual pertenece a un administrador
export async function esAdmin(): Promise<boolean> {
  const user = await getUser();
  return typeof user === "object" && user !== null && (user as { role?: string }).role === "admin";
}

// Respuesta 403 para escrituras reservadas al administrador (nueva en cada uso)
export function soloAdmin() {
  return Response.json(
    { message: "Solo un administrador puede hacer este cambio" },
    { status: 403 }
  );
}
