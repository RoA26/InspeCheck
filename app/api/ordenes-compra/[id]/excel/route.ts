import { exigirRol } from "@/lib/sesion";
import { idDeRuta } from "@/lib/catalogos";
import { cargarOrden } from "@/lib/ordenes";
import { libroOrdenCompra } from "@/lib/excel/ordenCompra";
import { respuestaExcel } from "@/lib/excel/estilos";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await exigirRol(null);
  if (error) return error;
  const id = idDeRuta((await params).id);
  if (!id) return Response.json({ message: "Orden no válida" }, { status: 400 });
  const orden = await cargarOrden(id);
  if (!orden) return Response.json({ message: "La orden no existe" }, { status: 404 });
  return respuestaExcel(await libroOrdenCompra(orden), `${orden.numero}.xlsx`);
}
