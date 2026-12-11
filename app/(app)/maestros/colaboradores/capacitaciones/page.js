"use client";

import RequirePermission from "@/components/RequirePermission";
import Capacitaciones from "@/components/colaboradores/Capacitaciones";

// Colaboradores → Capacitaciones (submenú propio): programar, invitar, enlaces, preguntas y registro en PDF.
export default function CapacitacionesPage() {
  return (
    <RequirePermission code="capacitacion.gestionar">
      <div className="px-2 px-md-3 py-2">
        <h1 className="h5 fw-bold mb-3">Capacitaciones</h1>
        <Capacitaciones />
      </div>
    </RequirePermission>
  );
}
