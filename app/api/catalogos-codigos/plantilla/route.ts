import { exigirRol } from "@/lib/sesion";
import { respuestaExcel } from "@/lib/excel/estilos";
import { libroPlantilla } from "@/lib/excel/importarCodigos";

// Plantilla vacía (solo encabezados) para importar códigos de un cliente
export async function GET() {
  const { error } = await exigirRol(["admin"]);
  if (error) return error;
  return respuestaExcel(libroPlantilla(), "Plantilla_codigos_cliente.xlsx");
}
