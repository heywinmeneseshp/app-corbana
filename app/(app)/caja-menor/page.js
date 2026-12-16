"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FiCheckCircle, FiDollarSign, FiEdit2, FiFileText, FiPaperclip, FiPlus, FiPrinter, FiTrash2, FiX } from "react-icons/fi";
import { apiFetch, apiFetchBlob, apiFetchFormData } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";
import InfoModulo from "@/components/InfoModulo";

const pesos = (n) => `$ ${Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;
const fecha = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const hoy = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const GASTO_VACIO = { uuid: null, fecha: "", concepto: "", proveedor: "", nit: "", numeroFactura: "", valor: "", archivos: [] };

async function abrirBlob(path) {
  const blob = await apiFetchBlob(path);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Caja menor: el responsable registra los gastos (con foto o PDF de la factura), los agrupa en legalizaciones para pedir
// el reembolso y saca los PDF. Quien administra las cajas ve todas y marca las legalizaciones como reembolsadas.
export default function CajaMenorPage() {
  const [datos, setDatos] = useState(null);
  const [cajaUuid, setCajaUuid] = useState("");
  const [caja, setCaja] = useState(null);
  const [tab, setTab] = useState("gastos");
  const [gastos, setGastos] = useState([]);
  const [legalizaciones, setLegalizaciones] = useState([]);
  const [filtro, setFiltro] = useState({ desde: "", hasta: "", estado: "" });
  const [seleccion, setSeleccion] = useState([]);
  const [gastoForm, setGastoForm] = useState(null);
  const [legalizarForm, setLegalizarForm] = useState(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    apiFetch("/cajas-menores")
      .then((d) => {
        setDatos(d);
        const activa = d.cajas.find((c) => c.estado) || d.cajas[0];
        if (activa) setCajaUuid(activa.uuid);
      })
      .catch((e) => setError(e.message));
  }, []);

  const cargar = useCallback(async () => {
    if (!cajaUuid) return;
    setError("");
    try {
      const q = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString();
      const [c, g, l] = await Promise.all([
        apiFetch(`/cajas-menores/${cajaUuid}`),
        apiFetch(`/cajas-menores/${cajaUuid}/gastos${q ? `?${q}` : ""}`),
        apiFetch(`/cajas-menores/${cajaUuid}/legalizaciones`),
      ]);
      setCaja(c);
      setGastos(g);
      setLegalizaciones(l);
      setSeleccion([]);
    } catch (e) {
      setError(e.message);
    }
  }, [cajaUuid, filtro]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const sinLegalizar = useMemo(() => gastos.filter((g) => !g.legalizacion), [gastos]);
  const totalSeleccion = gastos.filter((g) => seleccion.includes(g.uuid)).reduce((s, g) => s + g.valor, 0);

  async function accion(fn) {
    setOcupado(true);
    setError("");
    try {
      await fn();
      await cargar();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function guardarGasto(e) {
    e.preventDefault();
    const f = gastoForm;
    const ok = await accion(async () => {
      if (f.uuid) {
        await apiFetch(`/cajas-menores/gastos/${f.uuid}`, {
          method: "PUT",
          body: JSON.stringify({ fecha: f.fecha, concepto: f.concepto, proveedor: f.proveedor, nit: f.nit, numeroFactura: f.numeroFactura, valor: Number(f.valor) }),
        });
        if (f.archivos.length) {
          const fd = new FormData();
          f.archivos.forEach((a) => fd.append("soportes", a));
          await apiFetchFormData(`/cajas-menores/gastos/${f.uuid}/soportes`, fd);
        }
      } else {
        const fd = new FormData();
        for (const k of ["fecha", "concepto", "proveedor", "nit", "numeroFactura", "valor"]) if (String(f[k] ?? "").trim()) fd.append(k, f[k]);
        f.archivos.forEach((a) => fd.append("soportes", a));
        await apiFetchFormData(`/cajas-menores/${cajaUuid}/gastos`, fd);
      }
    });
    if (ok) setGastoForm(null);
  }

  async function crearLegalizacion(e) {
    e.preventDefault();
    const ok = await accion(() =>
      apiFetch(`/cajas-menores/${cajaUuid}/legalizaciones`, {
        method: "POST",
        body: JSON.stringify({ gastoUuids: seleccion.length ? seleccion : sinLegalizar.map((g) => g.uuid), observacion: legalizarForm.observacion || null }),
      }),
    );
    if (ok) {
      setLegalizarForm(null);
      setTab("legalizaciones");
    }
  }

  const sinCajas = datos && datos.cajas.length === 0;

  return (
    <RequirePermission code="menu.caja_menor">
      <div className="px-2 px-md-3 py-2">
        <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
          <div>
            <h1 className="h4 fw-bold mb-0 d-flex align-items-center gap-2">
              <FiDollarSign /> Caja menor <InfoModulo titulo="Caja menor" />
            </h1>
            <p className="text-secondary small mb-0">Registra los gastos con su soporte y agrúpalos en una legalización para pedir el reembolso.</p>
          </div>
          {datos && datos.cajas.length > 1 && (
            <select className="form-select form-select-sm" style={{ minWidth: 240, maxWidth: 360 }} value={cajaUuid} onChange={(e) => setCajaUuid(e.target.value)}>
              {datos.cajas.map((c) => (
                <option key={c.uuid} value={c.uuid}>
                  {c.nombre}
                  {c.responsable && datos.esGestor ? ` — ${c.responsable.nombre}` : ""}
                  {c.estado ? "" : " (inactiva)"}
                </option>
              ))}
            </select>
          )}
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {sinCajas && <div className="alert alert-light border small">No tienes cajas menores asignadas.</div>}

        {caja && (
          <>
            <div className="row g-2 mb-3">
              {[
                ["Fondo", caja.montoFondo, "#475569", FiDollarSign],
                ["Saldo disponible", caja.saldo, caja.saldo < caja.montoFondo * 0.2 ? "#dc2626" : "#16a34a", FiCheckCircle],
                ["Gastos sin legalizar", caja.sinLegalizar, "#d97706", FiPaperclip],
                ["Por reembolsar", caja.porReembolsar, "#2563eb", FiFileText],
              ].map(([t, v, color, Icono]) => (
                <div key={t} className="col-6 col-lg-3">
                  <div className="card border-0 shadow-sm rounded-3 h-100" style={{ borderLeft: `4px solid ${color}` }}>
                    <div className="card-body py-2 px-3 d-flex align-items-center gap-3">
                      <span className="d-none d-sm-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0" style={{ width: 36, height: 36, background: `${color}1a`, color }}>
                        <Icono size={17} />
                      </span>
                      <div className="min-w-0">
                        <div className="small text-secondary text-truncate">{t}</div>
                        <div className="fs-5 fw-bold lh-sm" style={{ color }}>{pesos(v)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {caja.montoFondo > 0 && (
              <div className="mb-3">
                <div className="d-flex justify-content-between small text-secondary mb-1">
                  <span>
                    <strong className="text-body">{caja.nombre}</strong> · Responsable: {caja.responsable?.nombre || "—"}
                    {!caja.estado && <span className="text-danger"> · Caja inactiva: no admite gastos nuevos</span>}
                  </span>
                  <span>{Math.round((caja.saldo / caja.montoFondo) * 100)} % disponible</span>
                </div>
                <div className="progress" style={{ height: 6 }}>
                  <div className="progress-bar" style={{ width: `${Math.max(0, Math.min(100, (caja.saldo / caja.montoFondo) * 100))}%`, background: caja.saldo < caja.montoFondo * 0.2 ? "#dc2626" : "#16a34a" }} />
                </div>
              </div>
            )}

            <div className="card border-0 shadow-sm rounded-3 mb-2">
              <div className="card-body py-2 px-3 d-flex flex-wrap gap-2 align-items-center">
                <ul className="nav nav-pills small flex-nowrap">
                  {[["gastos", `Gastos (${gastos.length})`], ["legalizaciones", `Legalizaciones (${legalizaciones.length})`]].map(([k, t]) => (
                    <li key={k} className="nav-item">
                      <button type="button" className={`nav-link rounded-1 py-1 px-3 ${tab === k ? "active" : "text-secondary"}`} style={tab === k ? { background: "#15803d" } : undefined} onClick={() => setTab(k)}>
                        {t}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="vr d-none d-md-block mx-1" />
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-secondary">Desde</span>
                  <input type="date" className="form-control form-control-sm" style={{ width: 140 }} value={filtro.desde} onChange={(e) => setFiltro({ ...filtro, desde: e.target.value })} />
                </div>
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-secondary">Hasta</span>
                  <input type="date" className="form-control form-control-sm" style={{ width: 140 }} value={filtro.hasta} onChange={(e) => setFiltro({ ...filtro, hasta: e.target.value })} />
                </div>
                {tab === "gastos" && (
                  <select className="form-select form-select-sm" style={{ width: 150 }} value={filtro.estado} onChange={(e) => setFiltro({ ...filtro, estado: e.target.value })}>
                    <option value="">Todos</option>
                    <option value="SIN_LEGALIZAR">Sin legalizar</option>
                    <option value="LEGALIZADO">Legalizados</option>
                  </select>
                )}
                <div className="ms-auto d-flex gap-2 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1 rounded-1"
                    onClick={() => {
                      const q = new URLSearchParams(Object.entries({ desde: filtro.desde, hasta: filtro.hasta }).filter(([, v]) => v)).toString();
                      abrirBlob(`/cajas-menores/${cajaUuid}/reporte/pdf${q ? `?${q}` : ""}`).catch((e) => setError(e.message));
                    }}
                  >
                    <FiPrinter /> Reporte PDF
                  </button>
                  {tab === "gastos" && sinLegalizar.length > 0 && (
                    <button type="button" className="btn btn-outline-primary btn-sm d-flex align-items-center gap-1 rounded-1" disabled={ocupado} onClick={() => setLegalizarForm({ observacion: "" })}>
                      <FiFileText /> Legalizar {seleccion.length ? `${seleccion.length} seleccionados` : "todos"}
                    </button>
                  )}
                  {tab === "gastos" && caja.estado && (
                    <button type="button" className="btn btn-brand btn-sm d-flex align-items-center gap-1 rounded-1" onClick={() => setGastoForm({ ...GASTO_VACIO, fecha: hoy() })}>
                      <FiPlus /> Nuevo gasto
                    </button>
                  )}
                </div>
              </div>
            </div>

            {tab === "gastos" ? (
              <div className="card border-0 shadow-sm rounded-3">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 tabla-compacta">
                    <thead className="table-light small text-secondary">
                      <tr>
                        <th style={{ width: 30 }}>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            title="Seleccionar los gastos sin legalizar"
                            checked={sinLegalizar.length > 0 && seleccion.length === sinLegalizar.length}
                            onChange={(e) => setSeleccion(e.target.checked ? sinLegalizar.map((g) => g.uuid) : [])}
                          />
                        </th>
                        <th className="fw-medium">Fecha</th>
                        <th className="fw-medium">Concepto</th>
                        <th className="fw-medium">Proveedor</th>
                        <th className="fw-medium">Factura</th>
                        <th className="fw-medium">Soportes</th>
                        <th className="fw-medium">Legalización</th>
                        <th className="fw-medium text-end">Valor</th>
                        <th style={{ width: 60 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {gastos.length === 0 && (
                        <tr>
                          <td colSpan={9} className="text-center text-secondary small py-3">No hay gastos registrados.</td>
                        </tr>
                      )}
                      {gastos.map((g) => (
                        <tr key={g.uuid}>
                          <td>
                            {!g.legalizacion && (
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={seleccion.includes(g.uuid)}
                                onChange={(e) => setSeleccion((s) => (e.target.checked ? [...s, g.uuid] : s.filter((x) => x !== g.uuid)))}
                              />
                            )}
                          </td>
                          <td className="text-nowrap">{fecha(g.fecha)}</td>
                          <td>{g.concepto}</td>
                          <td className="small">
                            {g.proveedor || "—"}
                            {g.nit ? <span className="text-secondary"> · NIT {g.nit}</span> : null}
                          </td>
                          <td className="small">{g.numeroFactura || "—"}</td>
                          <td className="small">
                            {g.soportes.length === 0 && <span className="text-danger">Sin soporte</span>}
                            {g.soportes.map((s, i) => (
                              <span key={s.uuid} className="me-2 text-nowrap">
                                <button type="button" className="btn btn-link btn-sm p-0 rounded-1" title={s.nombre} onClick={() => abrirBlob(`/cajas-menores/soportes/${s.uuid}/archivo`).catch((e) => setError(e.message))}>
                                  <FiPaperclip /> {i + 1}
                                </button>
                                {!g.legalizacion && (
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm p-0 text-danger rounded-1"
                                    title="Quitar soporte"
                                    onClick={() => confirm("¿Quitar este soporte?") && accion(() => apiFetch(`/cajas-menores/soportes/${s.uuid}`, { method: "DELETE" }))}
                                  >
                                    <FiX />
                                  </button>
                                )}
                              </span>
                            ))}
                          </td>
                          <td className="small">
                            {g.legalizacion ? (
                              <span className={g.legalizacion.estado === "REEMBOLSADA" ? "text-success" : "text-primary"}>
                                N.° {g.legalizacion.numero} · {g.legalizacion.estado === "REEMBOLSADA" ? "Reembolsada" : "Pendiente"}
                              </span>
                            ) : (
                              <span className="text-warning">Sin legalizar</span>
                            )}
                          </td>
                          <td className="text-end fw-medium text-nowrap">{pesos(g.valor)}</td>
                          <td className="text-end text-nowrap celda-acciones">
                            {!g.legalizacion && (
                              <>
                                <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2 rounded-1" title="Editar" onClick={() => setGastoForm({ ...g, proveedor: g.proveedor || "", nit: g.nit || "", numeroFactura: g.numeroFactura || "", archivos: [] })}>
                                  <FiEdit2 />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm text-danger p-0 rounded-1"
                                  title="Eliminar"
                                  disabled={ocupado}
                                  onClick={() => confirm(`¿Eliminar el gasto "${g.concepto}"?`) && accion(() => apiFetch(`/cajas-menores/gastos/${g.uuid}`, { method: "DELETE" }))}
                                >
                                  <FiTrash2 />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {gastos.length > 0 && (
                      <tfoot className="table-light">
                        <tr>
                          <td colSpan={7} className="text-end small fw-medium">
                            {seleccion.length ? `Seleccionados: ${pesos(totalSeleccion)} · ` : ""}Total
                          </td>
                          <td className="text-end fw-bold text-nowrap">{pesos(gastos.reduce((s, g) => s + g.valor, 0))}</td>
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            ) : (
              <div className="card border-0 shadow-sm rounded-3">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 tabla-compacta">
                    <thead className="table-light small text-secondary">
                      <tr>
                        <th className="fw-medium">N.°</th>
                        <th className="fw-medium">Fecha</th>
                        <th className="fw-medium text-center">Gastos</th>
                        <th className="fw-medium">Estado</th>
                        <th className="fw-medium">Elaborada por</th>
                        <th className="fw-medium">Observación</th>
                        <th className="fw-medium text-end">Total</th>
                        <th style={{ width: 90 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {legalizaciones.length === 0 && (
                        <tr>
                          <td colSpan={8} className="text-center text-secondary small py-3">No hay legalizaciones.</td>
                        </tr>
                      )}
                      {legalizaciones.map((l) => (
                        <tr key={l.uuid}>
                          <td className="fw-medium">{l.numero}</td>
                          <td>{fecha(l.fecha)}</td>
                          <td className="text-center">{l.cantidadGastos}</td>
                          <td className="small">
                            {l.estado === "REEMBOLSADA" ? (
                              <span className="text-success" title={l.reembolsadoPor ? `Por ${l.reembolsadoPor}` : ""}>
                                Reembolsada {l.reembolsadoEn ? `el ${fecha(l.reembolsadoEn)}` : ""}
                              </span>
                            ) : (
                              <span className="text-primary">Pendiente de reembolso</span>
                            )}
                          </td>
                          <td className="small">{l.creadoPor || "—"}</td>
                          <td className="small">{l.observacion || ""}</td>
                          <td className="text-end fw-medium text-nowrap">{pesos(l.total)}</td>
                          <td className="text-end text-nowrap celda-acciones">
                            <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2 rounded-1" title="Ver PDF" onClick={() => abrirBlob(`/cajas-menores/legalizaciones/${l.uuid}/pdf`).catch((e) => setError(e.message))}>
                              <FiFileText />
                            </button>
                            {l.estado === "PENDIENTE" && datos?.esGestor && (
                              <button
                                type="button"
                                className="btn btn-link btn-sm text-success p-0 me-2 rounded-1"
                                title="Marcar como reembolsada (repone el fondo)"
                                disabled={ocupado}
                                onClick={() => confirm(`¿Marcar la legalización N.° ${l.numero} como reembolsada? Se repondrán ${pesos(l.total)} al saldo de la caja.`) && accion(() => apiFetch(`/cajas-menores/legalizaciones/${l.uuid}/reembolsar`, { method: "POST" }))}
                              >
                                <FiCheckCircle />
                              </button>
                            )}
                            {l.estado === "PENDIENTE" && (
                              <button
                                type="button"
                                className="btn btn-link btn-sm text-danger p-0 rounded-1"
                                title="Quitar la legalización (sus gastos vuelven a quedar sin legalizar)"
                                disabled={ocupado}
                                onClick={() => confirm(`¿Quitar la legalización N.° ${l.numero}? Sus gastos vuelven a quedar sin legalizar.`) && accion(() => apiFetch(`/cajas-menores/legalizaciones/${l.uuid}`, { method: "DELETE" }))}
                              >
                                <FiTrash2 />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {gastoForm && (
          <ModalShell title={gastoForm.uuid ? "Editar gasto" : "Nuevo gasto"} onClose={() => setGastoForm(null)} width="34rem">
            <form className="p-3" onSubmit={guardarGasto}>
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small mb-1">Fecha</label>
                  <input type="date" className="form-control form-control-sm" required max={hoy()} value={gastoForm.fecha} onChange={(e) => setGastoForm({ ...gastoForm, fecha: e.target.value })} />
                </div>
                <div className="col-6">
                  <label className="form-label small mb-1">Valor ($)</label>
                  <input type="number" step="0.01" min="0.01" className="form-control form-control-sm" required value={gastoForm.valor} onChange={(e) => setGastoForm({ ...gastoForm, valor: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label small mb-1">Concepto</label>
                  <input className="form-control form-control-sm" required maxLength={255} placeholder="Ej.: transporte de insumos" value={gastoForm.concepto} onChange={(e) => setGastoForm({ ...gastoForm, concepto: e.target.value })} />
                </div>
                <div className="col-12 col-sm-6">
                  <label className="form-label small mb-1">Proveedor</label>
                  <input className="form-control form-control-sm" maxLength={150} value={gastoForm.proveedor} onChange={(e) => setGastoForm({ ...gastoForm, proveedor: e.target.value })} />
                </div>
                <div className="col-6 col-sm-3">
                  <label className="form-label small mb-1">NIT / C.C.</label>
                  <input className="form-control form-control-sm" maxLength={30} value={gastoForm.nit} onChange={(e) => setGastoForm({ ...gastoForm, nit: e.target.value })} />
                </div>
                <div className="col-6 col-sm-3">
                  <label className="form-label small mb-1">N.° factura</label>
                  <input className="form-control form-control-sm" maxLength={50} value={gastoForm.numeroFactura} onChange={(e) => setGastoForm({ ...gastoForm, numeroFactura: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label small mb-1">{gastoForm.uuid ? "Agregar soportes" : "Soportes"} (foto o PDF de la factura, hasta 5)</label>
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf"
                    className="form-control form-control-sm"
                    onChange={(e) => setGastoForm({ ...gastoForm, archivos: Array.from(e.target.files || []).slice(0, 5) })}
                  />
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setGastoForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={ocupado}>{ocupado ? "Guardando..." : "Guardar"}</button>
              </div>
            </form>
          </ModalShell>
        )}

        {legalizarForm && (
          <ModalShell title="Nueva legalización" onClose={() => setLegalizarForm(null)} width="30rem">
            <form className="p-3" onSubmit={crearLegalizacion}>
              <p className="small mb-2">
                Se incluirán <strong>{seleccion.length || sinLegalizar.length}</strong> gastos por{" "}
                <strong>{pesos(seleccion.length ? totalSeleccion : sinLegalizar.reduce((s, g) => s + g.valor, 0))}</strong>
                {seleccion.length ? "" : " (los gastos sin legalizar que se ven en la lista)"}.
              </p>
              {sinLegalizar.some((g) => g.soportes.length === 0 && (!seleccion.length || seleccion.includes(g.uuid))) && (
                <div className="alert alert-warning py-1 small">Hay gastos sin soporte.</div>
              )}
              <label className="form-label small mb-1">Observación (opcional)</label>
              <input className="form-control form-control-sm" maxLength={255} value={legalizarForm.observacion} onChange={(e) => setLegalizarForm({ observacion: e.target.value })} />
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setLegalizarForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={ocupado}>Crear legalización</button>
              </div>
            </form>
          </ModalShell>
        )}
      </div>
    </RequirePermission>
  );
}
