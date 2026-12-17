"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiDollarSign, FiEdit2, FiGitMerge, FiPlus, FiTrash2 } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import InfoModulo from "@/components/InfoModulo";

const VACIA = { uuid: null, nombre: "", responsableUuid: "", usuarioUuids: [], montoFondo: "", estado: true, correos: "", consecutivoInicial: "1" };
// Correos escritos separados por coma, punto y coma o espacio.
const separarCorreos = (t) => [...new Set(String(t || "").split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);
const pesos = (n) => `$ ${Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;
const nombreUsuario = (u) => [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario || u.email;

// Maestro de cajas menores: cada caja tiene un fondo fijo y un usuario responsable. El responsable ve el módulo
// Caja menor (solo sus cajas) desde su próximo inicio de sesión.
export default function CajasMenoresPage() {
  const [cajas, setCajas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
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
    apiFetch("/users?limit=100")
      .then((u) => setUsuarios((u.items || u || []).filter((x) => x.estado !== false)))
      .catch((e) => setError(e.message));
  }, []);

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const malos = separarCorreos(form.correos).filter((c) => !correoValido(c));
      if (malos.length) throw new Error(`Correo no válido: ${malos.join(", ")}`);
      const body = JSON.stringify({ nombre: form.nombre, responsableUuid: form.responsableUuid, usuarioUuids: form.usuarioUuids.filter((u) => u !== form.responsableUuid), montoFondo: Number(form.montoFondo), estado: form.estado, correosDestino: separarCorreos(form.correos), consecutivoInicial: Number(form.consecutivoInicial) || 1 });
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
              <FiDollarSign /> Cajas menores <InfoModulo titulo="Cajas menores" />
            </h1>
            <p className="text-secondary small mb-0">Fondo fijo de cada caja y su responsable. El responsable verá el módulo Caja menor (solo sus cajas) al volver a iniciar sesión.</p>
          </div>
          <button type="button" className="btn btn-brand btn-sm d-flex align-items-center gap-1 rounded-1" onClick={() => setForm({ ...VACIA })}>
            <FiPlus /> Nueva caja menor
          </button>
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {form && (
          <form className="card border-0 shadow-sm rounded-3 p-3 mb-3" onSubmit={guardar}>
            <style>{`.cm-sec{font-size:.72rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#166534;border-bottom:1px solid #d1d5db;padding-bottom:.2rem;margin:0 0 .5rem}`}</style>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 fw-semibold mb-0">{form.uuid ? `Editar caja: ${form.nombre}` : "Nueva caja menor"}</h2>
              <div className="form-check form-switch mb-0">
                <input className="form-check-input" type="checkbox" id="cm-activa" checked={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.checked })} />
                <label className="form-check-label small" htmlFor="cm-activa">{form.estado ? "Activa" : "Inactiva"}</label>
              </div>
            </div>
            <div className="row g-3">
              <div className="col-12 col-lg-6">
                <div className="cm-sec">Datos de la caja</div>
                <div className="row g-2">
                  <div className="col-12">
                    <label className="form-label small fw-medium mb-1">Nombre</label>
                    <input className="form-control form-control-sm" required maxLength={120} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-medium mb-1">Responsable</label>
                    <select className="form-select form-select-sm" required value={form.responsableUuid} onChange={(e) => setForm({ ...form, responsableUuid: e.target.value })}>
                      <option value="">Selecciona un usuario</option>
                      {usuarios.map((u) => (
                        <option key={u.uuid} value={u.uuid}>{nombreUsuario(u)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-medium mb-1">Monto del fondo ($)</label>
                    <input type="number" step="0.01" min="1" className="form-control form-control-sm text-end" required value={form.montoFondo} onChange={(e) => setForm({ ...form, montoFondo: e.target.value })} />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-medium mb-1" title="Número de la primera legalización de esta caja (p. ej. para seguir la numeración que se llevaba antes)">
                      Legalizaciones inician en N.°
                    </label>
                    <input type="number" min="1" step="1" className="form-control form-control-sm text-end" required value={form.consecutivoInicial} onChange={(e) => setForm({ ...form, consecutivoInicial: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="col-12 col-lg-6">
                <div className="cm-sec">Otros usuarios que manejan la caja</div>
                <div className="d-flex flex-wrap gap-1 align-items-center">
                  {form.usuarioUuids
                    .filter((u) => u !== form.responsableUuid)
                    .map((u) => {
                      const x = usuarios.find((y) => y.uuid === u);
                      return (
                        <span key={u} className="badge rounded-1 fw-normal d-inline-flex align-items-center gap-1" style={{ background: "#dcfce7", color: "#15803d" }}>
                          {x ? nombreUsuario(x) : "Usuario"}
                          <button type="button" className="btn btn-link btn-sm p-0 lh-1 text-decoration-none" style={{ color: "#15803d" }} title="Quitar" onClick={() => setForm({ ...form, usuarioUuids: form.usuarioUuids.filter((y) => y !== u) })}>
                            ×
                          </button>
                        </span>
                      );
                    })}
                  <select
                    className="form-select form-select-sm"
                    style={{ width: 240 }}
                    value=""
                    onChange={(e) => e.target.value && setForm({ ...form, usuarioUuids: [...form.usuarioUuids, e.target.value] })}
                  >
                    <option value="">+ Agregar usuario</option>
                    {usuarios
                      .filter((u) => u.uuid !== form.responsableUuid && !form.usuarioUuids.includes(u.uuid))
                      .map((u) => (
                        <option key={u.uuid} value={u.uuid}>{nombreUsuario(u)}</option>
                      ))}
                  </select>
                </div>
                <div className="small text-secondary mt-1 mb-3">Opcional. También registran gastos, soportes y legalizaciones; ven el módulo al volver a iniciar sesión.</div>
                <div className="cm-sec">Envío de legalizaciones por correo</div>
                <label className="form-label small fw-medium mb-1">Para</label>
                <input
                  type="text"
                  className={`form-control form-control-sm ${separarCorreos(form.correos).some((c) => !correoValido(c)) ? "is-invalid" : ""}`}
                  placeholder="contabilidad@empresa.com, tesoreria@empresa.com"
                  value={form.correos}
                  onChange={(e) => setForm({ ...form, correos: e.target.value })}
                />
                <div className="small text-secondary mt-1">Separados por coma. En copia van el responsable y los otros usuarios.</div>
              </div>
            </div>
            <div className="d-flex gap-2 justify-content-end mt-3 pt-2 border-top">
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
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
                    <td colSpan={8} className="text-center text-secondary small py-3">No hay cajas menores creadas.</td>
                  </tr>
                )}
                {cajas.map((c) => (
                  <tr key={c.uuid}>
                    <td className="fw-medium">{c.nombre}</td>
                    <td>
                      {c.responsable?.nombre || "—"}
                      {c.usuarios?.length > 0 && (
                        <div className="small text-secondary">También: {c.usuarios.map((u) => u.nombre).join(", ")}</div>
                      )}
                    </td>
                    <td className="text-end">{pesos(c.montoFondo)}</td>
                    <td className="text-end">{pesos(c.sinLegalizar)}</td>
                    <td className="text-end">{pesos(c.porReembolsar)}</td>
                    <td className={`text-end fw-medium ${c.saldo < c.montoFondo * 0.2 ? "text-danger" : ""}`}>{pesos(c.saldo)}</td>
                    <td className="text-center">
                      <span className={`small ${c.estado ? "text-success" : "text-secondary"}`}>● {c.estado ? "Activa" : "Inactiva"}</span>
                    </td>
                    <td className="text-end text-nowrap celda-acciones">
                      <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2 rounded-1" title="Editar" onClick={() => setForm({ uuid: c.uuid, nombre: c.nombre, responsableUuid: c.responsable?.uuid || "", usuarioUuids: (c.usuarios || []).map((u) => u.uuid), montoFondo: c.montoFondo, estado: c.estado, correos: (c.correosDestino || []).join(", "), consecutivoInicial: String(c.consecutivoInicial || 1) })}>
                        <FiEdit2 />
                      </button>
                      <button type="button" className="btn btn-link btn-sm text-danger p-0 rounded-1" title="Eliminar" onClick={() => eliminar(c)}>
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <ConceptosCajaMenor />
      </div>
    </RequirePermission>
  );
}

// Catálogo de conceptos de gasto. Los nuevos se crean solos al guardar un gasto; aquí se corrigen, se unen duplicados
// (los gastos pasan al concepto que queda) y se desactivan para que no salgan como sugerencia.
function ConceptosCajaMenor() {
  const [lista, setLista] = useState([]);
  const [buscar, setBuscar] = useState("");
  const [nuevo, setNuevo] = useState("");
  const [editando, setEditando] = useState(null); // { uuid, nombre }
  const [uniendo, setUniendo] = useState(null); // { origen, destinoUuid }
  const [error, setError] = useState("");

  const cargar = () => apiFetch("/cajas-menores/catalogo/conceptos").then(setLista).catch((e) => setError(e.message));
  useEffect(() => {
    cargar();
  }, []);
  const hacer = async (fn) => {
    setError("");
    try {
      await fn();
      await cargar();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };
  const filtrados = lista.filter((c) => c.nombre.toLowerCase().includes(buscar.trim().toLowerCase()));

  return (
    <div className="card border-0 shadow-sm rounded-3 mt-3">
      <div className="card-header bg-white d-flex flex-wrap align-items-center gap-2">
        <span className="fw-bold small me-auto">Conceptos de gasto</span>
        <input className="form-control form-control-sm" style={{ width: 200 }} placeholder="Buscar concepto" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <form
          className="d-flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await hacer(() => apiFetch("/cajas-menores/catalogo/conceptos", { method: "POST", body: JSON.stringify({ nombre: nuevo }) }))) setNuevo("");
          }}
        >
          <input className="form-control form-control-sm" style={{ width: 220 }} maxLength={255} required placeholder="Nuevo concepto" value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
          <button type="submit" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1 text-nowrap">
            <FiPlus /> Agregar
          </button>
        </form>
      </div>
      <div className="px-3 pt-2 small text-secondary">
        Los conceptos nuevos se crean solos al registrar un gasto. Los proveedores se administran en{" "}
        <Link href="/maestros/proveedores">Maestros → Proveedores</Link> (el NIT no se puede repetir).
      </div>
      {error && <div className="alert alert-danger py-1 small mx-3 mt-2 mb-0">{error}</div>}
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0 tabla-compacta">
          <thead className="table-light small text-secondary">
            <tr>
              <th className="fw-medium">Concepto</th>
              <th className="fw-medium text-center">Gastos</th>
              <th className="fw-medium text-center">Estado</th>
              <th style={{ width: 90 }} />
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-secondary small py-3">
                  No hay conceptos.
                </td>
              </tr>
            )}
            {filtrados.map((c) => (
              <tr key={c.uuid}>
                <td>
                  {editando?.uuid === c.uuid ? (
                    <form
                      className="d-flex gap-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (await hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}`, { method: "PUT", body: JSON.stringify({ nombre: editando.nombre }) }))) setEditando(null);
                      }}
                    >
                      <input className="form-control form-control-sm" autoFocus required maxLength={255} value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
                      <button type="submit" className="btn btn-brand btn-sm rounded-1">Guardar</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setEditando(null)}>Cancelar</button>
                    </form>
                  ) : uniendo?.origen.uuid === c.uuid ? (
                    <form
                      className="d-flex gap-2 align-items-center"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const destino = lista.find((x) => x.uuid === uniendo.destinoUuid);
                        if (!confirm(`¿Unir «${c.nombre}» en «${destino?.nombre}»? Los gastos pasan a «${destino?.nombre}» y «${c.nombre}» se borra.`)) return;
                        if (await hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}/unir`, { method: "POST", body: JSON.stringify({ destinoUuid: uniendo.destinoUuid }) }))) setUniendo(null);
                      }}
                    >
                      <span className="small text-nowrap">Unir «{c.nombre}» en</span>
                      <select className="form-select form-select-sm" required value={uniendo.destinoUuid} onChange={(e) => setUniendo({ ...uniendo, destinoUuid: e.target.value })}>
                        <option value="">Selecciona el concepto que queda</option>
                        {lista
                          .filter((x) => x.uuid !== c.uuid)
                          .map((x) => (
                            <option key={x.uuid} value={x.uuid}>
                              {x.nombre}
                            </option>
                          ))}
                      </select>
                      <button type="submit" className="btn btn-brand btn-sm rounded-1">Unir</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setUniendo(null)}>Cancelar</button>
                    </form>
                  ) : (
                    c.nombre
                  )}
                </td>
                <td className="text-center">{c.usos}</td>
                <td className="text-center">
                  <button
                    type="button"
                    className={`btn btn-link btn-sm p-0 small text-decoration-none ${c.estado ? "text-success" : "text-secondary"}`}
                    title={c.estado ? "Desactivar (deja de salir como sugerencia)" : "Activar"}
                    onClick={() => hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}`, { method: "PUT", body: JSON.stringify({ estado: !c.estado }) }))}
                  >
                    ● {c.estado ? "Activo" : "Inactivo"}
                  </button>
                </td>
                <td className="text-end text-nowrap celda-acciones">
                  <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2" title="Editar" onClick={() => { setUniendo(null); setEditando({ uuid: c.uuid, nombre: c.nombre }); }}>
                    <FiEdit2 />
                  </button>
                  <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2" title="Unir con otro concepto" onClick={() => { setEditando(null); setUniendo({ origen: c, destinoUuid: "" }); }}>
                    <FiGitMerge />
                  </button>
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-danger p-0"
                    title="Eliminar"
                    onClick={() => confirm(`¿Eliminar el concepto «${c.nombre}»?`) && hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}`, { method: "DELETE" }))}
                  >
                    <FiTrash2 />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
