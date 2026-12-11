"use client";

import InfoModulo from "@/components/InfoModulo";
import RequirePermission from "@/components/RequirePermission";
import ReporteLabores from "@/components/reportes/ReporteLabores";
import ProductividadSanidad from "@/components/reportes/ProductividadSanidad";

export default function SanidadLaboresPage() {
  return (
    <RequirePermission code="menu.sanidad_vegetal.labores">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4">
          <h1 className="fw-bold h4 mb-1">Sanidad Vegetal — Evaluación de Labores <InfoModulo titulo={"Evaluación de Labores"} secciones={[{"titulo": "Qué muestra", "texto": "Las visitas de sanidad y labor cultural registradas desde la app móvil."}, {"titulo": "Cómo usarlo", "texto": "Filtra por finca, lote, semana y labor para revisar lo evaluado en cada visita."}]} /></h1>
          <p className="text-secondary mb-0">Visitas de sanidad y labor cultural registradas desde la app móvil.</p>
        </div>
        <ReporteLabores />
        <ProductividadSanidad vista="labores" />
      </div>
    </RequirePermission>
  );
}