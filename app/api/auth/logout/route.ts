import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import jwt from "jsonwebtoken";

// Function to handle user logout (quitar token)
export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  // Eliminar el token de la cookie
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: number };
      if (decoded && decoded.id) {
        await prisma.usuarios.update({
          where: { id: decoded.id },
          data: {
            enLinea: false,
            ultimaDesconexion: new Date(),
          },
        });
      }
    } catch (err) {
      console.error("Error al actualizar estado offline en logout:", err);
    }
  }

  // Elminar la cookie del token
  cookieStore.delete("token");

  return Response.json({
    message: "Sesión cerrada",
  });
}