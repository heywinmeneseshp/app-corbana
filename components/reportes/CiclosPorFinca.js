"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FiInfo, FiRepeat } from "react-icons/fi";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

function Detalle({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="card shadow-sm p-2 small">
      <div className="fw-semibold">
        {d.finca}: {d.ciclos} ciclo{d.ciclos === 1 ? "" : "s"}
      </div>
      {d.ultimo && <div className="text-secondary" style={{ fontSize: "0.7rem" }}>Último: {String(d.ultimo).slice(0, 10)}</div>}
    </div>
  );
}

// Indicadores: ciclos de aspersión de cada finca en las últimas 52 semanas (un comprobante = un ciclo).
// Filtros de Indicadores: año, hasta qué semana y finca.
export default function CiclosPorFinca({ anio, hastaSemana, fincaUuid, onVerDetalles }) {
  const [periodo, setPeriodo] = useState("52"); // "52" = las 52 semanas que terminan en la semana elegida; "anio" = el año del filtro
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    const qs = new URLSearchParams({ anio: String(anio), ...(hastaSemana ? { hastaSemana: String(hastaSemana) } : {}), ...(fincaUuid ? { fincaUuid } : {}), ...(periodo === "52" ? { ultimas52: "1" } : {}) });
    apiFetch(`/evaluaciones/ciclos-por-finca?${qs}`)
      .then((r) => vivo && setDatos(r || []))
      .catch((err) => vivo && setError(err.message));
    return () => {
      vivo = false;
    };
  }, [periodo, anio, hastaSemana, fincaUuid]);
  // Semanas que cubren los datos de verdad (del primer al último ciclo), por si hay menos de 52.
  const fechas = (datos || []).flatMap((d) => [d.primero, d.ultimo]).filter(Boolean).map((f) => new Date(String(f).slice(0, 10)).getTime());
  const semanasReales = fechas.length ? Math.floor((Math.max(...fechas) - Math.min(...fechas)) / (7 * 864e5)) + 1 : null;
  const promedio = datos?.length ? datos.reduce((a, d) => a + d.ciclos, 0) / datos.length : null;
  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <FiRepeat className="text-primary" />
        <span className="fw-semibold">Ciclos por finca ({periodo === "52" ? "últimas 52 semanas" : `${anio}${hastaSemana ? ` hasta S${hastaSemana}` : ""}`}
          {semanasReales != null && semanasReales < 52 ? ` · datos de ${semanasReales} semana${semanasReales === 1 ? "" : "s"}` : ""})</span>
        <FiInfo
          className="text-secondary"
          style={{ cursor: "help" }}
          title="Cada comprobante de aspersión (sin los anulados) es un ciclo. Si un comprobante tiene varias aspersiones, cuenta como un solo ciclo con la fecha programada de la última, en las 52 semanas que terminan en la semana del filtro (o hoy) o en el año del filtro. También respeta la finca del filtro."
        />
        {promedio != null && <span className="text-secondary small ms-auto">Promedio: {promedio.toFixed(1)} ciclos por finca</span>}
        <Link href="/sanidad-vegetal/comprobantes-aspersion?pestana=ciclos" onClick={onVerDetalles ? (e) => { e.preventDefault(); onVerDetalles(); } : undefined} className={`small text-decoration-none text-nowrap ${promedio == null ? "ms-auto" : ""}`}>
          Ver detalles
        </Link>
        <select className="form-select form-select-sm" style={{ width: "auto" }} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          <option value="52">Últimas 52 semanas</option>
          <option value="anio">Año {anio}</option>
        </select>
      </div>
      {error && <div className="small text-danger">{error}</div>}
      {!datos && !error && <div className="small text-secondary">Cargando...</div>}
      {datos && datos.length === 0 && <div className="small text-secondary">No hay comprobantes en {periodo === "52" ? "las últimas 52 semanas" : anio}.</div>}
      {datos && datos.length > 0 && (
        <div className="grafico-movil" style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={datos} margin={{ top: 18, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="finca" tick={{ fontSize: 10 }} interval={0} angle={-35} textAnchor="end" height={70} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip content={<Detalle />} cursor={{ fill: "rgba(37,99,235,0.08)" }} />
              <Bar dataKey="ciclos" fill="#0891b2" radius={[3, 3, 0, 0]}>
                <LabelList dataKey="ciclos" position="top" style={{ fontSize: 10, fill: "#374151" }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
