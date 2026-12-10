"use client";

// Reportes → Sanidad vegetal: cada gráfico de Sanidad vegetal como opción propia del menú.
import { useParams } from "next/navigation";
import SanidadGraficosPage from "@/app/(app)/sanidad-vegetal/graficos/page";

const TIPOS = { infeccion: "Índice de infección", conteo: "Conteo de Hojas", "suma-bruta": "Suma Bruta", clima: "Clima" };

export default function ReporteSanidadPage() {
  const { tipo } = useParams();
  return <SanidadGraficosPage key={tipo} tipoInicial={TIPOS[tipo] || TIPOS.infeccion} />;
}
