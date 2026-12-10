"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FiDroplet, FiInfo } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import etiquetaVertical from "@/components/reportes/EtiquetaVertical";

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const nombreMes = (m) => MESES[Number(String(m).slice(5, 7)) - 1] || m;

// Suma las semanas por mes (la semana cae en el mes de su jueves).
function porMes(semanas) {
  const meses = new Map();
  for (const s of semanas) {
    const m = meses.get(s.mes) || { mes: s.mes, semanaCodigo: nombreMes(s.mes), etiqueta: nombreMes(s.mes), hectareas: 0, fincas: new Map() };
    m.hectareas += s.hectareas;
    for (const f of s.porFinca) m.fincas.set(f.finca, (m.fincas.get(f.finca) || 0) + f.hectareas);
    meses.set(s.mes, m);
  }
  return [...meses.values()]
    .sort((a, b) => a.mes.localeCompare(b.mes))
    .map(({ fincas, ...m }) => ({
      ...m,
      hectareas: Math.round(m.hectareas * 100) / 100,
      porFinca: [...fincas].map(([finca, h]) => ({ finca, hectareas: h })).sort((a, b) => a.finca.localeCompare(b.finca, "es")),
    }));
}

const EtiquetaHa = etiquetaVertical((v) => ha(v));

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
// Filtros de Indicadores: año, hasta qué semana y finca.
export default function AreasAsperjadasSemana({ anio, hastaSemana, fincaUuid }) {
  const [datos, setDatos] = useState(null);
  const [agrupar, setAgrupar] = useState("semana");
  const [periodo, setPeriodo] = useState("anio"); // "anio" | "52" (las 52 semanas que terminan en la semana del filtro)
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    const qs = new URLSearchParams({ anio: String(anio), ...(hastaSemana ? { hastaSemana: String(hastaSemana) } : {}), ...(fincaUuid ? { fincaUuid } : {}), ...(periodo === "52" ? { ultimas52: "1" } : {}) });
    apiFetch(`/evaluaciones/areas-asperjadas-por-semana?${qs}`)
      // Sin las semanas vacías del comienzo (antes de la primera aspersión registrada).
      .then((r) => {
        if (!vivo) return;
        const lista = r || [];
        const i = lista.findIndex((d) => d.hectareas > 0);
        setDatos(i < 0 ? [] : lista.slice(i));
      })
      .catch((err) => vivo && setError(err.message));
    return () => {
      vivo = false;
    };
  }, [anio, hastaSemana, fincaUuid, periodo]);
  const total = datos?.reduce((a, d) => a + d.hectareas, 0) || 0;
  const serie = !datos ? null : agrupar === "mes" ? porMes(datos) : datos.map((d) => ({ ...d, etiqueta: d.semanaCodigo }));
  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <FiDroplet className="text-primary" />
        <span className="fw-semibold">Áreas asperjadas por {agrupar}</span>
        <FiInfo
          className="text-secondary"
          style={{ cursor: "help" }}
          title="Hectáreas aplicadas según los comprobantes de aspersión (sin los anulados), en la semana de la fecha programada de cada aspersión. Pasa el mouse sobre una barra para ver las hectáreas por finca."
        />
        {datos?.length > 0 && (
          <span className="text-secondary small ms-auto">
            Total {ha(total)} ha · promedio {ha(total / serie.length)} ha por {agrupar}
          </span>
        )}
        <select className={`form-select form-select-sm ${datos?.length ? "" : "ms-auto"}`} style={{ width: "auto" }} value={agrupar} onChange={(e) => setAgrupar(e.target.value)}>
          <option value="semana">Por semana</option>
          <option value="mes">Por mes</option>
        </select>
        <select className="form-select form-select-sm" style={{ width: "auto" }} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          <option value="anio">Año {anio}</option>
          <option value="52">Últimas 52 semanas</option>
        </select>
      </div>
      {error && <div className="small text-danger">{error}</div>}
      {datos && datos.length === 0 && <div className="small text-secondary">No hay aspersiones en {anio}.</div>}
      {datos && datos.length > 0 && (
        <div className="grafico-movil" style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={serie} margin={{ top: 42, right: 8, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="etiqueta" tickFormatter={(c) => String(c).split("-")[0]} tick={{ fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<Detalle />} cursor={{ fill: "rgba(37,99,235,0.08)" }} />
              <Bar dataKey="hectareas" fill="#2563eb" radius={[3, 3, 0, 0]}>
                <LabelList dataKey="hectareas" content={EtiquetaHa} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
