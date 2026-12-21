import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

/**
 * La raíz no tiene contenido propio: con sesión va al dashboard y sin sesión
 * al login. En móvil el middleware ya la desvía antes a /movil/homeMovil.
 */
export default async function Home() {
  const user = await getUser();
  redirect(user ? "/dashboard" : "/login");
}
