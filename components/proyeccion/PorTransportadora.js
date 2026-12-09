"use client";

// Contenedores por transportadora (Proyección semanal).
// Los contenedores oficiales de cada producto (los de «Cajas por producto») se reparten entre las fincas que pueden hacerlo,
// según las cajas proyectadas de cada finca × el % de ese producto en su mezcla aprendida de Programación de corte; luego se
// suman por la transportadora de cada finca. Así el total cuadra con Cajas por producto. Contenedores con decimales.
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { FiChevronDown, FiChevronRight, FiDownload } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import { repartirKilos } from "@/components/proyeccion/PorProducto";

const fmt = (n, d = 1) => Number(n || 0).toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d });
const SIN_TRANSP = "__sin__";
const SIN_FINCA = "__sinfinca__";

export default function PorTransportadora({ resultado, productos, ajustes, puedeEditar }) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [verAsignacion, setVerAsignacion] = useState(false);
  const [productosDe, setProductosDe] = useState(null); // fincaUuid con el panel de productos abierto

  const cargar = useCallback(() => {
    apiFetch("/pronostico/transportadoras")
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (abierto && !datos) cargar();
  }, [abierto, datos, cargar]);

  const asignar = async (fincaUuid, transportadoraUuid) => {
    setError("");
    try {
      await apiFetch("/pronostico/transportadoras/asignacion", { method: "PUT", body: JSON.stringify({ fincaUuid, transportadoraUuid: transportadoraUuid || null }) });
      setDatos((d) => ({ ...d, fincas: { ...d.fincas, [fincaUuid]: { ...d.fincas[fincaUuid], transportadoraUuid: transportadoraUuid || null } } }));
    } catch (e) {
      setError(e.message);
    }
  };
  const corregir = async (fincaUuid, productoUuid, permitido) => {
    setError("");
    try {
      await apiFetch("/pronostico/transportadoras/productos", { method: "PUT", body: JSON.stringify({ fincaUuid, productoUuid, permitido }) });
      cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const tasa = resultado.meta.tasaConversion ?? 18.6;
  const nombreTransp = useMemo(() => new Map((datos?.transportadoras || []).map((t) => [t.uuid, t.nombre])), [datos]);
  const nombreProd = useMemo(() => new Map(productos.map((p) => [p.uuid, p.nombre])), [productos]);

  const calculo = useMemo(() => {
    if (!datos) return null;
    const semanas = new Map();
    for (const f of resultado.filas) {
      const t = semanas.get(f.semanaCodigo) || { semanaCodigo: f.semanaCodigo, numeroSemana: f.numeroSemana, cajas: 0, porFinca: {} };
      const c = Number(f.cajas) || 0;
      t.cajas += c;
      t.porFinca[f.fincaUuid] = (t.porFinca[f.fincaUuid] || 0) + c;
      semanas.set(f.semanaCodigo, t);
    }
    const permite = (fincaUuid, productoUuid) => {
      const p = datos.fincas[fincaUuid]?.permitidos;
      return !p || p.includes(productoUuid);
    };
    const columnas = new Set();
    const filas = [...semanas.values()].map((s) => {
      const kgPorFinca = Object.fromEntries(Object.entries(s.porFinca).map(([u, c]) => [u, c * tasa]));
      const rep = repartirKilos(s.cajas * tasa, productos, s.numeroSemana, kgPorFinca, ajustes?.[s.semanaCodigo] || null);
      const porTransp = {};
      const detalle = {}; // columna → { fincaNombre: contenedores }
      let total = 0;
      const sumar = (col, quien, v) => {
        porTransp[col] = (porTransp[col] || 0) + v;
        detalle[col] = detalle[col] || {};
        detalle[col][quien] = (detalle[col][quien] || 0) + v;
        columnas.add(col);
      };
      for (const p of productos) {
        const cc = Number(p.cajasPorContenedor) || 0;
        const cajasP = Number(rep.cajas[p.uuid]) || 0;
        if (!(cc > 0) || !(cajasP > 0)) continue;
        const cont = cajasP / cc;
        total += cont;
        const fincas = Object.keys(s.porFinca).filter((u) => datos.fincas[u] && permite(u, p.uuid));
        let pesos = fincas.map((u) => [u, s.porFinca[u] * (datos.fincas[u].mezcla?.[p.uuid] || 0)]);
        if (!pesos.some(([, w]) => w > 0)) pesos = fincas.map((u) => [u, s.porFinca[u]]);
        const suma = pesos.reduce((a, [, w]) => a + w, 0);
        if (!(suma > 0)) {
          sumar(SIN_FINCA, p.nombre, cont);
          continue;
        }
        for (const [u, w] of pesos) {
          if (!(w > 0)) continue;
          const col = datos.fincas[u].transportadoraUuid || SIN_TRANSP;
          sumar(col, datos.fincas[u].nombre, (cont * w) / suma);
        }
      }
      return { semanaCodigo: s.semanaCodigo, porTransp, detalle, total };
    });
    const orden = [...columnas].sort((a, b) => {
      const rank = (x) => (x === SIN_FINCA ? 2 : x === SIN_TRANSP ? 1 : 0);
      return rank(a) - rank(b) || (nombreTransp.get(a) || "").localeCompare(nombreTransp.get(b) || "");
    });
    return { filas, columnas: orden };
  }, [datos, resultado, productos, ajustes, tasa, nombreTransp]);

  const titulo = (col) => (col === SIN_TRANSP ? "Sin transportadora" : col === SIN_FINCA ? "Sin finca que lo haga" : nombreTransp.get(col) || "—");

  const descargar = async () => {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Por transportadora");
    ws.addRow(["Semana", ...calculo.columnas.map(titulo), "Total"]).font = { bold: true };
    for (const f of calculo.filas) ws.addRow([f.semanaCodigo, ...calculo.columnas.map((c) => Math.round((f.porTransp[c] || 0) * 10) / 10), Math.round(f.total * 10) / 10]);
    ws.addRow(["Total", ...calculo.columnas.map((c) => Math.round(calculo.filas.reduce((a, f) => a + (f.porTransp[c] || 0), 0) * 10) / 10), Math.round(calculo.filas.reduce((a, f) => a + f.total, 0) * 10) / 10]).font = { bold: true };
    ws.columns.forEach((c, i) => (c.width = i === 0 ? 12 : 18));
    const buffer = await wb.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "proyeccion-contenedores-por-transportadora.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  const fincasLista = datos ? Object.entries(datos.fincas).sort((a, b) => a[1].nombre.localeCompare(b[1].nombre)) : [];
  const encabezado = { background: "#1f7a3a", color: "#fff", fontWeight: 600, fontSize: 12, whiteSpace: "pre-line" };

  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <button type="button" className="btn btn-link p-0 text-decoration-none text-dark fw-semibold d-flex align-items-center gap-1" onClick={() => setAbierto((v) => !v)}>
          {abierto ? <FiChevronDown /> : <FiChevronRight />} Contenedores por transportadora
        </button>
        {datos && datos.acierto !== null && (
          <span className="small text-secondary" title="Se estima cada una de las últimas semanas con lo programado antes de ella y se compara con la Programación de corte real (contenedores por finca y producto).">
            Acierto del modelo: <strong>{fmt(datos.acierto)} %</strong> ({datos.semanasMedidas} semanas medidas)
          </span>
        )}
      </div>
      {abierto && (
        <div className="mt-2">
          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          <p className="small text-secondary mb-2">
            Los contenedores de cada producto (los de <strong>Cajas por producto</strong>) se reparten entre las fincas que pueden hacerlo, según lo que cada finca ha programado de ese producto en
            Programación de corte (pesa más lo reciente y la misma época del año pasado). Luego se suman por la transportadora de cada finca. El total cuadra con Cajas por producto.
          </p>
          {!datos && !error && <div className="small text-secondary">Cargando...</div>}
          {datos && (
            <>
              <div className="d-flex flex-wrap gap-2 mb-2">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={() => setVerAsignacion((v) => !v)}>
                  {verAsignacion ? "Ocultar fincas y transportadoras" : "Fincas y transportadoras"}
                </button>
                {calculo?.filas.length > 0 && (
                  <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 d-flex align-items-center gap-1" onClick={descargar}>
                    <FiDownload /> Excel
                  </button>
                )}
              </div>
              {!datos.transportadoras.length && <div className="alert alert-warning py-2 small">No hay transportadoras. Sincronízalas en Maestros → Transportadoras.</div>}
              {verAsignacion && (
                <div className="border rounded-3 p-2 mb-3">
                  <table className="table table-sm mb-0 align-middle small">
                    <thead>
                      <tr>
                        <th>Finca</th>
                        <th>Transportadora</th>
                        <th>Mezcla aprendida</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {fincasLista.map(([uuid, f]) => (
                        <Fragment key={uuid}>
                          <tr>
                            <td className="fw-medium">{f.nombre}</td>
                            <td style={{ minWidth: 200 }}>
                              <select className="form-select form-select-sm" value={f.transportadoraUuid || ""} disabled={!puedeEditar} onChange={(e) => asignar(uuid, e.target.value)}>
                                <option value="">Sin transportadora</option>
                                {datos.transportadoras.map((t) => (
                                  <option key={t.uuid} value={t.uuid}>
                                    {t.nombre}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="text-secondary">
                              {f.usaMezclaGeneral && <span className="badge bg-warning-subtle text-warning-emphasis me-1">usa la mezcla general</span>}
                              {Object.entries(f.mezcla)
                                .filter(([p]) => nombreProd.has(p))
                                .sort((a, b) => b[1] - a[1])
                                .map(([p, x]) => `${nombreProd.get(p)} ${fmt(x * 100, 0)} %`)
                                .join(" · ") || "—"}
                            </td>
                            <td className="text-end">
                              <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setProductosDe((v) => (v === uuid ? null : uuid))}>
                                Productos
                              </button>
                            </td>
                          </tr>
                          {productosDe === uuid && (
                            <tr>
                              <td colSpan={4} className="bg-light">
                                <div className="small text-secondary mb-1">Productos que puede hacer esta finca. Vienen de lo programado en los últimos 12 meses; lo corregido a mano se marca con «manual».</div>
                                <div className="d-flex flex-wrap gap-3">
                                  {productos.map((p) => {
                                    const corregido = f.corregidos?.[p.uuid];
                                    const marcado = f.permitidos ? f.permitidos.includes(p.uuid) : true;
                                    return (
                                      <label key={p.uuid} className="form-check-label d-flex align-items-center gap-1">
                                        <input type="checkbox" className="form-check-input m-0" checked={marcado} disabled={!puedeEditar} onChange={(e) => corregir(uuid, p.uuid, e.target.checked)} />
                                        {p.nombre}
                                        {corregido !== undefined && (
                                          <button type="button" className="btn btn-link btn-sm p-0 text-warning-emphasis" title="Quitar la corrección (volver a lo aprendido)" disabled={!puedeEditar} onClick={() => corregir(uuid, p.uuid, null)}>
                                            manual
                                          </button>
                                        )}
                                      </label>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {calculo && calculo.filas.length > 0 && (
                <div className="table-responsive" style={{ maxHeight: 520 }}>
                  <table className="table table-sm table-bordered mb-0 align-middle small">
                    <thead style={{ position: "sticky", top: 0 }}>
                      <tr>
                        <th style={encabezado}>Semana</th>
                        {calculo.columnas.map((c) => (
                          <th key={c} className="text-center" style={encabezado}>
                            {titulo(c)}
                          </th>
                        ))}
                        <th className="text-center" style={encabezado}>
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {calculo.filas.map((f) => (
                        <tr key={f.semanaCodigo}>
                          <td className="fw-medium">{f.semanaCodigo}</td>
                          {calculo.columnas.map((c) => (
                            <td
                              key={c}
                              className={`text-end ${c === SIN_FINCA && f.porTransp[c] ? "text-danger" : ""}`}
                              title={Object.entries(f.detalle[c] || {})
                                .sort((a, b) => b[1] - a[1])
                                .map(([n, v]) => `${n}: ${fmt(v)}`)
                                .join("\n")}
                            >
                              {f.porTransp[c] ? fmt(f.porTransp[c]) : "—"}
                            </td>
                          ))}
                          <td className="text-end fw-semibold">{fmt(f.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="table-light fw-semibold">
                        <td>Total</td>
                        {calculo.columnas.map((c) => (
                          <td key={c} className="text-end">
                            {fmt(calculo.filas.reduce((a, f) => a + (f.porTransp[c] || 0), 0))}
                          </td>
                        ))}
                        <td className="text-end">{fmt(calculo.filas.reduce((a, f) => a + f.total, 0))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              {calculo?.columnas.includes(SIN_FINCA) && <div className="small text-danger mt-1">«Sin finca que lo haga»: productos que ninguna finca tiene marcados. Revísalos en «Fincas y transportadoras» → Productos.</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
