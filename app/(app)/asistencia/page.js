"use client";

import RequirePermission from "@/components/RequirePermission";
import AsistenciaVista from "@/components/asistencia/AsistenciaVista";

// Asistencia de todos los colaboradores. El contenido está en components/asistencia/AsistenciaVista.js (Sanidad Vegetal →
// Colaboradores lo usa filtrado a su módulo).
export default function AsistenciaPage() {
  return (
    <RequirePermission code="menu.asistencia">
      <div className="px-2 px-md-3 py-2">
        <AsistenciaVista />
      </div>
    </RequirePermission>
  );
}
