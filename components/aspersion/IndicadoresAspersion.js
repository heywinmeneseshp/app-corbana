"use client";

// Comprobantes de aspersión → pestaña Indicadores: áreas asperjadas, ciclos por finca y productividad de aspersión.
import { useState } from "react";
import AreasAsperjadasSemana from "@/components/reportes/AreasAsperjadasSemana";
import CiclosPorFinca from "@/components/reportes/CiclosPorFinca";
import ProductividadSanidad from "@/components/reportes/ProductividadSanidad";

export default function IndicadoresAspersion({ onVerCiclos }) {
  const anioActual = new Date().getFullYear();
  const [anio, setAnio] = useState(anioActual);
  return (
    <>
      <div className="d-flex align-items-center gap-2">
        <label className="form-label small mb-0">Año</label>
        <select className="form-select form-select-sm" style={{ width: "auto" }} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
          {[0, 1, 2, 3].map((i) => (
            <option key={i} value={anioActual - i}>
              {anioActual - i}
            </option>
          ))}
        </select>
      </div>
      <AreasAsperjadasSemana anio={anio} />
      <CiclosPorFinca anio={anio} onVerDetalles={onVerCiclos} />
      <ProductividadSanidad vista="aspersion" anio={anio} />
    </>
  );
}
