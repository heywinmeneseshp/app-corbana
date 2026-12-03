"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FiDroplet, FiInfo } from "react-icons/fi";
import { apiFetch } from "@/lib/api";

const ha = (n) => Number(n).toLocaleString("es-CO", { maximumFractionDigits: 1 });

function Detalle({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="card shadow-sm p-2 small" style={{ maxWidth: 300 }}>
      <div className="fw-semibold">
        {d.semanaCodigo}: {ha(d.hectareas)} ha asperjadas
      </div>
      <div className="mt-1" style={{ fontSize: "0.7rem" }}>
        {d.porFinca.map((f) => (
          <div key={f.finca} className="d-flex justify-content-between gap-3">
            <span>{f.finca}</span>
            <span className="fw-semibold">{ha(f.hectareas)} ha</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Indicadores: hectáreas asperjadas en cada semana (comprobantes de aspersión no anulados).
export default function AreasAsperjadasSemana() {
  const anioActual = new Date().getFullYear();
  const [anio, setAnio] = useState(anioActual);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    apiFetch(`/evaluaciones/areas-asperjadas-por-semana?anio=${anio}`)
      .then((r) => vivo && setDatos(r || []))
      .catch((err) => vivo && setError(err.message));
    return () => {
      vivo = false;
    };
  }, [anio]);
  const total = datos?.reduce((a, d) => a + d.hectareas, 0) || 0;
  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex align-items-center gap-2 mb-2">
        <FiDroplet className="text-primary" />
        <span className="fw-semibold">Áreas asperjadas por semana</span>
        <FiInfo
          className="text-secondary"
          style={{ cursor: "help" }}
          title="Hectáreas aplicadas según los comprobantes de aspersión (sin los anulados), en la semana de la fecha programada de cada aspersión. Pasa el mouse sobre una barra para ver las hectáreas por finca."
        />
        {datos?.length > 0 && (
          <span className="text-secondary small ms-auto">
            Total {ha(total)} ha · promedio {ha(total / datos.length)} ha por semana
          </span>
        )}
        <select className={`form-select form-select-sm ${datos?.length ? "" : "ms-auto"}`} style={{ width: "auto" }} value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
          {[anioActual - 2, anioActual - 1, anioActual].map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>
      {error && <div className="small text-danger">{error}</div>}
      {datos && datos.length === 0 && <div className="small text-secondary">No hay aspersiones en {anio}.</div>}
      {datos && datos.length > 0 && (
        <div style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={datos} margin={{ top: 18, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="numeroSemana" tickFormatter={(n) => `S${n}`} tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<Detalle />} cursor={{ fill: "rgba(37,99,235,0.08)" }} />
              <Bar dataKey="hectareas" fill="#2563eb" radius={[3, 3, 0, 0]}>
                <LabelList dataKey="hectareas" position="top" formatter={(v) => ha(v)} style={{ fontSize: 10, fill: "#374151" }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
