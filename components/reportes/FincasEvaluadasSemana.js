"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FiBarChart2, FiInfo } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import etiquetaVertical from "@/components/reportes/EtiquetaVertical";

const EtiquetaFincas = etiquetaVertical();

function Detalle({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="card shadow-sm p-2 small" style={{ maxWidth: 300 }}>
      <div className="fw-semibold">
        {d.semanaCodigo}: {d.fincas} finca(s) · {d.evaluaciones.toLocaleString("es-CO")} evaluaciones
      </div>
      <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
        {Object.entries(d.porTipo)
          .map(([t, n]) => `${t}: ${n}`)
          .join(" · ")}
      </div>
      <div className="mt-1" style={{ fontSize: "0.7rem" }}>
        <span className="fw-semibold text-success">Evaluadas ({d.nombres.length}):</span> {d.nombres.join(", ")}
      </div>
      {d.sinEvaluar?.length > 0 && (
        <div className="mt-1" style={{ fontSize: "0.7rem" }}>
          <span className="fw-semibold text-danger">Sin evaluar ({d.sinEvaluar.length}):</span> {d.sinEvaluar.join(", ")}
        </div>
      )}
    </div>
  );
}

// Indicadores: número de fincas distintas evaluadas en cada semana del año.
// Filtros de Indicadores: año, hasta qué semana, finca y evaluador.
export default function FincasEvaluadasSemana({ anio, hastaSemana, fincaUuid, usuarioUuid }) {
  const [periodo, setPeriodo] = useState("anio"); // "anio" | "52" (las 52 semanas que terminan en la semana del filtro)
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    const qs = new URLSearchParams({ anio: String(anio), ...(hastaSemana ? { hastaSemana: String(hastaSemana) } : {}), ...(fincaUuid ? { fincaUuid } : {}), ...(usuarioUuid ? { usuarioUuid } : {}), ...(periodo === "52" ? { ultimas52: "1" } : {}) });
    apiFetch(`/evaluaciones/fincas-evaluadas-por-semana?${qs}`)
      // Desde la primera semana con evaluaciones (sin las semanas vacías del comienzo del año).
      .then((r) => {
        if (!vivo) return;
        const lista = r || [];
        const i = lista.findIndex((d) => d.fincas > 0);
        setDatos(i < 0 ? [] : lista.slice(i));
      })
      .catch((err) => vivo && setError(err.message));
    return () => {
      vivo = false;
    };
  }, [anio, hastaSemana, fincaUuid, usuarioUuid, periodo]);
  const promedio = datos?.length ? datos.reduce((a, d) => a + d.fincas, 0) / datos.length : null;
  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex align-items-center gap-2 mb-2">
        <FiBarChart2 className="text-success" />
        <span className="fw-semibold">Fincas evaluadas por semana</span>
        <FiInfo className="text-secondary" style={{ cursor: "help" }} title="Número de fincas distintas con al menos una evaluación (cualquier tipo) en cada semana. Pasa el mouse sobre una barra para ver las fincas evaluadas y las que tienen objetivos de evaluación pero no se evaluaron." />
        <span className="text-secondary small ms-auto">{promedio != null ? `Promedio: ${promedio.toFixed(1)} fincas por semana` : ""}</span>
        <select className="form-select form-select-sm" style={{ width: "auto" }} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          <option value="anio">Año {anio}</option>
          <option value="52">Últimas 52 semanas</option>
        </select>
      </div>
      {error && <div className="small text-danger">{error}</div>}
      {datos && datos.length === 0 && <div className="small text-secondary">No hay evaluaciones en {anio}.</div>}
      {datos && datos.length > 0 && (
        <div style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={datos} margin={{ top: 30, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="semanaCodigo" tickFormatter={(c) => String(c).split("-")[0]} tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip content={<Detalle />} cursor={{ fill: "rgba(22,163,74,0.08)" }} />
              <Bar dataKey="fincas" fill="#16a34a" radius={[3, 3, 0, 0]}>
                <LabelList dataKey="fincas" content={EtiquetaFincas} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
