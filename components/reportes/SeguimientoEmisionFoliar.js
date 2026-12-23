"use client";

// Seguimiento semana a semana de Emisión Foliar: una línea por planta
// evaluada (varias plantas a la vez) con sus hojas totales y candela, y la
// variación de hojas contra la semana anterior de ESA misma planta.
import { useEffect, useMemo, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { FiTrendingUp, FiTrendingDown } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import useLeyendaSolo from "@/lib/useLeyendaSolo";

const COLORES = ["#16a34a", "#2563eb", "#d97706", "#dc2626", "#7c3aed", "#0891b2", "#be185d", "#65a30d"];

function Variacion({ valor }) {
  if (valor === null || valor === undefined) return <span className="text-secondary">—</span>;
  if (valor === 0) return <span className="text-secondary">0</span>;
  const sube = valor > 0;
  return (
    <span className="d-inline-flex align-items-center gap-1 fw-semibold" style={{ color: sube ? "#16a34a" : "#dc2626" }}>
      {sube ? <FiTrendingUp size={13} /> : <FiTrendingDown size={13} />}
      {sube ? "+" : ""}
      {valor}
    </span>
  );
}

export default function SeguimientoEmisionFoliar() {
  const ley = useLeyendaSolo();
  const anioActual = new Date().getFullYear();
  const [fincas, setFincas] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [fincaUuid, setFincaUuid] = useState("");
  const [loteUuid, setLoteUuid] = useState("");
  const [anio, setAnio] = useState(String(anioActual));
  const [metrica, setMetrica] = useState("ritmo");
  const [plantas, setPlantas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/fincas?limit=100")
      .then((d) => setFincas(d.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoteUuid("");
    if (!fincaUuid) {
      setLotes([]);
      return;
    }
    apiFetch(`/fincas/${fincaUuid}/lotes?limit=100&incluirGrupo=true`)
      .then((d) => setLotes(d.items))
      .catch(() => setLotes([]));
  }, [fincaUuid]);

  useEffect(() => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (fincaUuid) params.set("fincaUuid", fincaUuid);
    if (loteUuid) params.set("loteUuid", loteUuid);
    if (anio) params.set("anio", anio);
    apiFetch(`/evaluaciones/emision-foliar/seguimiento?${params.toString()}`)
      .then((d) => setPlantas(d.plantas || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [fincaUuid, loteUuid, anio]);

  // Ritmo de emisión (hojas nuevas por semana), igual que el indicador: hojas = hojas totales + candela; cada tramo entre dos
  // evaluaciones seguidas de una planta suma hojas nuevas y semanas transcurridas; no cuentan los tramos en que las hojas
  // bajan ni los de más de 4 semanas. Ritmo = Σ hojas nuevas ÷ Σ semanas (de cada planta y de todas juntas).
  const ritmos = useMemo(() => {
    const total = { hojas: 0, semanas: 0, plantas: 0, tramos: 0 };
    const porPlanta = new Map();
    const porTramo = new Map();
    const porSemana = new Map(); // ritmo de todas las plantas en cada semana
    for (const p of plantas) {
      const ev = [...p.semanas].sort((a, b) => String(a.fechaInicio).localeCompare(String(b.fechaInicio)));
      let h = 0;
      let w = 0;
      for (let i = 1; i < ev.length; i++) {
        const a = ev[i - 1];
        const b = ev[i];
        const ds = Math.round((new Date(String(b.fechaInicio).slice(0, 10)) - new Date(String(a.fechaInicio).slice(0, 10))) / (7 * 86400000));
        const dh = Number(((Number(b.hojasTotales) + Number(b.candela || 0)) - (Number(a.hojasTotales) + Number(a.candela || 0))).toFixed(2));
        if (ds <= 0 || ds > 4 || dh < 0) continue;
        porTramo.set(b.evaluacionUuid, Number((dh / ds).toFixed(2)));
        const cs = `${b.semana.anio}-${String(b.semana.numeroSemana).padStart(2, "0")}`;
        const x = porSemana.get(cs) || { h: 0, w: 0 };
        x.h += dh;
        x.w += ds;
        porSemana.set(cs, x);
        h += dh;
        w += ds;
        total.tramos += 1;
      }
      if (w > 0) {
        porPlanta.set(p.planta.uuid, Number((h / w).toFixed(2)));
        total.hojas += h;
        total.semanas += w;
        total.plantas += 1;
      }
    }
    return { general: total.semanas > 0 ? Number((total.hojas / total.semanas).toFixed(2)) : null, plantas: total.plantas, tramos: total.tramos, porPlanta, porTramo, porSemana };
  }, [plantas]);

  // Una fila por semana (eje X), una columna por planta (serie).
  const datosGrafico = useMemo(() => {
    const porSemana = new Map();
    plantas.forEach((p, idx) => {
      for (const s of p.semanas) {
        const clave = `${s.semana.anio}-${String(s.semana.numeroSemana).padStart(2, "0")}`;
        if (!porSemana.has(clave)) porSemana.set(clave, { clave, semana: s.semana.codigo });
        const v = metrica === "ritmo" ? ritmos.porTramo.get(s.evaluacionUuid) : s[metrica];
        if (v !== undefined) porSemana.get(clave)[`p${idx}`] = v;
      }
    });
    // Ritmo: además una línea con el promedio de todas las plantas de cada semana.
    if (metrica === "ritmo") {
      for (const [clave, x] of ritmos.porSemana) {
        if (porSemana.has(clave) && x.w > 0) porSemana.get(clave).todas = Number((x.h / x.w).toFixed(2));
      }
    }
    return [...porSemana.values()].sort((a, b) => a.clave.localeCompare(b.clave));
  }, [plantas, metrica, ritmos]);

  const opcionesAnio = [anioActual + 1, anioActual, anioActual - 1, anioActual - 2];

  return (
    <div>
      <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
        <div>
          <label className="form-label small fw-medium mb-1">Finca</label>
          <select className="form-select form-select-sm rounded-3" value={fincaUuid} onChange={(e) => setFincaUuid(e.target.value)}>
            <option value="">Todas</option>
            {fincas.map((f) => (
              <option key={f.uuid} value={f.uuid}>{f.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label small fw-medium mb-1">Lote</label>
          <select className="form-select form-select-sm rounded-3" value={loteUuid} onChange={(e) => setLoteUuid(e.target.value)} disabled={!fincaUuid}>
            <option value="">Todos</option>
            {lotes.map((l) => (
              <option key={l.uuid} value={l.uuid}>{l.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label small fw-medium mb-1">Año</label>
          <select className="form-select form-select-sm rounded-3" value={anio} onChange={(e) => setAnio(e.target.value)}>
            {opcionesAnio.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label small fw-medium mb-1">Gráfico</label>
          <select className="form-select form-select-sm rounded-3" value={metrica} onChange={(e) => setMetrica(e.target.value)}>
            <option value="ritmo">Ritmo (hojas/sem)</option>
            <option value="hojasTotales">Hojas totales</option>
            <option value="candela">Candela</option>
          </select>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {loading && <p className="text-secondary small">Cargando...</p>}
      {!loading && !error && plantas.length === 0 && (
        <p className="text-secondary small">No hay evaluaciones de Emisión Foliar para estos filtros.</p>
      )}

      {!loading && plantas.length > 0 && (
        <>
          <div className="rounded-4 p-3 mb-3 d-flex flex-wrap align-items-center gap-3" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
            <div>
              <div className="text-uppercase fw-semibold" style={{ fontSize: 10.5, letterSpacing: "0.08em", color: "#166534" }}>
                Ritmo de emisión foliar
              </div>
              <div className="d-flex align-items-end gap-1">
                <span className="fw-bold lh-1" style={{ fontSize: 26, color: "#1e293b" }}>
                  {ritmos.general != null ? ritmos.general.toFixed(2) : "—"}
                </span>
                <span className="fw-semibold mb-1" style={{ fontSize: 13, color: "#166534" }}>hojas/sem</span>
              </div>
            </div>
            <div className="small text-secondary">
              Promedio de todas las plantas evaluadas ({ritmos.plantas} de {plantas.length} con al menos dos evaluaciones, {ritmos.tramos} tramo(s)).
              <br />
              Hojas = hojas totales + candela. Σ hojas nuevas ÷ Σ semanas; no cuentan los tramos en que las hojas bajan ni los de más de 4 semanas.
            </div>
          </div>
          <div className="card border-0 shadow-sm rounded-4 p-3 mb-3">
            <ResponsiveContainer width="100%" height={340}>
              <LineChart data={datosGrafico} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="semana" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={45} domain={["auto", "auto"]} />
                <Tooltip />
                <Legend onClick={(o, _i, e) => ley.click("g0", o, e)} wrapperStyle={{ fontSize: "0.75rem" }} />
                {plantas.map((p, idx) => (
                  <Line hide={ley.oculta("g0", `p${idx}`)}
                    key={p.planta.uuid}
                    type="monotone"
                    dataKey={`p${idx}`}
                    name={`${p.planta.codigo}`}
                    stroke={COLORES[idx % COLORES.length]}
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                ))}
                {metrica === "ritmo" && (
                  <Line hide={ley.oculta("g0", "todas")} type="monotone" dataKey="todas" name="Todas las plantas" stroke="#0f172a" strokeWidth={3.5} dot={{ r: 4 }} connectNulls />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="card border-0 shadow-sm rounded-4 p-3">
            <div className="table-responsive">
              <table className="table table-sm table-hover mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Planta</th>
                    <th>Lote</th>
                    <th>Semana</th>
                    <th className="text-end">Hojas totales</th>
                    <th className="text-end">Δ vs. sem. anterior</th>
                    <th className="text-end">Candela</th>
                    <th className="text-end">Hojas/sem</th>
                    <th className="text-end">Ritmo de la planta</th>
                  </tr>
                </thead>
                <tbody>
                  {plantas.flatMap((p) =>
                    [...p.semanas].reverse().map((s) => (
                      <tr key={`${p.planta.uuid}-${s.evaluacionUuid}`}>
                        <td className="fw-medium">{p.planta.codigo}</td>
                        <td>{p.lote.nombre}</td>
                        <td>{s.semana.codigo}</td>
                        <td className="text-end">{s.hojasTotales}</td>
                        <td className="text-end"><Variacion valor={s.variacionHojas} /></td>
                        <td className="text-end">{s.candela ?? "—"}</td>
                        <td className="text-end">{ritmos.porTramo.has(s.evaluacionUuid) ? ritmos.porTramo.get(s.evaluacionUuid).toFixed(2) : "—"}</td>
                        <td className="text-end fw-semibold">{ritmos.porPlanta.has(p.planta.uuid) ? ritmos.porPlanta.get(p.planta.uuid).toFixed(2) : "—"}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
