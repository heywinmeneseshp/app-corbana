"use client";

// Banner superior de la app con la sección de trabajo elegida y el botón para cambiarla.
import { useEffect, useState } from "react";
import { FiRepeat } from "react-icons/fi";
import { EVENTO_AREA, areaPorKey, getArea, pedirArea } from "@/lib/areas";

export default function BarraSeccion() {
  // El layout solo pinta en el cliente: se puede leer sessionStorage al iniciar.
  const [areaKey, setAreaKey] = useState(() => getArea());
  useEffect(() => {
    const leer = () => setAreaKey(getArea());
    window.addEventListener(EVENTO_AREA, leer);
    return () => window.removeEventListener(EVENTO_AREA, leer);
  }, []);
  const area = areaPorKey(areaKey);
  // Sin sección elegida se ve la pantalla de secciones, que trae su propio banner.
  if (!area) return null;
  return (
    <div className="d-flex align-items-center justify-content-between px-4 text-white flex-shrink-0" style={{ background: "#166534", height: 52 }}>
      <div className="d-flex align-items-center gap-2">
        <span style={{ width: 4, height: 26, borderRadius: 2, background: area.color === "#15803d" ? "#4ade80" : area.color }} />
        <span className="small text-white-50">Sección</span>
        <span className="fw-semibold">{area.label}</span>
      </div>
      <button type="button" onClick={pedirArea} className="btn btn-sm d-inline-flex align-items-center gap-1 text-white border-0" style={{ background: "rgba(255,255,255,0.12)" }} title="Cambiar de sección">
        <FiRepeat size={14} /> Cambiar
      </button>
    </div>
  );
}
