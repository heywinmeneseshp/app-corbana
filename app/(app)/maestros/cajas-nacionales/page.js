"use client";

import { useEffect, useState } from "react";
import { FiBox, FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";

const VACIA = { uuid: null, nombre: "", pesoBruto: "", pesoNeto: "", estado: true };
const kg = (n) => Number(n).toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Maestro de cajas nacionales: nombre, peso bruto y peso neto (kg).
export default function CajasNacionalesPage() {
  const [cajas, setCajas] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const puedeCrear = hasPermission("caja_nacional.crear");
  const puedeEditar = hasPermission("caja_nacional.editar");
  const puedeEliminar = hasPermission("caja_nacional.eliminar");

  async function cargar() {
    try {
      setCajas(await apiFetch("/cajas-nacionales?todas=true"));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    cargar();
  }, []);

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const body = JSON.stringify({ nombre: form.nombre, pesoBruto: Number(form.pesoBruto), pesoNeto: Number(form.pesoNeto), estado: form.estado });
      if (form.uuid) await apiFetch(`/cajas-nacionales/${form.uuid}`, { method: "PUT", body });
      else await apiFetch("/cajas-nacionales", { method: "POST", body });
      setForm(null);
      await cargar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(c) {
    if (!confirm(`¿Eliminar la caja "${c.nombre}"?`)) return;
    setError("");
    try {
      await apiFetch(`/cajas-nacionales/${c.uuid}`, { method: "DELETE" });
      await cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <RequirePermission code="menu.maestros.cajas_nacionales">
      <div className="px-2 px-md-3 py-2">
        <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
          <div>
            <h1 className="h4 fw-bold mb-0 d-flex align-items-center gap-2">
              <FiBox /> Cajas nacionales
            </h1>
            <p className="text-secondary small mb-0">Tipos de caja para el mercado nacional, con su peso bruto y neto en kg.</p>
          </div>
          {puedeCrear && (
            <button type="button" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-1" onClick={() => setForm({ ...VACIA })}>
              <FiPlus /> Nueva caja
            </button>
          )}
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {form && (
          <form className="card border-0 shadow-sm rounded-3 p-3 mb-3" onSubmit={guardar}>
            <div className="row g-2 align-items-end">
              <div className="col-12 col-md-4">
                <label className="form-label small mb-1">Nombre</label>
                <input className="form-control form-control-sm" required maxLength={120} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small mb-1">Peso bruto (kg)</label>
                <input type="number" step="0.01" min="0.01" className="form-control form-control-sm" required value={form.pesoBruto} onChange={(e) => setForm({ ...form, pesoBruto: e.target.value })} />
              </div>
              <div className="col-6 col-md-2">
                <label className="form-label small mb-1">Peso neto (kg)</label>
                <input type="number" step="0.01" min="0.01" className="form-control form-control-sm" required value={form.pesoNeto} onChange={(e) => setForm({ ...form, pesoNeto: e.target.value })} />
              </div>
              <div className="col-6 col-md-2">
                <div className="form-check form-switch mb-1">
                  <input className="form-check-input" type="checkbox" id="caja-activa" checked={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.checked })} />
                  <label className="form-check-label small" htmlFor="caja-activa">Activa</label>
                </div>
              </div>
              <div className="col-6 col-md-2 d-flex gap-2 justify-content-end">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={() => setForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-brand btn-sm rounded-3" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
              </div>
            </div>
          </form>
        )}

        <div className="card border-0 shadow-sm rounded-3">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0 tabla-compacta">
              <thead className="table-light small text-secondary">
                <tr>
                  <th className="fw-medium">Nombre</th>
                  <th className="fw-medium text-end">Peso bruto (kg)</th>
                  <th className="fw-medium text-end">Peso neto (kg)</th>
                  <th className="fw-medium text-center">Estado</th>
                  <th className="fw-medium text-end" style={{ width: 70 }} />
                </tr>
              </thead>
              <tbody>
                {cajas.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-secondary small py-3">No hay cajas nacionales creadas.</td>
                  </tr>
                )}
                {cajas.map((c) => (
                  <tr key={c.uuid}>
                    <td className="fw-medium">{c.nombre}</td>
                    <td className="text-end">{kg(c.pesoBruto)}</td>
                    <td className="text-end">{kg(c.pesoNeto)}</td>
                    <td className="text-center">
                      <span className={`small ${c.estado ? "text-success" : "text-secondary"}`}>● {c.estado ? "Activa" : "Inactiva"}</span>
                    </td>
                    <td className="text-end text-nowrap celda-acciones">
                      {puedeEditar && (
                        <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2" title="Editar" onClick={() => setForm({ ...c })}>
                          <FiEdit2 />
                        </button>
                      )}
                      {puedeEliminar && (
                        <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Eliminar" onClick={() => eliminar(c)}>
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
      </div>
    </RequirePermission>
  );
}
