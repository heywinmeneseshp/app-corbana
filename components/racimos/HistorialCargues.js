"use client";

import { useCallback, useEffect, useState } from "react";
import { FiClock, FiRefreshCw, FiRotateCcw, FiCornerUpLeft, FiAlertTriangle, FiX } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";

// Historial de cargues masivos de movimientos de racimos: cada cargue se puede revertir completo (sus movimientos quedan eliminados)
// y una reversión se puede deshacer (restaurar). Revertir/restaurar requiere «Eliminar movimientos de racimos en bloque».
const fechaHora = (f) => {
  if (!f) return "—";
  const s = String(f);
  const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(s) ? s : `${s.replace(" ", "T")}Z`);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
};
const n = (v) => Number(v || 0).toLocaleString("es-CO");
const TIPOS = { EMBOLSE: "Embolse", REPIQUE: "Repique", RECUSE: "Recuse", PROCESADO: "Procesado" };

export default function HistorialCargues() {
  const puedeRevertir = hasPermission("racimo_movimiento.eliminar_masivo");
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [sel, setSel] = useState(null); // cargue abierto en el modal
  const [previa, setPrevia] = useState(null);
  const [cargandoPrevia, setCargandoPrevia] = useState(false);
  const [forzar, setForzar] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [errorModal, setErrorModal] = useState("");
  const [aviso, setAviso] = useState("");

  const pedir = useCallback(
    (p) =>
      apiFetch(`/racimo-movimientos/cargues?page=${p}&limit=10`)
        .then((r) => {
          setItems(r?.items || []);
          setMeta(r?.meta || null);
          setError("");
        })
        .catch((err) => setError(err.message))
        .finally(() => setCargando(false)),
    [],
  );
  const cargar = (p) => {
    setCargando(true);
    pedir(p);
  };

  useEffect(() => {
    pedir(page);
  }, [pedir, page]);

  async function abrir(c) {
    setSel(c);
    setPrevia(null);
    setForzar(false);
    setErrorModal("");
    setCargandoPrevia(true);
    try {
      setPrevia(await apiFetch(`/racimo-movimientos/cargues/${c.uuid}/vista-previa`));
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setCargandoPrevia(false);
    }
  }

  async function confirmar() {
    const revertir = previa?.accion === "REVERTIR";
    setProcesando(true);
    setErrorModal("");
    try {
      const r = await apiFetch(`/racimo-movimientos/cargues/${sel.uuid}/${revertir ? "revertir" : "restaurar"}`, { method: "POST", body: JSON.stringify({ forzar }) });
      setAviso(`${revertir ? "Cargue revertido" : "Cargue restaurado"}: ${n(r?.movimientos)} movimiento(s) ${revertir ? "eliminados" : "devueltos"}.`);
      setSel(null);
      cargar(page);
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setProcesando(false);
    }
  }

  const revertir = previa?.accion === "REVERTIR";
  const negativas = previa?.cohortesNegativas || [];

  return (
    <div className="card border-0 shadow-sm rounded-4 p-4">
      <div className="d-flex align-items-center justify-content-between mb-2">
        <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2">
          <FiClock /> Historial de cargues de movimientos de racimos
        </h2>
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-1" onClick={() => cargar(page)} disabled={cargando}>
          <FiRefreshCw /> Actualizar
        </button>
      </div>
      <p className="small text-secondary mb-3">
        Si un cargue quedó con datos errados, revísalo y revírtelo completo: sus movimientos quedan eliminados de una sola vez. Una reversión se puede deshacer con «Restaurar». Solo
        aparecen los cargues hechos desde que existe este historial.
      </p>
      {aviso && (
        <div className="alert alert-success py-2 small d-flex justify-content-between align-items-center">
          {aviso}
          <button type="button" className="btn btn-link btn-sm p-0 text-success" onClick={() => setAviso("")}>
            <FiX />
          </button>
        </div>
      )}
      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0" style={{ fontSize: "0.8rem" }}>
          <thead className="table-light">
            <tr>
              <th>Fecha</th>
              <th>Archivo</th>
              <th>Usuario</th>
              <th className="text-end">Filas</th>
              <th className="text-end">Movimientos</th>
              <th>Estado</th>
              {puedeRevertir && <th className="text-end">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={7} className="text-center text-secondary py-3">
                  Cargando...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center text-secondary py-3">
                  Aún no hay cargues registrados.
                </td>
              </tr>
            ) : (
              items.map((c) => (
                <tr key={c.uuid}>
                  <td className="text-nowrap">{fechaHora(c.fecha)}</td>
                  <td className="text-truncate" style={{ maxWidth: 220 }} title={c.archivo || ""}>
                    {c.archivo || "—"}
                  </td>
                  <td>{c.usuario || "—"}</td>
                  <td className="text-end">{n(c.totalFilas)}</td>
                  <td className="text-end">
                    {n(c.movimientos)}
                    {c.estado === "ACTIVO" && c.vigentes !== c.movimientos && (
                      <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
                        {n(c.vigentes)} vigentes
                      </div>
                    )}
                  </td>
                  <td>
                    {c.estado === "ACTIVO" ? (
                      <span className="badge rounded-pill bg-success-subtle text-success">Activo</span>
                    ) : (
                      <>
                        <span className="badge rounded-pill bg-secondary-subtle text-secondary">Revertido</span>
                        <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
                          {fechaHora(c.revertidoAt)}
                          {c.revertidoPor ? ` · ${c.revertidoPor}` : ""}
                        </div>
                      </>
                    )}
                  </td>
                  {puedeRevertir && (
                    <td className="text-end text-nowrap">
                      {c.estado === "ACTIVO" ? (
                        <button type="button" className="btn btn-link btn-sm text-danger p-0 d-inline-flex align-items-center gap-1" onClick={() => abrir(c)} disabled={!c.vigentes}>
                          <FiRotateCcw /> Revertir
                        </button>
                      ) : (
                        <button type="button" className="btn btn-link btn-sm p-0 d-inline-flex align-items-center gap-1" onClick={() => abrir(c)}>
                          <FiCornerUpLeft /> Restaurar
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {meta?.totalPages > 1 && (
        <div className="d-flex justify-content-end align-items-center gap-2 mt-2 small">
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" disabled={page <= 1} onClick={() => { setCargando(true); setPage(page - 1); }}>
            Anterior
          </button>
          <span className="text-secondary">
            Página {page} de {meta.totalPages}
          </span>
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" disabled={page >= meta.totalPages} onClick={() => { setCargando(true); setPage(page + 1); }}>
            Siguiente
          </button>
        </div>
      )}

      {sel && (
        <ModalShell title={sel.estado === "ACTIVO" ? "Revertir cargue" : "Restaurar cargue"} onClose={() => !procesando && setSel(null)} height="auto">
          <p className="small mb-2">
            <strong>{sel.archivo || "Archivo sin nombre"}</strong> · {fechaHora(sel.fecha)}
            {sel.usuario ? ` · ${sel.usuario}` : ""}
          </p>
          {errorModal && <div className="alert alert-danger py-2 small">{errorModal}</div>}
          {cargandoPrevia ? (
            <p className="small text-secondary">Calculando qué cambia...</p>
          ) : (
            previa && (
              <>
                <p className="small mb-2">
                  {revertir ? "Se eliminarán" : "Se devolverán"} <strong>{n(previa.movimientos)}</strong> movimiento(s):
                </p>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {previa.porTipo.map((t) => (
                    <span key={t.tipo} className="badge rounded-pill bg-light text-dark border">
                      {TIPOS[t.tipo] || t.tipo}: {n(t.movimientos)} mov. · {n(t.cantidad)} racimos
                    </span>
                  ))}
                </div>
                {previa.porFinca.length > 0 && (
                  <table className="table table-sm mb-3" style={{ fontSize: "0.8rem" }}>
                    <thead className="table-light">
                      <tr>
                        <th>Finca</th>
                        <th>Semanas de registro</th>
                        <th className="text-end">Movimientos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previa.porFinca.map((f) => (
                        <tr key={f.finca}>
                          <td>{f.finca}</td>
                          <td>{f.desde === f.hasta ? f.desde : `${f.desde} a ${f.hasta}`}</td>
                          <td className="text-end">{n(f.movimientos)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {negativas.length > 0 && (
                  <div className="alert alert-warning py-2 small">
                    <div className="fw-semibold d-flex align-items-center gap-1 mb-1">
                      <FiAlertTriangle /> {negativas.length}
                      {negativas.length === 200 ? "+" : ""} cohorte(s) quedarían con saldo negativo
                    </div>
                    <div style={{ maxHeight: 140, overflowY: "auto" }}>
                      {negativas.slice(0, 50).map((c) => (
                        <div key={`${c.finca}-${c.lote}-${c.semanaEmbolse}`}>
                          {c.finca} · lote {c.lote} · cinta {c.semanaEmbolse}: {n(c.saldo)}
                        </div>
                      ))}
                    </div>
                    <div className="form-check mt-2 mb-0">
                      <input className="form-check-input" type="checkbox" id="forzar-cargue" checked={forzar} onChange={(e) => setForzar(e.target.checked)} />
                      <label className="form-check-label" htmlFor="forzar-cargue">
                        Entiendo y quiero {revertir ? "revertir" : "restaurar"} de todas formas
                      </label>
                    </div>
                  </div>
                )}
                {revertir && <p className="small text-secondary mb-0">Podrás deshacerlo después con «Restaurar».</p>}
              </>
            )
          )}
          <div className="d-flex justify-content-end gap-2 mt-3">
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setSel(null)} disabled={procesando}>
              Cancelar
            </button>
            <button
              type="button"
              className={`btn btn-sm rounded-1 d-flex align-items-center gap-1 ${revertir ? "btn-danger" : "btn-brand"}`}
              disabled={!previa || cargandoPrevia || procesando || !previa.movimientos || (negativas.length > 0 && !forzar)}
              onClick={confirmar}
            >
              {revertir ? <FiRotateCcw /> : <FiCornerUpLeft />}
              {procesando ? "Procesando..." : revertir ? `Revertir ${n(previa?.movimientos)} movimiento(s)` : `Restaurar ${n(previa?.movimientos)} movimiento(s)`}
            </button>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
