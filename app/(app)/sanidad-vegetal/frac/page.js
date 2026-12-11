"use client";

import InfoModulo from "@/components/InfoModulo";
import { useState } from "react";
import Link from "next/link";
import RequirePermission from "@/components/RequirePermission";
import GruposFracModal from "@/components/GruposFracModal";
import FracLimitesModal from "@/components/FracLimitesModal";
import FracCargueMasivo from "@/components/FracCargueMasivo";

// Todo lo referente a la clasificación FRAC (Fungicide Resistance Action Committee) en un solo lugar:
// códigos y grupos químicos (a qué grupo pertenece cada ingrediente activo) y las reglas de manejo de
// resistencia por código (máximos, intervalos...) que generan las alertas de aspersiones.
export default function SanidadFracPage() {
  const [seccion, setSeccion] = useState("grupos"); // "grupos" | "reglas"
  const [version, setVersion] = useState(0); // recarga las listas tras un cargue masivo

  return (
    <RequirePermission code="menu.sanidad_vegetal.ingredientes_activos">
      <div className="px-2 px-md-3 py-2">
        <ul className="nav nav-pills gap-1 mb-3">
          <li className="nav-item">
            <Link href="/sanidad-vegetal/mezclas" className="nav-link btn-sm py-1 px-3">
              Mezclas
            </Link>
          </li>
          <li className="nav-item">
            <Link href="/sanidad-vegetal/ingredientes-activos/insumos" className="nav-link btn-sm py-1 px-3">
              Insumos
            </Link>
          </li>
          <li className="nav-item">
            <Link href="/sanidad-vegetal/ingredientes-activos" className="nav-link btn-sm py-1 px-3">
              Ingredientes Activos
            </Link>
          </li>
          <li className="nav-item">
            <Link href="/sanidad-vegetal/frac" className="nav-link btn-sm py-1 px-3 active">
              FRAC
            </Link>
          </li>
        </ul>

        <div className="mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h1 className="fw-bold h4 mb-1">FRAC <InfoModulo titulo={"FRAC"} secciones={[{"titulo": "Para qué sirve", "texto": "Clasificación FRAC de los ingredientes activos y reglas de manejo de resistencia a fungicidas."}, {"titulo": "Reglas que se vigilan", "items": ["Máximo de aplicaciones por periodo.", "Porcentaje de aplicaciones de un mismo grupo.", "Aplicaciones consecutivas permitidas.", "Intervalo mínimo entre aplicaciones.", "Grupos que solo se pueden usar en mezcla."]}, {"titulo": "Dónde se ve", "texto": "Al programar una aspersión se avisa si la mezcla supera el límite de la finca, y las fincas que incumplen aparecen en Alertas → FRAC. El cargue masivo permite actualizar la clasificación desde un archivo."}]} /></h1>
            <p className="text-secondary mb-0">
              Clasificación FRAC de los ingredientes activos y reglas de manejo de resistencia a fungicidas.
            </p>
          </div>
          <FracCargueMasivo onCambio={() => setVersion((v) => v + 1)} />
        </div>

        <div className="d-flex border-bottom mb-3">
          {[
            { id: "grupos", label: "Códigos y grupos químicos" },
            { id: "reglas", label: "Reglas de uso" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className="btn btn-sm border-0 rounded-0 px-3 py-2 fw-medium"
              style={{
                color: seccion === t.id ? "#166534" : "#6b7280",
                borderBottom: seccion === t.id ? "2px solid #166534" : "2px solid transparent",
                background: "transparent",
              }}
              onClick={() => setSeccion(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {seccion === "grupos" && <GruposFracModal key={version} embebido />}
        {seccion === "reglas" && <FracLimitesModal key={version} embebido />}
      </div>
    </RequirePermission>
  );
}
