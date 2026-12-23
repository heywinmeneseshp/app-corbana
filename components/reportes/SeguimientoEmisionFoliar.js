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
  const [vista, setVista] = useState("todo");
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
    const tramoDatos = new Map();
    const porFinca = new Map();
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
        tramoDatos.set(b.evaluacionUuid, { dh, ds });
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
        const fk = p.finca?.uuid || "—";
        const fx = porFinca.get(fk) || { nombre: p.finca?.nombre || "Sin finca", hojas: 0, semanas: 0, plantas: 0, evaluadas: 0 };
        fx.hojas += h;
        fx.semanas += w;
        fx.plantas += 1;
        porFinca.set(fk, fx);
        total.hojas += h;
        total.semanas += w;
        total.plantas += 1;
      }
    }
    return { general: total.semanas > 0 ? Number((total.hojas / total.semanas).toFixed(2)) : null, plantas: total.plantas, tramos: total.tramos, porPlanta, porTramo, porSemana, tramoDatos, porFinca };
  }, [plantas]);

  // Agrupación de la gráfica: todo el grupo (una línea), por finca, o planta por planta (solo con una finca elegida).
  const agrupar = vista === "planta" && !fincaUuid ? "todo" : vista;
  const grupoDe = (p) => (agrupar === "finca" ? p.finca?.uuid || "—" : agrupar === "planta" ? p.planta.uuid : "todo");
  const series = useMemo(() => {
    const m = new Map();
    for (const p of plantas) {
      const k = grupoDe(p);
      if (!m.has(k)) m.set(k, agrupar === "finca" ? p.finca?.nombre || "Sin finca" : agrupar === "planta" ? p.planta.codigo : "Todas las plantas");
    }
    return [...m.entries()].map(([key, nombre], i) => ({ key, nombre, color: agrupar === "todo" ? "#16a34a" : COLORES[i % COLORES.length] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantas, agrupar]);

  // Una fila por semana (eje X), una columna por grupo. Ritmo: Σ hojas nuevas ÷ Σ semanas de los tramos del grupo en esa
  // semana. Hojas totales / candela: promedio de las plantas del grupo evaluadas esa semana.
  const datosGrafico = useMemo(() => {
    const porSemana = new Map();
    for (const p of plantas) {
      const g = grupoDe(p);
      for (const s of p.semanas) {
        const clave = `${s.semana.anio}-${String(s.semana.numeroSemana).padStart(2, "0")}`;
        if (!porSemana.has(clave)) porSemana.set(clave, { clave, semana: s.semana.codigo, acc: {} });
        const acc = porSemana.get(clave).acc;
        if (!acc[g]) acc[g] = { a: 0, b: 0 };
        if (metrica === "ritmo") {
          const t = ritmos.tramoDatos.get(s.evaluacionUuid);
          if (!t) continue;
          acc[g].a += t.dh;
          acc[g].b += t.ds;
        } else if (s[metrica] != null) {
          acc[g].a += Number(s[metrica]);
          acc[g].b += 1;
        }
      }
    }
    return [...porSemana.values()]
      .map(({ acc, ...fila }) => {
        for (const [g, x] of Object.entries(acc)) if (x.b > 0) fila[g] = Number((x.a / x.b).toFixed(2));
        return fila;
      })
      .sort((a, b) => a.clave.localeCompare(b.clave));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantas, metrica, ritmos, agrupar]);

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
          <label className="form-label small fw-medium mb-1">Ver</label>
          <select className="form-select form-select-sm rounded-3" value={agrupar} onChange={(e) => setVista(e.target.value)}>
            <option value="todo">Promedio del grupo</option>
            <option value="finca">Promedio por finca</option>
            {fincaUuid && <option value="planta">Planta por planta</option>}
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
                {series.map((sr) => (
                  <Line
                    hide={ley.oculta("g0", sr.key)}
                    key={sr.key}
                    type="monotone"
                    dataKey={sr.key}
                    name={sr.nombre}
                    stroke={sr.color}
                    strokeWidth={agrupar === "todo" ? 3 : 2}
                    dot={{ r: 3 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {agrupar !== "planta" ? (
          // Resumen por finca: ritmo de emisión de las plantas de cada finca (el detalle planta por planta se ve eligiendo una finca).
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <div className="table-responsive">
              <table className="table table-sm table-hover mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Finca</th>
                    <th className="text-end">Plantas evaluadas</th>
                    <th className="text-end">Plantas con ritmo</th>
                    <th className="text-end">Ritmo (hojas/sem)</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const evaluadas = new Map();
                    for (const p of plantas) evaluadas.set(p.finca?.uuid || "—", { nombre: p.finca?.nombre || "Sin finca", n: (evaluadas.get(p.finca?.uuid || "—")?.n || 0) + 1 });
                    return [...evaluadas.entries()]
                      .sort((a, b) => a[1].nombre.localeCompare(b[1].nombre))
                      .map(([k, e]) => {
                        const fx = ritmos.porFinca.get(k);
                        return (
                          <tr
                            key={k}
                            role={k !== "—" ? "button" : undefined}
                            title={k !== "—" ? "Ver las evaluaciones de esta finca, planta por planta" : undefined}
                            onClick={() => {
                              if (k === "—") return;
                              setFincaUuid(k);
                              setVista("planta");
                            }}
                          >
                            <td className="fw-medium text-success">{e.nombre}</td>
                            <td className="text-end">{e.n}</td>
                            <td className="text-end">{fx?.plantas || 0}</td>
                            <td className="text-end fw-semibold">{fx && fx.semanas > 0 ? (fx.hojas / fx.semanas).toFixed(2) : "—"}</td>
                          </tr>
                        );
                      });
                  })()}
                </tbody>
              </table>
            </div>
            <div className="text-secondary mt-2" style={{ fontSize: "0.72rem" }}>Toca una finca para ver sus evaluaciones planta por planta.</div>
          </div>
          ) : (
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
          )}
        </>
      )}
    </div>
  );
}
