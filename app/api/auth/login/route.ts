import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

// Función para manejar la solicitud POST de inicio de sesión
export async function POST(request: Request) {
  const { user, password } = await request.json();

  if (!user || !password) {
    return Response.json(
      { message: "user y password son requeridos" },
      { status: 400 }
    );
  }

  // Normalizar el nombre de usuario para evitar problemas de mayúsculas/minúsculas y espacios
  const normalizedUser = user.toLowerCase().replace(/\s+/g, "");

  const usuario = await prisma.usuarios.findFirst({
    where: { user: normalizedUser, password },
    select: {
      id: true,
      user: true,
      role: true,
      activo: true,
      fechaExpiracion: true,
    },
  });

  // Verificar si el usuario existe
  if (!usuario) {
    return Response.json({ message: "Credenciales inválidas" }, { status: 401 });
  }

  // Verificar si el usuario está activo
  if (!usuario.activo) {
    return Response.json(
      { message: "Este usuario está desactivado. Contacta al administrador." },
      { status: 403 }
    );
  }

  // Verificar si el acceso del usuario ha expirado
  const ahora = new Date();
  if (usuario.fechaExpiracion && usuario.fechaExpiracion < ahora) {
    return Response.json(
      { message: "El acceso de este usuario ha expirado. Contacta al administrador." },
      { status: 403 }
    );
  }

  // Actualizar estado en línea del usuario en la base de datos
  await prisma.usuarios.update({
    where: { id: usuario.id },
    data: {
      enLinea: true,
      ultimaConexion: ahora,
    },
  });

  // Generar un token JWT para el usuario
  const token = jwt.sign(
    { id: usuario.id, user: usuario.user, role: usuario.role },
    process.env.JWT_SECRET!,
    { expiresIn: "8h" }
  );

  // Guardar el token en una cookie HTTP-only
  const cookieStore = await cookies();
  cookieStore.set("token", token, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });

  // Calcular días restantes para el aviso (si aplica)
  let diasRestantes: number | null = null;
  if (usuario.fechaExpiracion) {
    const msRestantes = usuario.fechaExpiracion.getTime() - ahora.getTime();
    diasRestantes = Math.ceil(msRestantes / (1000 * 60 * 60 * 24));
  }

  return Response.json({
    message: "Login successful",
    usuario: {
      id: usuario.id,
      user: usuario.user,
      role: usuario.role,
    },
    diasRestantes,
  });
}