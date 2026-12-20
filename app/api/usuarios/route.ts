import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

// Nunca se devuelve la contraseña al cliente
const sinPassword = { password: true } as const;

// Crear endpoint GET para obtener todos los usuarios 
export async function GET() {
  try {
    const usuarios = await prisma.usuarios.findMany({
      orderBy: { id: "asc" },
      omit: sinPassword,
    });
    return NextResponse.json(usuarios);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al obtener usuarios: " + error.message },
      { status: 500 }
    );
  }
}

// Crear endpoint POST para crear un nuevo usuario
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { user, password, role } = body;

    if (!user || !password || !role) {
      return NextResponse.json(
        { message: "Todos los campos son obligatorios" },
        { status: 400 }
      );
    }

    const existente = await prisma.usuarios.findFirst({
      where: { user: user.trim() },
    });

    if (existente) {
      return NextResponse.json(
        { message: "El usuario ya existe" },
        { status: 400 }
      );
    }

    const nuevoUsuario = await prisma.usuarios.create({
      data: {
        user: user.trim(),
        password: await hashPassword(password.trim()),
        role,
        activo: true,
      },
      omit: sinPassword,
    });

    return NextResponse.json(nuevoUsuario, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al crear usuario: " + error.message },
      { status: 500 }
    );
  }
}

// Crear endpoint PUT para actualizar un usuario
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, user, password, role, activo } = body;

    if (!id) {
      return NextResponse.json(
        { message: "El ID del usuario es obligatorio" },
        { status: 400 }
      );
    }

    const updateData: any = {};
    if (user !== undefined) updateData.user = user.trim();
    if (password !== undefined && password.trim() !== "") updateData.password = await hashPassword(password.trim());
    if (role !== undefined) updateData.role = role;
    if (activo !== undefined) updateData.activo = Boolean(activo);

    const usuarioActualizado = await prisma.usuarios.update({
      where: { id: Number(id) },
      data: updateData,
      omit: sinPassword,
    });

    return NextResponse.json(usuarioActualizado);
  } catch (error: any) {
    return NextResponse.json(
      { message: "Error al actualizar usuario: " + error.message },
      { status: 500 }
    );
  }
}
