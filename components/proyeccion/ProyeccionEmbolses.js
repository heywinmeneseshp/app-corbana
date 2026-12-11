"use client";

// Proyección de embolses: semanal (últimas semanas reales + las próximas) y mensual (año completo, real + proyectado).
// Cálculo en el servidor: hectáreas productivas × embolse por hectárea de años pasados ajustado al nivel de este año.
import { useEffect, useState } from "react";
import { FiActivity, FiDownload } from "react-icons/fi";
import { apiFetch } from "@/lib/api";

// Mismo estilo que la tabla de la Proyección anual de cajas.
const ENC = { background: "#166534", color: "#fff" };
const PRIMERA = "#e8f6ee";
const PIE = "#d1ecdc";

const n = (v) => (v === null || v === undefined ? "—" : Math.round(v).toLocaleString("es-CO"));
const dif = (v) =>
  v === null || v === undefined ? <span className="text-secondary">—</span> : <span className={v >= 0 ? "text-success" : "text-danger"}>{v > 0 ? "+" : ""}{n(v)}</span>;

export default function ProyeccionEmbolses({ modo }) {
  const anioActual = new Date().getFullYear();
  const [fincas, setFincas] = useState([]);
  // Fincas elegidas (vacío = todas).
  const [fincaUuids, setFincaUuids] = useState([]);
  const [fincasAbierto, setFincasAbierto] = useState(false);
  const [semanas, setSemanas] = useState(12);
  // Semanal: total por semana o una fila por finca.
  const [porFinca, setPorFinca] = useState(false);
  const [anio, setAnio] = useState(anioActual);
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/fincas?limit=100").then((r) => setFincas(r.items || [])).catch(() => {});
  }, []);

  useEffect(() => {
    const p = new URLSearchParams({ semanas: String(semanas), anio: String(anio) });
    if (fincaUuids.length) p.set("fincaUuids", fincaUuids.join(","));
    setCargando(true);
    setError("");
    apiFetch(`/pronostico/embolses?${p}`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [fincaUuids, semanas, anio]);

  // Excel con lo que se ve: total por semana o semanas × fincas.
  async function descargarExcel() {
    const ExcelJS = (await import("exceljs")).default;
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet(porFinca ? "Por finca" : "Total");
    hoja.addRow(["Proyección de embolses semanal"]).font = { bold: true, size: 12 };
    hoja.addRow(["Semanas en cursiva: proyectadas (hectáreas productivas × comportamiento de años pasados)"]).font = { italic: true, color: { argb: "FF6B7280" } };
    hoja.addRow([]);
    const verde = { type: "pattern", pattern: "solid", fgColor: { argb: "FF166534" } };
    let enc;
    if (porFinca) {
      enc = hoja.addRow(["Semana", ...data.porFinca.map((f) => f.finca), "Total"]);
      data.semanal.forEach((s, i) => {
        const r = hoja.addRow([s.semana, ...data.porFinca.map((f) => f.valores[i].embolse), s.embolse]);
        if (s.tipo !== "REAL") r.font = { italic: true, color: { argb: "FF475569" } };
      });
      hoja.addRow(["Total", ...data.porFinca.map((f) => f.total), data.semanal.reduce((a, s) => a + s.embolse, 0)]).font = { bold: true };
    } else {
      enc = hoja.addRow(["Semana", "Tipo", "Hectáreas", "Embolse", "Embolse/ha", "Año anterior", "Diferencia"]);
      for (const s of data.semanal) {
        const r = hoja.addRow([s.semana, s.tipo === "REAL" ? "Real" : "Proyectado", s.hectareas, s.embolse, s.embolsePorHa, s.anioAnterior, s.diferencia]);
        if (s.tipo !== "REAL") r.font = { italic: true, color: { argb: "FF475569" } };
      }
    }
    enc.eachCell((c) => {
      c.fill = verde;
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    });
    hoja.columns.forEach((c, i) => {
      c.width = i === 0 ? 12 : 14;
      if (i > 0) c.numFmt = "#,##0.##";
    });
    hoja.views = [{ state: "frozen", xSplit: 1, ySplit: enc.number }];
    const blob = new Blob([await libro.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `proyeccion-embolses-${porFinca ? "por-finca" : "total"}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const totalMensual = (data?.mensual || []).reduce((a, m) => ({ total: a.total + m.total, anterior: a.anterior + m.anioAnterior }), { total: 0, anterior: 0 });

  return (
    <div>
      <div className="mb-3 d-flex flex-wrap align-items-start justify-content-between gap-3">
        <div>
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <FiActivity /> Proyección de embolses semanal
          </h1>
          <p className="text-secondary mb-0 small">
            Hectáreas productivas por el comportamiento de años pasados (ajustado al nivel de este año). Las semanas ya cargadas muestran el embolse real; lo proyectado va en cursiva.
          </p>
        </div>
        <button type="button" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" onClick={descargarExcel} disabled={!data?.semanal?.length}>
          <FiDownload /> Exportar Excel
        </button>
      </div>
      <div className="card border-0 shadow-sm rounded-4 mb-3">
        <div className="card-body py-2 d-flex flex-wrap align-items-end gap-3">
          <div>
            <label className="form-label small mb-0">Fincas</label>
            <div className="position-relative">
              <button type="button" className="form-select form-select-sm text-start" style={{ minWidth: 200 }} onClick={() => setFincasAbierto((v) => !v)}>
                {fincaUuids.length === 0
                  ? `Todas (${fincas.length})`
                  : fincaUuids.length <= 2
                    ? fincas.filter((f) => fincaUuids.includes(f.uuid)).map((f) => f.nombre).join(", ")
                    : `${fincaUuids.length} de ${fincas.length}`}
              </button>
              {fincasAbierto && (
                <>
                  <div className="position-fixed top-0 start-0 w-100 h-100" style={{ zIndex: 1040 }} onClick={() => setFincasAbierto(false)} />
                  <div className="position-absolute start-0 mt-1 bg-white border rounded-3 shadow p-2 small" style={{ zIndex: 1041, width: 240, maxHeight: "55vh", overflowY: "auto" }}>
                    <label className="d-flex align-items-center gap-2 py-1 fw-semibold border-bottom mb-1">
                      <input type="checkbox" className="form-check-input m-0" checked={fincaUuids.length === 0} onChange={() => setFincaUuids([])} /> Todas
                    </label>
                    {fincas.map((f) => (
                      <label key={f.uuid} className="d-flex align-items-center gap-2 py-1">
                        <input
                          type="checkbox"
                          className="form-check-input m-0"
                          checked={fincaUuids.includes(f.uuid)}
                          onChange={(e) => setFincaUuids((prev) => (e.target.checked ? [...prev, f.uuid] : prev.filter((u) => u !== f.uuid)))}
                        />
                        {f.nombre}
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
          {modo === "mensual" ? (
            <div>
              <label className="form-label small mb-0">Año</label>
              <select className="form-select form-select-sm" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
                {[anioActual - 2, anioActual - 1, anioActual, anioActual + 1].map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="form-label small mb-0">Semanas a proyectar</label>
              <input type="number" min={1} max={53} className="form-control form-control-sm" style={{ width: 110 }} value={semanas} onChange={(e) => setSemanas(Math.max(1, Math.min(53, Number(e.target.value) || 1)))} />
            </div>
          )}
          <div className="ms-auto d-inline-flex p-1 rounded-3" style={{ background: "#e6eee8" }} role="tablist">
            {[
              [false, "Total"],
              [true, "Por finca"],
            ].map(([valor, texto]) => (
              <button
                key={texto}
                type="button"
                className="btn btn-sm border-0 px-3"
                style={porFinca === valor ? { background: "#fff", color: "#166534", fontWeight: 600, boxShadow: "0 1px 2px rgba(0,0,0,.1)" } : { color: "#475569" }}
                onClick={() => setPorFinca(valor)}
              >
                {texto}
              </button>
            ))}
          </div>
          {cargando && <span className="small text-secondary">Calculando…</span>}
        </div>
      </div>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {data && (
        <div className="card border-0 shadow-sm rounded-3 overflow-hidden">
          <div className="table-responsive">
            {modo === "mensual" ? (
              <table className="table table-sm table-hover mb-0 align-middle small">
                <thead className="table-light">
                  <tr>
                    <th>Mes</th>
                    <th className="text-end">Real</th>
                    <th className="text-end">Proyectado</th>
                    <th className="text-end">Total</th>
                    <th className="text-end">Año anterior</th>
                    <th className="text-end">Dif.</th>
                  </tr>
                </thead>
                <tbody>
                  {data.mensual.map((m) => (
                    <tr key={m.mes}>
                      <td>{m.nombre}</td>
                      <td className="text-end">{m.real ? n(m.real) : "—"}</td>
                      <td className="text-end text-primary">{m.proyectado ? n(m.proyectado) : "—"}</td>
                      <td className="text-end fw-semibold">{n(m.total)}</td>
                      <td className="text-end text-secondary">{m.anioAnterior ? n(m.anioAnterior) : "—"}</td>
                      <td className="text-end">{dif(m.diferencia)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="table-light fw-semibold">
                  <tr>
                    <td>Total {data.anio}</td>
                    <td />
                    <td />
                    <td className="text-end">{n(totalMensual.total)}</td>
                    <td className="text-end">{n(totalMensual.anterior)}</td>
                    <td className="text-end">{dif(totalMensual.anterior ? totalMensual.total - totalMensual.anterior : null)}</td>
                  </tr>
                </tfoot>
              </table>
            ) : porFinca ? (
              <div className="table-responsive" style={{ maxHeight: "65vh" }}>
                <table className="table table-sm table-hover table-bordered align-middle mb-0 small" style={{ whiteSpace: "nowrap", "--bs-table-border-color": "#b9c9be" }}>
                  <thead style={{ position: "sticky", top: 0, zIndex: 2 }}>
                    <tr>
                      <th style={{ position: "sticky", left: 0, ...ENC, zIndex: 3, minWidth: 90 }}>Semana</th>
                      {data.porFinca.map((f) => (
                        <th key={f.fincaUuid} className="text-center" style={{ minWidth: 92, ...ENC }}>{f.finca}</th>
                      ))}
                      <th className="text-center" style={{ minWidth: 100, ...ENC }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.semanal.map((s, i) => {
                      const proy = s.tipo !== "REAL";
                      const celda = proy ? { fontStyle: "italic", color: "#475569" } : {};
                      return (
                        <tr key={s.semanaUuid}>
                          <td className="fw-semibold" style={{ position: "sticky", left: 0, background: PRIMERA, color: "#14532d", zIndex: 1 }} title={proy ? "Proyectado" : "Real"}>
                            {s.semana}
                            {proy && <span className="ms-1 fw-normal text-secondary" style={{ fontSize: "0.65rem" }}>proy.</span>}
                          </td>
                          {data.porFinca.map((f) => (
                            <td key={f.fincaUuid} className="text-center" style={celda} title={`${f.valores[i].hectareas} ha`}>{n(f.valores[i].embolse)}</td>
                          ))}
                          <td className="text-center fw-semibold" style={{ background: PIE, ...celda }}>{n(s.embolse)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot style={{ position: "sticky", bottom: 0 }}>
                    <tr className="fw-bold" style={{ background: PIE }}>
                      <td style={{ position: "sticky", left: 0, ...ENC }}>Total</td>
                      {data.porFinca.map((f) => (
                        <td key={f.fincaUuid} className="text-center" style={{ background: PIE }}>{n(f.total)}</td>
                      ))}
                      <td className="text-center" style={ENC}>{n(data.semanal.reduce((a, s) => a + s.embolse, 0))}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="table-responsive" style={{ maxHeight: "65vh" }}>
                <table className="table table-sm table-hover table-bordered align-middle mb-0 small" style={{ whiteSpace: "nowrap", "--bs-table-border-color": "#b9c9be" }}>
                  <thead style={{ position: "sticky", top: 0, zIndex: 2 }}>
                    <tr>
                      <th style={{ position: "sticky", left: 0, ...ENC, zIndex: 3, minWidth: 90 }}>Semana</th>
                      {["Hectáreas", "Embolse", "Embolse/ha", "Año anterior", "Dif."].map((t) => (
                        <th key={t} className="text-center" style={{ minWidth: 100, ...ENC }}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.semanal.map((s) => {
                      const proy = s.tipo !== "REAL";
                      const celda = proy ? { fontStyle: "italic", color: "#475569" } : {};
                      return (
                        <tr key={s.semanaUuid}>
                          <td className="fw-semibold" style={{ position: "sticky", left: 0, background: PRIMERA, color: "#14532d", zIndex: 1 }} title={proy ? "Proyectado" : "Real"}>
                            {s.semana}
                            {proy && <span className="ms-1 fw-normal text-secondary" style={{ fontSize: "0.65rem" }}>proy.</span>}
                          </td>
                          <td className="text-center" style={celda}>{s.hectareas.toLocaleString("es-CO")}</td>
                          <td className="text-center fw-semibold" style={{ background: PIE, ...celda }}>{n(s.embolse)}</td>
                          <td className="text-center" style={celda}>{s.embolsePorHa ?? "—"}</td>
                          <td className="text-center text-secondary">{n(s.anioAnterior)}</td>
                          <td className="text-center">{dif(s.diferencia)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot style={{ position: "sticky", bottom: 0 }}>
                    <tr className="fw-bold" style={{ background: PIE }}>
                      <td style={{ position: "sticky", left: 0, ...ENC }}>Total</td>
                      <td style={{ background: PIE }} />
                      <td className="text-center" style={ENC}>{n(data.semanal.reduce((a, s) => a + s.embolse, 0))}</td>
                      <td style={{ background: PIE }} />
                      <td className="text-center" style={{ background: PIE }}>{n(data.semanal.reduce((a, s) => a + (s.anioAnterior || 0), 0))}</td>
                      <td style={{ background: PIE }} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
