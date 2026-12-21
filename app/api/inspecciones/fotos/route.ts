import {
  MAX_BYTES_FOTO,
  cabecerasArchivo,
  detectarImagen,
  guardarArchivo,
  leerArchivo,
  mimeDeRuta,
  RUTA_FOTO,
} from "@/lib/almacenamiento";
import { sesionValida, sinSesion } from "@/lib/despiece-db";

// POST (multipart, campo foto): guarda la foto de una pieza en falla y devuelve su ruta
export async function POST(request: Request) {
  if (!(await sesionValida())) return sinSesion();
  try {
    const foto = (await request.formData()).get("foto");
    if (!(foto instanceof File) || foto.size === 0) {
      return Response.json({ message: "No llegó la foto" }, { status: 400 });
    }
    if (foto.size > MAX_BYTES_FOTO) {
      return Response.json({ message: "La foto no puede pasar de 8 MB" }, { status: 413 });
    }
    const datos = Buffer.from(await foto.arrayBuffer());
    const tipo = detectarImagen(datos, false);
    if (!tipo) return Response.json({ message: "La foto debe ser JPG o PNG" }, { status: 415 });
    const mes = new Date().toISOString().slice(0, 7);
    const ruta = await guardarArchivo(`fotos/${mes}`, tipo.ext, datos);
    return Response.json({ foto: ruta }, { status: 201 });
  } catch {
    return Response.json({ message: "Error al guardar la foto" }, { status: 500 });
  }
}

// GET ?ruta=fotos/...: devuelve la foto
export async function GET(request: Request) {
  if (!(await sesionValida())) return sinSesion();
  const ruta = new URL(request.url).searchParams.get("ruta") ?? "";
  if (!RUTA_FOTO.test(ruta)) return Response.json({ message: "Foto no válida" }, { status: 400 });
  const datos = await leerArchivo(ruta);
  if (!datos) return Response.json({ message: "La foto ya no existe" }, { status: 404 });
  return new Response(new Uint8Array(datos), { headers: cabecerasArchivo(mimeDeRuta(ruta), true) });
}
