"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiDollarSign, FiEdit2, FiGitMerge, FiPlus, FiTrash2 } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import InfoModulo from "@/components/InfoModulo";
import ModalShell from "@/components/ModalShell";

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
  const [errorForm, setErrorForm] = useState("");
  const [buscaUsuario, setBuscaUsuario] = useState("");
  const [filtros, setFiltros] = useState({ buscar: "", estado: "ACTIVAS", responsable: "" });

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

  // Al abrir o cerrar la ventana se limpia el error anterior.
  useEffect(() => {
    setErrorForm("");
  }, [form?.uuid, form === null]);

  const texto = filtros.buscar.trim().toLowerCase();
  const cajasFiltradas = cajas.filter(
    (c) =>
      (!filtros.estado || (filtros.estado === "ACTIVAS" ? c.estado : !c.estado)) &&
      (!filtros.responsable || c.responsable?.uuid === filtros.responsable) &&
      (!texto || `${c.nombre} ${c.responsable?.nombre || ""}`.toLowerCase().includes(texto)),
  );

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setErrorForm("");
    try {
      const malos = separarCorreos(form.correos).filter((c) => !correoValido(c));
      if (malos.length) throw new Error(`Correo no válido: ${malos.join(", ")}`);
      const body = JSON.stringify({ nombre: form.nombre, responsableUuid: form.responsableUuid, usuarioUuids: form.usuarioUuids.filter((u) => u !== form.responsableUuid), montoFondo: Number(form.montoFondo), estado: form.estado, correosDestino: separarCorreos(form.correos), consecutivoInicial: Number(form.consecutivoInicial) || 1 });
      if (form.uuid) await apiFetch(`/cajas-menores/${form.uuid}`, { method: "PUT", body });
      else await apiFetch("/cajas-menores", { method: "POST", body });
      setForm(null);
      await cargar();
    } catch (err) {
      setErrorForm(err.message);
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
          <ModalShell title={form.uuid ? `Editar caja: ${form.nombre}` : "Nueva caja menor"} onClose={() => setForm(null)} width="56rem">
          <form className="p-3" onSubmit={guardar}>
            {errorForm && <div className="alert alert-danger py-2 small">{errorForm}</div>}
            <style>{`.cm-sec{font-size:.72rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#166534;border-bottom:1px solid #d1d5db;padding-bottom:.2rem;margin:0 0 .5rem}`}</style>
            <div className="d-flex justify-content-end align-items-center mb-2">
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
                {(() => {
                  const disponibles = usuarios.filter((u) => u.uuid !== form.responsableUuid && !form.usuarioUuids.includes(u.uuid));
                  // Datalist: al escribir se sugieren los usuarios; al elegir uno (nombre exacto) se agrega y el campo se limpia.
                  const elegir = (texto) => {
                    const u = disponibles.find((x) => nombreUsuario(x).toLowerCase() === texto.trim().toLowerCase());
                    if (u) {
                      setForm({ ...form, usuarioUuids: [...form.usuarioUuids, u.uuid] });
                      setBuscaUsuario("");
                    } else setBuscaUsuario(texto);
                  };
                  const elegidos = form.usuarioUuids.filter((u) => u !== form.responsableUuid);
                  return (
                    <>
                      <input
                        className="form-control form-control-sm"
                        list="cm-usuarios"
                        placeholder="Escribe para buscar y agregar un usuario..."
                        value={buscaUsuario}
                        onChange={(e) => elegir(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          const t = buscaUsuario.trim().toLowerCase();
                          const coinciden = disponibles.filter((x) => nombreUsuario(x).toLowerCase().includes(t));
                          if (t && coinciden.length === 1) elegir(nombreUsuario(coinciden[0]));
                        }}
                      />
                      <datalist id="cm-usuarios">
                        {disponibles.map((u) => (
                          <option key={u.uuid} value={nombreUsuario(u)} />
                        ))}
                      </datalist>
                      {elegidos.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mt-2">
                          {elegidos.map((u) => {
                            const x = usuarios.find((y) => y.uuid === u);
                            return (
                              <span key={u} className="badge rounded-1 fw-normal d-inline-flex align-items-center gap-1 py-1 px-2" style={{ background: "#166534", color: "#fff" }}>
                                {x ? nombreUsuario(x) : "Usuario"}
                                <button type="button" className="btn btn-link btn-sm p-0 lh-1 text-decoration-none text-white" title="Quitar" onClick={() => setForm({ ...form, usuarioUuids: form.usuarioUuids.filter((y) => y !== u) })}>
                                  ×
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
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
          </ModalShell>
        )}

        {/* Filtros */}
        <div className="card border-0 shadow-sm rounded-3 p-2 mb-2">
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-5">
              <label className="form-label small mb-1">Buscar</label>
              <input className="form-control form-control-sm" placeholder="Nombre de la caja o responsable" value={filtros.buscar} onChange={(e) => setFiltros({ ...filtros, buscar: e.target.value })} />
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label small mb-1">Responsable</label>
              <select className="form-select form-select-sm" value={filtros.responsable} onChange={(e) => setFiltros({ ...filtros, responsable: e.target.value })}>
                <option value="">Todos</option>
                {[...new Map(cajas.filter((c) => c.responsable).map((c) => [c.responsable.uuid, c.responsable.nombre])).entries()]
                  .sort((a, b) => a[1].localeCompare(b[1]))
                  .map(([u, n]) => (
                    <option key={u} value={u}>{n}</option>
                  ))}
              </select>
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small mb-1">Estado</label>
              <select className="form-select form-select-sm" value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
                <option value="ACTIVAS">Activas</option>
                <option value="INACTIVAS">Inactivas</option>
                <option value="">Todas</option>
              </select>
            </div>
          </div>
        </div>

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
                {cajasFiltradas.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center text-secondary small py-3">{cajas.length ? "Ninguna caja coincide con los filtros." : "No hay cajas menores creadas."}</td>
                  </tr>
                )}
                {cajasFiltradas.map((c) => (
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

      </div>
    </RequirePermission>
  );
}
