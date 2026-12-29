import { redirect } from "next/navigation";

// Se movió a Sanidad Vegetal → Aspersiones → Parámetros de mezclas.
export default function Page() {
  redirect("/sanidad-vegetal/parametros-mezcla");
}
