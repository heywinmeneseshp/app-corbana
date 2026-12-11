"use client";

import RequirePermission from "@/components/RequirePermission";
import EstadosLabores from "@/components/reportes/EstadosLabores";

export default function EstadosLaboresPage() {
  return (
    <RequirePermission code="menu.labores.estados">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4">
          <h1 className="fw-bold h3 mb-1">Estados de Labores</h1>
          <p className="text-secondary mb-0">Programaciones de labores por estado: completadas, programadas y con retraso.</p>
        </div>
        <EstadosLabores />
      </div>
    </RequirePermission>
  );
}