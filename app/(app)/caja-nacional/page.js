"use client";

import { useEffect, useState } from "react";
import { FiBox, FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";

const hoy = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });
const nuevaLinea = () => ({ key: Math.random().toString(36).slice(2), cajaUuid: "", cantidad: "" });
const kg = (n) => Number(n || 0).toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n) => Number(n || 0).toLocaleString("es");

// Registro de cajas nacionales: finca + fecha y una o varias líneas (caja + cantidad). Debajo, los registros con filtros.
export default function CajaNacionalPage() {
  const [fincas, setFincas] = useState([]);
  const [cajas, setCajas] = useState([]);
  const [fincaUuid, setFincaUuid] = useState("");
  const [fecha, setFecha] = useState(hoy());
  const [semanas, setSemanas] = useState([]);
  const [semanaUuid, setSemanaUuid] = useState("");
  const [lineas, setLineas] = useState([nuevaLinea()]);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [filtros, setFiltros] = useState({ fincaUuid: "", fechaDesde: "", fechaHasta: "" });
  const [lista, setLista] = useState({ items: [], meta: null, totales: null });
  const [page, setPage] = useState(1);
  const puedeCrear = hasPermission("registro_caja_nacional.crear");
  // Pestañas: «Registrar» (formulario) y «Registros» (consulta).
  const [pestana, setPestana] = useState(puedeCrear ? "registrar" : "registros");
  const puedeEliminar = hasPermission("registro_caja_nacional.eliminar");

  useEffect(() => {
    apiFetch("/fincas?limit=100").then((r) => setFincas((r.items || []).filter((f) => !f.esExterna))).catch((e) => setError(e.message));
    apiFetch("/cajas-nacionales").then(setCajas).catch((e) => setError(e.message));
    const anio = Number(hoy().slice(0, 4));
    Promise.all([anio - 1, anio].map((a) => apiFetch(`/semanas?limit=60&anio=${a}`).then((r) => r.items || [])))
      .then((ls) => setSemanas(ls.flat().sort((a, b) => String(b.fechaInicio).localeCompare(String(a.fechaInicio)))))
      .catch((e) => setError(e.message));
  }, []);

  // Al cambiar la fecha se propone la semana que la contiene (se puede cambiar a mano).
  useEffect(() => {
    const s = semanas.find((x) => String(x.fechaInicio).slice(0, 10) <= fecha && String(x.fechaFin).slice(0, 10) >= fecha);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (s) setSemanaUuid(s.uuid);
  }, [fecha, semanas]);

  async function cargar(p = page, f = filtros) {
    try {
      const qs = new URLSearchParams({ page: String(p), limit: "20" });
      for (const [k, v] of Object.entries(f)) if (v) qs.set(k, v);
      setLista(await apiFetch(`/cajas-nacionales/registros?${qs}`));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    cargar(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const cajaDe = (uuid) => cajas.find((c) => c.uuid === uuid);
  const lineasValidas = lineas.filter((l) => l.cajaUuid && Number(l.cantidad) > 0);
  const total = lineasValidas.reduce(
    (a, l) => ({ cajas: a.cajas + Number(l.cantidad), neto: a.neto + Number(l.cantidad) * (cajaDe(l.cajaUuid)?.pesoNeto || 0) }),
    { cajas: 0, neto: 0 },
  );
  const faltan = [!semanaUuid && "semana", !fincaUuid && "finca", !fecha && "fecha", lineasValidas.length === 0 && "al menos una caja con cantidad"].filter(Boolean);

  async function registrar() {
    setGuardando(true);
    setError("");
    setMensaje("");
    try {
      const r = await apiFetch("/cajas-nacionales/registros", {
        method: "POST",
        body: JSON.stringify({ fincaUuid, fecha, semanaUuid: semanaUuid || undefined, lineas: lineasValidas.map((l) => ({ cajaUuid: l.cajaUuid, cantidad: Number(l.cantidad) })) }),
      });
      setMensaje(`Se registraron ${r.creados} línea(s)${r.semana ? ` en la ${r.semana}` : ""}.`);
      setLineas([nuevaLinea()]);
      if (page === 1) cargar(1);
      else setPage(1);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(r) {
    if (!confirm(`¿Eliminar el registro de ${r.cantidad} caja(s) ${r.caja?.nombre} de ${r.finca?.nombre} (${r.fecha})?`)) return;
    try {
      await apiFetch(`/cajas-nacionales/registros/${r.uuid}`, { method: "DELETE" });
      cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <RequirePermission code="menu.caja_nacional">
      <div className="px-2 px-md-3 py-2">
        <h1 className="h4 fw-bold mb-0 d-flex align-items-center gap-2">
          <FiBox /> Caja nacional
        </h1>
        <p className="text-secondary small mb-3">Registro de cajas para el mercado nacional por finca y fecha.</p>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {mensaje && <div className="alert alert-success py-2 small">{mensaje}</div>}

        <ul className="nav nav-pills gap-1 mb-3">
          {puedeCrear && (
            <li className="nav-item">
              <button type="button" className={`nav-link btn-sm py-1 px-3 ${pestana === "registrar" ? "active" : ""}`} onClick={() => setPestana("registrar")}>
                Registrar
              </button>
            </li>
          )}
          <li className="nav-item">
            <button type="button" className={`nav-link btn-sm py-1 px-3 ${pestana === "registros" ? "active" : ""}`} onClick={() => setPestana("registros")}>
              Registros
            </button>
          </li>
        </ul>

        {puedeCrear && pestana === "registrar" && (
          <>
            {/* Mismo estilo que Registro de racimos: «Información general» y luego las cajas, con barra de acciones abajo. */}
            <div className="card border-0 shadow-sm rounded-4 p-4 mb-3">
              <h6 className="fw-bold mb-3">Información general</h6>
              <div className="row g-3">
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-medium mb-1">Semana <span className="text-danger">*</span></label>
                  <select className="form-select form-select-sm rounded-3" value={semanaUuid} onChange={(e) => setSemanaUuid(e.target.value)}>
                    <option value="">Selecciona una semana</option>
                    {semanas.map((x) => (
                      <option key={x.uuid} value={x.uuid}>{x.codigo}</option>
                    ))}
                  </select>
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-medium mb-1">Finca <span className="text-danger">*</span></label>
                  <select className="form-select form-select-sm rounded-3" value={fincaUuid} onChange={(e) => setFincaUuid(e.target.value)}>
                    <option value="">Selecciona una finca</option>
                    {fincas.map((f) => (
                      <option key={f.uuid} value={f.uuid}>{f.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-medium mb-1">Fecha <span className="text-danger">*</span></label>
                  <input type="date" className="form-control form-control-sm rounded-3" value={fecha} onChange={(e) => setFecha(e.target.value)} />
                </div>
              </div>
            </div>

            <div className="card border-0 shadow-sm rounded-4 p-4">
              <h6 className="fw-bold text-success mb-1">Cajas y cantidades</h6>
              <p className="text-secondary small mb-3">Ingresa las cajas nacionales y la cantidad de cada una.</p>
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr className="small text-secondary">
                      <th>#</th>
                      <th style={{ minWidth: "12rem" }}>Caja</th>
                      <th style={{ minWidth: "8rem" }}>Cantidad</th>
                      <th className="text-end" style={{ minWidth: "7rem" }}>Kg netos</th>
                      <th className="text-end" style={{ width: 48 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((l, idx) => {
                      const c = cajaDe(l.cajaUuid);
                      return (
                        <tr key={l.key}>
                          <td className="small text-secondary">{idx + 1}</td>
                          <td>
                            <select className="form-select form-select-sm rounded-3" value={l.cajaUuid} onChange={(e) => setLineas((ls) => ls.map((x) => (x.key === l.key ? { ...x, cajaUuid: e.target.value } : x)))}>
                              <option value="">Selecciona</option>
                              {cajas.map((cj) => (
                                <option key={cj.uuid} value={cj.uuid}>{cj.nombre} ({kg(cj.pesoNeto)} kg neto)</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input type="number" min={1} className="form-control form-control-sm rounded-3" value={l.cantidad} onChange={(e) => setLineas((ls) => ls.map((x) => (x.key === l.key ? { ...x, cantidad: e.target.value } : x)))} />
                          </td>
                          <td className="text-end small">{c && Number(l.cantidad) > 0 ? kg(Number(l.cantidad) * c.pesoNeto) : "—"}</td>
                          <td className="text-end">
                            <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Quitar línea" disabled={lineas.length === 1} onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))}>
                              <FiTrash2 />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <button type="button" className="btn btn-link btn-sm text-decoration-none d-inline-flex align-items-center gap-1 px-0 mt-2" style={{ width: "fit-content" }} onClick={() => setLineas((ls) => [...ls, nuevaLinea()])}>
                <FiPlus /> Agregar otra caja
              </button>
            </div>

            {faltan.length > 0 && <div className="alert alert-warning py-2 small mt-3 mb-0">Falta completar: {faltan.join(", ")}.</div>}
            <div className="card border-0 shadow-sm rounded-4 px-3 py-2 mt-3 mb-4 d-flex flex-row flex-wrap align-items-center gap-2 position-sticky bg-white" style={{ bottom: 8, zIndex: 5 }}>
              <span className="small fw-medium text-success">Total</span>
              <span className="fs-5 fw-bold">{num(total.cajas)}</span>
              <span className="small text-secondary">cajas · {kg(total.neto)} kg netos</span>
              <div className="ms-auto d-flex gap-2">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={() => setLineas([nuevaLinea()])}>Limpiar</button>
                <button type="button" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-1" disabled={faltan.length > 0 || guardando} onClick={registrar}>
                  <FiSave /> {guardando ? "Registrando..." : "Registrar"}
                </button>
              </div>
            </div>
          </>
        )}

        {pestana === "registros" && (
        <div className="card border-0 shadow-sm rounded-4">
          <form
            className="p-3 pb-2 row g-2 align-items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (page === 1) cargar(1);
              else setPage(1);
            }}
          >
            <div className="col-12 col-md-3">
              <label className="form-label small mb-1">Finca</label>
              <select className="form-select form-select-sm" value={filtros.fincaUuid} onChange={(e) => setFiltros({ ...filtros, fincaUuid: e.target.value })}>
                <option value="">Todas</option>
                {fincas.map((f) => (
                  <option key={f.uuid} value={f.uuid}>{f.nombre}</option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label small mb-1">Fecha</label>
              <div className="input-group input-group-sm">
                <input type="date" className="form-control" value={filtros.fechaDesde} onChange={(e) => setFiltros({ ...filtros, fechaDesde: e.target.value })} />
                <span className="input-group-text bg-white px-1">a</span>
                <input type="date" className="form-control" value={filtros.fechaHasta} onChange={(e) => setFiltros({ ...filtros, fechaHasta: e.target.value })} />
              </div>
            </div>
            <div className="col-12 col-md-2">
              <button type="submit" className="btn btn-brand btn-sm rounded-3">Filtrar</button>
            </div>
            {lista.totales && (
              <div className="col-12 col-md-3 small text-secondary text-md-end">
                {num(lista.totales.cajas)} cajas · {kg(lista.totales.kgNetos)} kg netos
              </div>
            )}
          </form>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 tabla-compacta">
              <thead className="table-light small text-secondary">
                <tr>
                  <th className="fw-medium">Fecha</th>
                  <th className="fw-medium">Semana</th>
                  <th className="fw-medium">Finca</th>
                  <th className="fw-medium">Caja</th>
                  <th className="fw-medium text-end">Cantidad</th>
                  <th className="fw-medium text-end">Kg brutos</th>
                  <th className="fw-medium text-end">Kg netos</th>
                  <th className="fw-medium">Registrado por</th>
                  <th style={{ width: 36 }} />
                </tr>
              </thead>
              <tbody>
                {lista.items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary small py-3">Sin registros.</td>
                  </tr>
                )}
                {lista.items.map((r) => (
                  <tr key={r.uuid}>
                    <td className="text-nowrap">{r.fecha}</td>
                    <td className="text-nowrap">{r.semana?.codigo || "—"}</td>
                    <td>{r.finca?.nombre}</td>
                    <td>{r.caja?.nombre}</td>
                    <td className="text-end">{num(r.cantidad)}</td>
                    <td className="text-end">{kg(r.kgBrutos)}</td>
                    <td className="text-end">{kg(r.kgNetos)}</td>
                    <td className="small text-secondary">{r.registradoPor || "—"}</td>
                    <td className="text-end celda-acciones">
                      {puedeEliminar && (
                        <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Eliminar" onClick={() => eliminar(r)}>
                          <FiTrash2 />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {lista.meta && lista.meta.totalPages > 1 && (
            <div className="d-flex justify-content-end align-items-center gap-2 p-2 small">
              <button type="button" className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
              <span>Página {page} de {lista.meta.totalPages}</span>
              <button type="button" className="btn btn-outline-secondary btn-sm" disabled={page >= lista.meta.totalPages} onClick={() => setPage(page + 1)}>Siguiente</button>
            </div>
          )}
        </div>
        )}
      </div>
    </RequirePermission>
  );
}
