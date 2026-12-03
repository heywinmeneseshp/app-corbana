"use client";

import { useEffect, useState } from "react";
import { FiChevronDown, FiChevronUp, FiDownload, FiInfo, FiSearch } from "react-icons/fi";
import JSZip from "jszip";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";
import { consecutivoDe, descargarBlob, generarProformaPsl } from "@/lib/proformaPsl";

const CAMPOS = [
  ["control", "Control", 15],
  ["compania", "Compañía", 2],
  ["tipoDocumento", "Tipo de documento", 5],
  ["tipoConsecutivo", "Tipo de consecutivo", 5],
  ["bodega", "Bodega", 5],
  ["centroCosto", "Centro de costos", 10],
  ["cliente", "Cliente (NIT)", 15],
  ["establecimiento", "Establecimiento", 6],
  ["moneda", "Moneda", 5],
];

const fmtFecha = (c) => {
  const d = String(c.aspersion?.fechaEjecucion || c.aspersion?.fecha || "").slice(0, 10);
  if (!d) return "—";
  const [a, m, dd] = d.split("-");
  return `${dd}/${m}/${a}`;
};

// Sanidad Vegetal → Proformas: el pedido de consumo de PSL de cada comprobante de aspersión emitido.
export default function ProformasPage() {
  const puedeEditar = hasPermission("sanidad_vegetal.comprobantes_aspersion.editar");
  const [config, setConfig] = useState(null);
  const [borrador, setBorrador] = useState(null);
  const [configAbierta, setConfigAbierta] = useState(false);
  const [fincas, setFincas] = useState([]);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [busqueda, setBusqueda] = useState("");
  const [fincaUuid, setFincaUuid] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [generando, setGenerando] = useState(null); // uuid o "varios"
  const [seleccion, setSeleccion] = useState(new Set());
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    apiFetch("/comprobantes-aspersion/proformas/config")
      .then((c) => {
        setConfig(c);
        setBorrador(c);
      })
      .catch((err) => setError(err.message));
    apiFetch("/fincas?limit=100&soloOperativas=true")
      .then((r) => setFincas(r.items || []))
      .catch(() => {});
  }, []);

  async function cargar(p = page) {
    setCargando(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(p), limit: "20", estado: "EMITIDO" });
      if (busqueda.trim()) qs.set("search", busqueda.trim());
      if (fincaUuid) qs.set("fincaUuid", fincaUuid);
      const r = await apiFetch(`/comprobantes-aspersion?${qs}`);
      setItems(r.items || []);
      setMeta(r.meta || null);
      setSeleccion(new Set());
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }
  useEffect(() => {
    cargar(page); // eslint-disable-line react-hooks/set-state-in-effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, fincaUuid]);

  async function guardarConfig() {
    setGuardando(true);
    setError("");
    try {
      const c = await apiFetch("/comprobantes-aspersion/proformas/config", { method: "PUT", body: JSON.stringify(borrador) });
      setConfig(c);
      setBorrador(c);
      setAviso("Configuración guardada.");
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function generar(c) {
    const detalle = await apiFetch(`/comprobantes-aspersion/${c.uuid}`);
    return generarProformaPsl(detalle, config);
  }

  async function descargarUno(c) {
    setGenerando(c.uuid);
    setError("");
    setAviso("");
    try {
      const { blob, nombre, avisos } = await generar(c);
      descargarBlob(blob, nombre);
      if (avisos.length) setAviso(`${c.numero}: ${avisos.join(" ")}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerando(null);
    }
  }

  async function descargarSeleccion() {
    const lista = items.filter((c) => seleccion.has(c.uuid));
    if (!lista.length) return;
    setGenerando("varios");
    setError("");
    setAviso("");
    try {
      const zip = new JSZip();
      const avisos = [];
      for (const c of lista) {
        const r = await generar(c);
        zip.file(r.nombre, r.blob);
        if (r.avisos.length) avisos.push(`${c.numero}: ${r.avisos.join(" ")}`);
      }
      descargarBlob(await zip.generateAsync({ type: "blob" }), `Proformas_${new Date().toISOString().slice(0, 10)}.zip`);
      if (avisos.length) setAviso(avisos.join(" · "));
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerando(null);
    }
  }

  const sinCentro = config ? fincas.filter((f) => !config.centrosPorFinca?.[f.uuid]).length : 0;
  const todosMarcados = items.length > 0 && items.every((c) => seleccion.has(c.uuid));

  return (
    <RequirePermission code="menu.sanidad_vegetal.comprobantes_aspersion">
      <div className="container-fluid py-3">
        <div className="d-flex align-items-center gap-2 mb-3">
          <h2 className="h4 fw-bold mb-0">Proformas</h2>
          <FiInfo
            className="text-secondary"
            style={{ cursor: "help" }}
            title="Por cada comprobante de aspersión emitido se genera el pedido de consumo para PSL (plantilla «Pedidos Comerciales y de Consumo», hojas Encabezado y Detalle). Consecutivo = número del comprobante; detalle = cada insumo con su código y la cantidad descontada al ejecutar."
          />
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {aviso && <div className="alert alert-warning py-2 small">{aviso}</div>}

        <div className="card border-0 shadow-sm rounded-4 mb-3">
          <button type="button" className="btn btn-sm d-flex align-items-center justify-content-between w-100 px-3 py-2" onClick={() => setConfigAbierta((v) => !v)}>
            <span className="fw-semibold small d-flex align-items-center gap-2">
              Configuración PSL
              {config && (
                <span className="text-secondary fw-normal">
                  Compañía {config.compania} · {config.tipoDocumento} · bodega {config.bodega} · centro {config.centroCosto}
                </span>
              )}
              {sinCentro > 0 && <span className="badge bg-warning text-dark">{sinCentro} finca(s) sin centro destino</span>}
            </span>
            {configAbierta ? <FiChevronUp /> : <FiChevronDown />}
          </button>
          {configAbierta && borrador && (
            <div className="px-3 pb-3">
              <div className="mb-3 pb-3 border-bottom" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "8px 12px" }}>
                {CAMPOS.map(([k, label, max]) => (
                  <div key={k}>
                    <label className="form-label small fw-medium mb-1 text-nowrap">{label}</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      style={{ width: "100%" }}
                      maxLength={max}
                      disabled={!puedeEditar}
                      value={borrador[k] ?? ""}
                      onChange={(e) => setBorrador((b) => ({ ...b, [k]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
              <div className="small fw-semibold mb-1">Centro de costos destino por finca</div>
              <div className="mb-2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: "6px 24px" }}>
                {fincas.map((f) => (
                  <label key={f.uuid} className="d-flex align-items-center gap-2 small mb-0 border-bottom pb-1">
                    <span className="text-truncate flex-grow-1" title={f.nombre}>{f.nombre}</span>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      style={{ width: "5.5rem", flexShrink: 0 }}
                      maxLength={10}
                      disabled={!puedeEditar}
                      placeholder="—"
                      value={borrador.centrosPorFinca?.[f.uuid] ?? ""}
                      onChange={(e) => setBorrador((b) => ({ ...b, centrosPorFinca: { ...b.centrosPorFinca, [f.uuid]: e.target.value } }))}
                    />
                  </label>
                ))}
              </div>
              {puedeEditar && (
                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setBorrador(config)} disabled={guardando}>
                    Cancelar
                  </button>
                  <button type="button" className="btn btn-sm btn-success" onClick={guardarConfig} disabled={guardando}>
                    {guardando ? "Guardando…" : "Guardar"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="card border-0 shadow-sm rounded-4 p-3">
          <div className="d-flex flex-wrap align-items-end gap-2 mb-2">
            <form
              className="d-flex gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                cargar(1);
              }}
            >
              <input type="text" className="form-control form-control-sm" style={{ width: 220 }} placeholder="Buscar comprobante o aspersión" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              <button type="submit" className="btn btn-sm btn-outline-secondary">
                <FiSearch />
              </button>
            </form>
            <select className="form-select form-select-sm" style={{ width: "auto" }} value={fincaUuid} onChange={(e) => { setPage(1); setFincaUuid(e.target.value); }}>
              <option value="">Todas las fincas</option>
              {fincas.map((f) => (
                <option key={f.uuid} value={f.uuid}>
                  {f.nombre}
                </option>
              ))}
            </select>
            <button type="button" className="btn btn-sm btn-success d-inline-flex align-items-center gap-1 ms-auto" disabled={!seleccion.size || !config || generando !== null} onClick={descargarSeleccion}>
              <FiDownload /> {generando === "varios" ? "Generando…" : `Descargar seleccionadas (${seleccion.size})`}
            </button>
          </div>
          <div className="table-responsive">
            <table className="table table-sm table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th style={{ width: 28 }}>
                    <input type="checkbox" className="form-check-input m-0" checked={todosMarcados} onChange={() => setSeleccion(todosMarcados ? new Set() : new Set(items.map((c) => c.uuid)))} />
                  </th>
                  <th>Comprobante</th>
                  <th>Consecutivo PSL</th>
                  <th>Fecha</th>
                  <th>Finca</th>
                  <th>Centro destino</th>
                  <th>Aspersión</th>
                  <th>Mezcla</th>
                  <th className="text-end">Ha aplicadas</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {cargando && (
                  <tr>
                    <td colSpan={10} className="text-center text-secondary py-3">
                      Cargando…
                    </td>
                  </tr>
                )}
                {!cargando && items.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center text-secondary py-3">
                      No hay comprobantes emitidos.
                    </td>
                  </tr>
                )}
                {!cargando &&
                  items.map((c) => {
                    const centro = config?.centrosPorFinca?.[c.aspersion?.finca?.uuid];
                    return (
                      <tr key={c.uuid}>
                        <td>
                          <input
                            type="checkbox"
                            className="form-check-input m-0"
                            checked={seleccion.has(c.uuid)}
                            onChange={() =>
                              setSeleccion((s) => {
                                const n = new Set(s);
                                if (n.has(c.uuid)) n.delete(c.uuid);
                                else n.add(c.uuid);
                                return n;
                              })
                            }
                          />
                        </td>
                        <td className="fw-semibold">{c.numero}</td>
                        <td>{consecutivoDe(c.numero)}</td>
                        <td>{fmtFecha(c)}</td>
                        <td>{c.aspersion?.finca?.nombre || "—"}</td>
                        <td>{centro || <span className="text-warning">sin configurar</span>}</td>
                        <td>{c.aspersion?.numero || "—"}</td>
                        <td>{c.aspersion?.mezcla?.nombre || "—"}</td>
                        <td className="text-end">{c.hectareasAplicadas != null ? Number(c.hectareasAplicadas).toLocaleString("es-CO", { maximumFractionDigits: 2 }) : "—"}</td>
                        <td className="text-end">
                          <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none d-inline-flex align-items-center gap-1" disabled={!config || generando !== null} onClick={() => descargarUno(c)}>
                            <FiDownload /> {generando === c.uuid ? "Generando…" : "Proforma"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          {meta && meta.totalPages > 1 && (
            <div className="d-flex justify-content-end align-items-center gap-2 mt-2 small">
              <button type="button" className="btn btn-sm btn-outline-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </button>
              <span>
                Página {page} de {meta.totalPages}
              </span>
              <button type="button" className="btn btn-sm btn-outline-secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>
                Siguiente
              </button>
            </div>
          )}
        </div>
      </div>
    </RequirePermission>
  );
}
