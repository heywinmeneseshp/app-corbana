"use client";

// Gráfica del histórico de Open-Meteo consultado: una línea por finca para la variable elegida.
import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import useLeyendaSolo from "@/lib/useLeyendaSolo";

const COLORES = ["#166534", "#2563eb", "#dc2626", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#475569", "#ea580c"];
const VARIABLES = [
  { clave: "mm", nombre: "Lluvia (mm)", suma: true },
  { clave: "temperatura", nombre: "Temperatura (°C)" },
  { clave: "temperaturaMaxima", nombre: "Temp. máxima (°C)" },
  { clave: "temperaturaMinima", nombre: "Temp. mínima (°C)" },
  { clave: "humedadRelativa", nombre: "Humedad (%)" },
  { clave: "vientoVelocidad", nombre: "Viento (km/h)" },
  { clave: "radiacion", nombre: "Radiación (MJ/m²)", suma: true },
  { clave: "et0", nombre: "ET0 (mm)", suma: true },
];

export default function OpenMeteoGrafica({ items }) {
  const ley = useLeyendaSolo();
  const [variable, setVariable] = useState("mm");
  const [unir, setUnir] = useState(true);
  const v = VARIABLES.find((x) => x.clave === variable);

  const { datos, series } = useMemo(() => {
    // Las fincas con la misma celda dan la misma línea: se agrupan para no repetirla.
    const porSerie = new Map();
    for (const h of items) {
      const nombre = h.finca?.nombre || "?";
      const clave = unir && h.celda ? String(h.celda) : nombre;
      const s = porSerie.get(clave) || { clave, fincas: new Set(), valores: new Map() };
      s.fincas.add(nombre);
      if (h[variable] != null) s.valores.set(h.fecha, Number(h[variable]));
      porSerie.set(clave, s);
    }
    const lista = [...porSerie.values()].map((s, i) => {
      const f = [...s.fincas].sort();
      return { ...s, id: `s${i}`, nombre: f.length > 2 ? `${f[0]} y ${f.length - 1} más` : f.join(" / "), detalle: f.join(", ") };
    });
    const fechas = [...new Set(items.map((h) => h.fecha))].sort();
    return {
      series: lista,
      datos: fechas.map((fecha) => Object.fromEntries([["fecha", fecha], ...lista.map((s) => [s.id, s.valores.get(fecha) ?? null])])),
    };
  }, [items, variable, unir]);

  if (!items.length) return null;
  const total = (s) => [...s.valores.values()].reduce((a, n) => a + n, 0);
  const promedio = (s) => (s.valores.size ? total(s) / s.valores.size : 0);
  const fmt = (n) => n.toLocaleString("es-CO", { maximumFractionDigits: 1 });

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center gap-3 mb-2">
        <select className="form-select form-select-sm" style={{ width: "auto" }} value={variable} onChange={(e) => setVariable(e.target.value)}>
          {VARIABLES.map((x) => (
            <option key={x.clave} value={x.clave}>
              {x.nombre}
            </option>
          ))}
        </select>
        <label className="form-check small mb-0" title="Las fincas de la misma celda de Open-Meteo tienen exactamente el mismo dato">
          <input type="checkbox" className="form-check-input" checked={unir} onChange={(e) => setUnir(e.target.checked)} />
          <span className="form-check-label">Una línea por celda (fincas con el mismo dato)</span>
        </label>
      </div>
      <div style={{ height: 320 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={datos} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="fecha" tick={{ fontSize: 11 }} tickFormatter={(f) => f.slice(5)} minTickGap={20} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip labelStyle={{ fontWeight: 600 }} formatter={(val, id) => [val == null ? "—" : fmt(val), series.find((s) => s.id === id)?.nombre]} />
            <Legend onClick={(o, _i, e) => ley.click("g0", o, e)} formatter={(id) => series.find((s) => s.id === id)?.nombre} wrapperStyle={{ fontSize: 12 }} />
            {series.map((s, i) => (
              <Line hide={ley.oculta("g0", s.id)} key={s.id} dataKey={s.id} stroke={COLORES[i % COLORES.length]} dot={false} strokeWidth={2} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="d-flex flex-wrap gap-3 mt-2 small text-secondary">
        {series.map((s, i) => (
          <span key={s.id} title={s.detalle} style={{ cursor: "help" }}>
            <span className="d-inline-block rounded-circle me-1" style={{ width: 9, height: 9, background: COLORES[i % COLORES.length] }} />
            {s.nombre}: {v.suma ? `${fmt(total(s))} total · ` : ""}
            {fmt(promedio(s))} promedio/día
          </span>
        ))}
      </div>
    </div>
  );
}
