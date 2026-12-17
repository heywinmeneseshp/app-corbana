"use client";

import { useEffect, useMemo, useState } from "react";
import { FiPlus, FiTrash2, FiSave, FiRotateCcw, FiPackage, FiCheckCircle, FiAlertTriangle } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import { COLOR_HEX } from "@/lib/semanaColor";
import RequirePermission from "@/components/RequirePermission";
import { useBorradorLocal } from "@/lib/useBorradorLocal";

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// El backend reporta el error de una línea puntual como "Línea N: mensaje"
// (ver crearMovimientosEnLote) — se parsea para marcar esa fila en la tabla
// en vez de dejar el mensaje solo en el cartel de arriba.
function parseLineaError(mensaje) {
  const m = /^Línea (\d+):\s*([\s\S]*)$/.exec(mensaje || "");
  return m ? { numero: Number(m[1]), mensaje: m[2] } : null;
}

function emptyRow() {
  return { key: Math.random().toString(36).slice(2), loteUuid: "", cantidad: "" };
}

export default function RegistrarEmbolsePage() {
  const [fincas, setFincas] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [semanas, setSemanas] = useState([]);
  // Embolse prematuro: se hace en la semana elegida (semana cero) pero lleva la cinta y semana de embolse de la siguiente.
  const [prematuro, setPrematuro] = useState(false);

  const [fincaUuid, setFincaUuid] = useState("");
  const [semanaEmbolseUuid, setSemanaEmbolseUuid] = useState("");
  const [fechaRegistro, setFechaRegistro] = useState(todayIso());

  const [rows, setRows] = useState([emptyRow()]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Lote que intentó embolsar sin área en producción: se pide el área ahí mismo y se reintenta.
  const [areaFaltante, setAreaFaltante] = useState(null); // { loteUuid, loteNombre }
  const [areaValor, setAreaValor] = useState("");
  const [guardandoArea, setGuardandoArea] = useState(false);
  const [success, setSuccess] = useState("");
  // Lo digitado queda guardado en el navegador (no se pierde si se apaga el equipo); se borra al registrar.
  const borrador = useBorradorLocal(
    "racimos.embolses",
    { fincaUuid, semanaEmbolseUuid, fechaRegistro, rows },
    (g) => {
      if (g.fincaUuid) setFincaUuid(g.fincaUuid);
      if (g.semanaEmbolseUuid) setSemanaEmbolseUuid(g.semanaEmbolseUuid);
      if (g.fechaRegistro) setFechaRegistro(g.fechaRegistro);
      if (Array.isArray(g.rows) && g.rows.length) setRows(g.rows);
    },
    { listo: !loading, hayDatos: (v) => v.rows.some((f) => f.loteUuid || f.cantidad) },
  );

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const year = new Date().getFullYear();
        const [fincasRes, semanasRes] = await Promise.all([
          apiFetch("/fincas?limit=100&soloOperativas=true"),
          apiFetch(`/semanas?limit=55&anio=${year}`),
        ]);
        setFincas(fincasRes.items);
        setSemanas(semanasRes.items);

        const hoy = todayIso();
        const semanaHoy = semanasRes.items.find((s) => hoy >= s.fechaInicio && hoy <= s.fechaFin);
        if (semanaHoy) setSemanaEmbolseUuid(semanaHoy.uuid);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    if (!fincaUuid) {
      setLotes([]);
      return;
    }
    // Solo lotes habilitados (activos).
    apiFetch(`/lotes?fincaUuid=${fincaUuid}&limit=100`)
      .then((res) => setLotes((res.items || []).filter((l) => l.estado !== false)))
      .catch((err) => setError(err.message));
  }, [fincaUuid]);

  function updateRow(key, patch) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(key) {
    setRows((prev) => {
      const next = prev.filter((r) => r.key !== key);
      return next.length > 0 ? next : [emptyRow()];
    });
  }

  function handleLimpiar() {
    setRows([emptyRow()]);
    setError("");
    setSuccess("");
  }

  const totalRacimos = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.cantidad) || 0), 0),
    [rows],
  );

  const filaConError = useMemo(() => parseLineaError(error), [error]);

  const camposFaltantes = useMemo(() => {
    const faltan = [];
    if (!fincaUuid) faltan.push("Finca");
    if (!semanaEmbolseUuid) faltan.push("Semana de embolse");
    if (!fechaRegistro) faltan.push("Fecha de registro");
    rows.forEach((r, idx) => {
      const n = idx + 1;
      if (!r.loteUuid) faltan.push(`Línea ${n}: lote`);
      if (!(Number(r.cantidad) > 0)) faltan.push(`Línea ${n}: cantidad`);
    });
    return faltan;
  }, [fincaUuid, semanaEmbolseUuid, fechaRegistro, rows]);

  const puedeRegistrar = camposFaltantes.length === 0;

  async function handleSubmit() {
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const resultado = await apiFetch("/racimo-movimientos/lote", {
        method: "POST",
        body: JSON.stringify({
          fincaUuid,
          semanaRegistroUuid: semanaEmbolseUuid,
          fecha: fechaRegistro,
          movimientos: rows.map((r) => ({
            tipo: "EMBOLSE",
            loteUuid: r.loteUuid,
            semanaEmbolseUuid,
            prematuro,
            cantidad: Number(r.cantidad),
          })),
        }),
      });

      if (resultado.requiereLiquidarSemana) {
        const s = resultado.requiereLiquidarSemana;
        if (confirm(`Para continuar debes liquidar la semana ${s.codigo}. ¿Deseas liquidarla ahora?`)) {
          await apiFetch("/estimaciones/liquidar-semana", {
            method: "POST",
            body: JSON.stringify({ fincaUuid, semanaUuid: s.uuid }),
          });
          await handleSubmit();
        }
        return;
      }

      setSuccess(`${rows.length} embolse(s) registrado(s) correctamente (${totalRacimos} racimos).`);
      setRows([emptyRow()]);
      borrador.descartar();
    } catch (err) {
      // Finca con caja nacional obligatoria: falta registrar la caja nacional de la semana anterior.
      if ((err.errores || []).some((e) => e.codigo === "CAJA_NACIONAL_PENDIENTE")) {
        if (confirm(`${err.message}\n\n¿Deseas ir a registrarla ahora?`)) window.location.href = "/caja-nacional";
        setError(err.message);
        return;
      }
      const falta = (err.errores || []).find((e) => e.codigo === "AREA_PRODUCCION_CERO");
      if (falta) {
        setAreaFaltante({ loteUuid: falta.loteUuid, loteNombre: falta.loteNombre });
        setAreaValor("");
      }
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Guarda el área en producción del lote (en la semana del embolse) y reintenta el registro.
  async function guardarAreaYReintentar() {
    const area = Number(String(areaValor).replace(",", "."));
    if (!(area > 0)) {
      setError("Escribe el área en producción del lote (mayor que 0 ha).");
      return;
    }
    setGuardandoArea(true);
    setError("");
    try {
      await apiFetch("/racimo-movimientos/area-produccion", { method: "POST", body: JSON.stringify({ loteUuid: areaFaltante.loteUuid, semanaUuid: semanaEmbolseUuid, area }) });
      setAreaFaltante(null);
      setGuardandoArea(false);
      await handleSubmit();
    } catch (err) {
      setError(err.message);
      setGuardandoArea(false);
    }
  }

  return (
    <RequirePermission code="menu.racimos.registrar">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4">
          <h1 className="fw-bold h3 mb-1">Registrar Embolse</h1>
          <p className="text-secondary mb-0">Registre los racimos embolsados por lote.</p>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {areaFaltante && (
          <div className="border border-warning rounded-3 p-3 mb-3" style={{ background: "#fffbeb" }}>
            <div className="fw-semibold small mb-1">El lote {areaFaltante.loteNombre} no tiene área en producción</div>
            <p className="small text-secondary mb-2">Un lote solo puede embolsar si tiene área en producción (el área que tiene racimos embolsados). Escríbela para continuar con el registro.</p>
            <div className="d-flex flex-wrap align-items-end gap-2">
              <div>
                <label className="form-label small fw-medium mb-1">Área en producción (ha)</label>
                <input type="number" min="0" step="0.01" className="form-control form-control-sm" style={{ width: "10rem" }} value={areaValor} onChange={(e) => setAreaValor(e.target.value)} />
              </div>
              <button type="button" className="btn btn-brand btn-sm" disabled={guardandoArea || saving} onClick={guardarAreaYReintentar}>
                {guardandoArea ? "Guardando..." : "Guardar área y registrar embolse"}
              </button>
            </div>
          </div>
        )}
        {success && (
          <div className="alert alert-success py-2 small d-flex align-items-center gap-2">
            <FiCheckCircle /> {success}
          </div>
        )}
        {loading && <p className="text-secondary">Cargando...</p>}

        {!loading && (
          <div className="row g-4">
            <div className="col-12">
              <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
                <h6 className="fw-bold mb-3">Información general</h6>
                <div className="row g-3">
                  <div className="col-12">
                    <div className="form-check form-switch mb-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="embolse-prematuro"
                        checked={prematuro}
                        onChange={(e) => setPrematuro(e.target.checked)}
                      />
                      <label className="form-check-label small fw-medium" htmlFor="embolse-prematuro">
                        Embolse prematuro
                      </label>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-medium">
                      Semana de embolse <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select rounded-3"
                      value={semanaEmbolseUuid}
                      onChange={(e) => setSemanaEmbolseUuid(e.target.value)}
                    >
                      <option value="">Seleccione una semana</option>
                      {semanas.map((s) => (
                        <option key={s.uuid} value={s.uuid}>
                          {s.codigo}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-medium">
                      Finca <span className="text-danger">*</span>
                    </label>
                    <select
                      className="form-select rounded-3"
                      value={fincaUuid}
                      onChange={(e) => {
                        setFincaUuid(e.target.value);
                        setRows([emptyRow()]);
                      }}
                    >
                      <option value="">Seleccione una finca</option>
                      {fincas.map((f) => (
                        <option key={f.uuid} value={f.uuid}>
                          {f.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="form-label small fw-medium">Fecha de registro</label>
                    <input
                      type="date"
                      className="form-control rounded-3"
                      value={fechaRegistro}
                      onChange={(e) => setFechaRegistro(e.target.value)}
                    />
                  </div>
                  <div className="col-12 mt-1">
                    {prematuro && (() => {
                      const actual = semanas.find((s) => s.uuid === semanaEmbolseUuid);
                      if (!actual) return <div className="small text-secondary ">Selecciona la semana en que se hizo el embolse (semana cero).</div>;
                      const d = new Date(`${String(actual.fechaInicio).slice(0, 10)}T12:00:00Z`);
                      d.setUTCDate(d.getUTCDate() + 7);
                      const sig = semanas.find((s) => String(s.fechaInicio).slice(0, 10) === d.toISOString().slice(0, 10));
                      return (
                        <div className="small text-secondary mt-1 d-flex align-items-center gap-1">
                          Se hizo en la {actual.codigo} (semana cero) y se registrará con la cinta y semana de embolse{" "}
                          {sig ? (
                            <>
                              <strong>{sig.codigo}</strong>
                              {sig.color && (
                                <span className="d-inline-flex align-items-center gap-1">
                                  <span
                                    className="d-inline-block rounded-circle"
                                    style={{ width: 12, height: 12, backgroundColor: COLOR_HEX[sig.color] || "#94a3b8", border: "1px solid #94a3b8" }}
                                  />
                                  {sig.color}
                                </span>
                              )}
                            </>
                          ) : (
                            <strong>de la semana siguiente</strong>
                          )}
                          .
                        </div>
                      );
                    })()}
                    {!prematuro && (() => {
                      const actual = semanas.find((s) => s.uuid === semanaEmbolseUuid);
                      if (!actual) return null;
                      return (
                        <div className="small text-secondary mt-1 d-flex align-items-center gap-1">
                          Se registrará con la cinta y semana de embolse <strong>{actual.codigo}</strong>
                          {actual.color && (
                            <span className="d-inline-flex align-items-center gap-1">
                              <span
                                className="d-inline-block rounded-circle"
                                style={{ width: 12, height: 12, backgroundColor: COLOR_HEX[actual.color] || "#94a3b8", border: "1px solid #94a3b8" }}
                              />
                              {actual.color}
                            </span>
                          )}
                          .
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              <div className="card border-0 shadow-sm rounded-4 p-4">
                <h6 className="fw-bold text-success mb-1">Lotes y cantidades</h6>
                <p className="text-secondary small mb-3">
                  Ingrese los lotes embolsados y la cantidad de racimos por lote.
                </p>

                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr className="small text-secondary">
                        <th>#</th>
                        <th style={{ minWidth: "9rem" }}>Lote</th>
                        <th style={{ minWidth: "8rem" }}>Cantidad de racimos</th>
                        <th className="text-end" style={{ width: 48 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, idx) => (
                        <tr key={row.key} className={filaConError?.numero === idx + 1 ? "table-danger" : undefined}>
                          <td className="small text-secondary">
                            <span className="d-inline-flex align-items-center gap-1">
                              {idx + 1}
                              {filaConError?.numero === idx + 1 && (
                                <FiAlertTriangle className="text-danger" title={filaConError.mensaje} />
                              )}
                            </span>
                          </td>
                          <td>
                            <select
                              className="form-select form-select-sm rounded-3"
                              value={row.loteUuid}
                              onChange={(e) => updateRow(row.key, { loteUuid: e.target.value })}
                              disabled={!fincaUuid}
                            >
                              <option value="">Seleccione</option>
                              {lotes.map((l) => (
                                <option key={l.uuid} value={l.uuid}>
                                  {l.codigo}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              type="number"
                              min={1}
                              className="form-control form-control-sm rounded-3"
                              value={row.cantidad}
                              onChange={(e) => updateRow(row.key, { cantidad: e.target.value })}
                            />
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              className="btn btn-link btn-sm text-danger p-0"
                              onClick={() => removeRow(row.key)}
                              disabled={rows.length === 1}
                              title="Eliminar línea"
                            >
                              <FiTrash2 />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  type="button"
                  className="btn btn-link btn-sm text-decoration-none d-inline-flex align-items-center gap-1 px-0 mt-2"
                  onClick={addRow}
                  style={{ width: "fit-content" }}
                >
                  <FiPlus /> Agregar otro lote
                </button>
              </div>

              {!puedeRegistrar && (
                <div className="alert alert-warning py-2 small mt-3 mb-0">
                  Falta completar: {camposFaltantes.join(", ")}.
                </div>
              )}
              {/* Barra de acciones: total a la izquierda; Limpiar y Registrar juntos a la derecha. */}
              <div
                className="card border-0 shadow-sm rounded-4 px-3 py-2 mt-3 d-flex flex-row flex-wrap align-items-center gap-2 position-sticky bg-white"
                style={{ bottom: 8, zIndex: 5 }}
              >
                <span className="small fw-medium text-success d-flex align-items-center gap-2">
                  <FiPackage /> Total de racimos
                </span>
                <span className="fs-5 fw-bold">{totalRacimos}</span>
                {prematuro && <span className="badge rounded-pill" style={{ backgroundColor: "#fef3c7", color: "#92400e" }}>Prematuro</span>}
                <div className="ms-auto d-flex gap-2">
                  <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 d-flex align-items-center gap-2" onClick={handleLimpiar}>
                    <FiRotateCcw /> Limpiar
                  </button>
                  <button
                    type="button"
                    className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-2"
                    onClick={handleSubmit}
                    disabled={!puedeRegistrar || saving}
                  >
                    <FiSave /> {saving ? "Registrando..." : "Registrar embolses"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </RequirePermission>
  );
}
