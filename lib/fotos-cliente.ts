/**
 * Reduce una foto en el navegador (lado mayor 1600 px, JPEG) antes de subirla,
 * para no mandar 5–10 MB por la red de planta.
 */
export async function comprimirFoto(archivo: File, ladoMax = 1600, calidad = 0.82): Promise<Blob> {
  if (!archivo.type.startsWith("image/")) return archivo;
  try {
    const bitmap = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, ladoMax / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * escala);
    const h = Math.round(bitmap.height * escala);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", calidad));
    return blob && blob.size < archivo.size ? blob : archivo;
  } catch {
    return archivo;
  }
}

export async function subirFoto(archivo: File): Promise<string> {
  const form = new FormData();
  form.append("foto", await comprimirFoto(archivo), "foto.jpg");
  const res = await fetch("/api/inspecciones/fotos", { method: "POST", body: form });
  const datos = await res.json().catch(() => null);
  if (!res.ok) throw new Error(datos?.message || "No se pudo subir la foto");
  return datos.foto as string;
}

export const urlFoto = (ruta: string) => `/api/inspecciones/fotos?ruta=${encodeURIComponent(ruta)}`;
