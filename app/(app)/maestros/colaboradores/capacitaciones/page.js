"use client";

import RequirePermission from "@/components/RequirePermission";
import Capacitaciones from "@/components/colaboradores/Capacitaciones";

// Colaboradores → Capacitaciones (submenú propio): programar, invitar, enlaces, preguntas y registro en PDF.
export default function CapacitacionesPage() {
  return (
    <RequirePermission code="capacitacion.gestionar">
      <div className="p-4 p-md-5">
        <h1 className="h5 fw-bold mb-3">Capacitaciones</h1>
        <Capacitaciones />
      </div>
    </RequirePermission>
  );
}
