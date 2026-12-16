"use client";

import { useEffect, useState } from "react";
import { FiDollarSign, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";

const VACIA = { uuid: null, nombre: "", responsableUuid: "", fincaUuid: "", montoFondo: "", estado: true };
const pesos = (n) => `$ ${Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;
const nombreUsuario = (u) => [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario || u.email;

// Maestro de cajas menores: cada caja tiene un fondo fijo y un usuario responsable. El responsable ve el módulo
// Caja menor (solo sus cajas) desde su próximo inicio de sesión.
export default function CajasMenoresPage() {
  const [cajas, setCajas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [fincas, setFincas] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    try {
      setCajas(await apiFetch("/cajas-menores/maestro"));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    cargar();
    Promise.all([apiFetch("/users?limit=100"), apiFetch("/fincas?limit=100")])
      .then(([u, f]) => {
        setUsuarios((u.items || u || []).filter((x) => x.estado !== false));
        setFincas(f.items || f || []);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const body = JSON.stringify({ nombre: form.nombre, responsableUuid: form.responsableUuid, fincaUuid: form.fincaUuid || null, montoFondo: Number(form.montoFondo), estado: form.estado });
      if (form.uuid) await apiFetch(`/cajas-menores/${form.uuid}`, { method: "PUT", body });
      else await apiFetch("/cajas-menores", { method: "POST", body });
      setForm(null);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(c) {
    if (!confirm(`¿Eliminar la caja menor "${c.nombre}"?`)) return;
    setError("");
    try {
      await apiFetch(`/cajas-menores/${c.uuid}`, { method: "DELETE" });
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <RequirePermission code="caja_menor.administrar">
      <div className="px-2 px-md-3 py-2">
        <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
          <div>
            <h1 className="h4 fw-bold mb-0 d-flex align-items-center gap-2">
              <FiDollarSign /> Cajas menores
            </h1>
            <p className="text-secondary small mb-0">Fondo fijo de cada caja y su responsable. El responsable verá el módulo Caja menor (solo sus cajas) al volver a iniciar sesión.</p>
          </div>
          <button type="button" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-1" onClick={() => setForm({ ...VACIA })}>
            <FiPlus /> Nueva caja menor
          </button>
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {form && (
          <form className="card border-0 shadow-sm rounded-3 p-3 mb-3" onSubmit={guardar}>
            <div className="row g-2 align-items-end">
              <div className="col-12 col-md-3">
                <label className="form-label small mb-1">Nombre</label>
                <input className="form-control form-control-sm" required maxLength={120} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
              </div>
              <div className="col-12 col-md-3">
                <label className="form-label small mb-1">Responsable</label>
                <select className="form-select form-select-sm" required value={form.responsableUuid} onChange={(e) => setForm({ ...form, responsableUuid: e.target.value })}>
                  <option value="">Selecciona un usuario</option>
                  {usuarios.map((u) => (
                    <option key={u.uuid} value={u.uuid}>{nombreUsuario(u)}</option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small mb-1">Finca (opcional)</label>
                <select className="form-select form-select-sm" value={form.fincaUuid} onChange={(e) => setForm({ ...form, fincaUuid: e.target.value })}>
                  <option value="">Sin finca</option>
                  {fincas.map((f) => (
                    <option key={f.uuid} value={f.uuid}>{f.nombre}</option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small mb-1">Monto del fondo ($)</label>
                <input type="number" step="0.01" min="1" className="form-control form-control-sm" required value={form.montoFondo} onChange={(e) => setForm({ ...form, montoFondo: e.target.value })} />
              </div>
              <div className="col-6 col-md-1">
                <div className="form-check form-switch mb-1">
                  <input className="form-check-input" type="checkbox" id="cm-activa" checked={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.checked })} />
                  <label className="form-check-label small" htmlFor="cm-activa">Activa</label>
                </div>
              </div>
              <div className="col-6 col-md-1 d-flex gap-2 justify-content-end">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={() => setForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-brand btn-sm rounded-3" disabled={guardando}>{guardando ? "..." : "Guardar"}</button>
              </div>
            </div>
          </form>
        )}

        <div className="card border-0 shadow-sm rounded-3">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 tabla-compacta">
              <thead className="table-light small text-secondary">
                <tr>
                  <th className="fw-medium">Caja</th>
                  <th className="fw-medium">Responsable</th>
                  <th className="fw-medium">Finca</th>
                  <th className="fw-medium text-end">Fondo</th>
                  <th className="fw-medium text-end">Por legalizar</th>
                  <th className="fw-medium text-end">Por reembolsar</th>
                  <th className="fw-medium text-end">Saldo</th>
                  <th className="fw-medium text-center">Estado</th>
                  <th className="fw-medium text-end" style={{ width: 70 }} />
                </tr>
              </thead>
              <tbody>
                {cajas.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary small py-3">No hay cajas menores creadas.</td>
                  </tr>
                )}
                {cajas.map((c) => (
                  <tr key={c.uuid}>
                    <td className="fw-medium">{c.nombre}</td>
                    <td>{c.responsable?.nombre || "—"}</td>
                    <td>{c.finca?.nombre || "—"}</td>
                    <td className="text-end">{pesos(c.montoFondo)}</td>
                    <td className="text-end">{pesos(c.sinLegalizar)}</td>
                    <td className="text-end">{pesos(c.porReembolsar)}</td>
                    <td className={`text-end fw-medium ${c.saldo < c.montoFondo * 0.2 ? "text-danger" : ""}`}>{pesos(c.saldo)}</td>
                    <td className="text-center">
                      <span className={`small ${c.estado ? "text-success" : "text-secondary"}`}>● {c.estado ? "Activa" : "Inactiva"}</span>
                    </td>
                    <td className="text-end text-nowrap celda-acciones">
                      <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2" title="Editar" onClick={() => setForm({ uuid: c.uuid, nombre: c.nombre, responsableUuid: c.responsable?.uuid || "", fincaUuid: c.finca?.uuid || "", montoFondo: c.montoFondo, estado: c.estado })}>
                        <FiEdit2 />
                      </button>
                      <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Eliminar" onClick={() => eliminar(c)}>
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </RequirePermission>
  );
}
