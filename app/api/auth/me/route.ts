import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

// Funcion para obtener la información del usuario autenticado
export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  // Verificar si el token existe
  if (!token) {
    return Response.json({ message: "No autenticado" }, { status: 401 });
  }

  // Verificar y decodificar el token JWT
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as { id: number };

    const usuario = await prisma.usuarios.findUnique({
      where: { id: payload.id },
      select: {
        id: true,
        user: true,
        role: true,
        activo: true,
        fechaExpiracion: true,
      },
    });

    // Verificar si el usuario existe y está activo
    if (!usuario || !usuario.activo) {
      return Response.json({ message: "Usuario inválido" }, { status: 401 });
    }

    // Calcular los días restantes hasta la fecha de expiración del usuario
    let diasRestantes: number | null = null;
    if (usuario.fechaExpiracion) {
      const ms = usuario.fechaExpiracion.getTime() - Date.now();
      diasRestantes = Math.ceil(ms / (1000 * 60 * 60 * 24));
    }

    return Response.json({
      id: usuario.id,
      user: usuario.user,
      role: usuario.role,
      diasRestantes,
    });
  } catch {
    return Response.json({ message: "Token inválido" }, { status: 401 });
  }
}