"use client";

import PermisosUsuarioModal from "@/components/usuarios/PermisosUsuarioModal";
import { useEffect, useState } from "react";
import { FiKey, FiPlus, FiSearch, FiEdit2, FiShield, FiSave, FiX, FiMapPin, FiHome, FiCheck, FiRefreshCw, FiEye, FiBox, FiFeather } from "react-icons/fi";
import { apiFetch, apiFetchBlob, apiFetchFormData } from "@/lib/api";
import { firmaComoPng } from "@/lib/firma";
import { startImpersonation, getCurrentUser } from "@/lib/auth";
import { esAdministrador } from "@/lib/laborEstados";
import ModalShell from "@/components/ModalShell";
import CargoSelect from "@/components/CargoSelect";
import TagPicker from "@/components/TagPicker";
import RequirePermission from "@/components/RequirePermission";

// Hasta 3 etiquetas por celda para no alargar la fila; las demás se ven al pasar el cursor por «+n».
function Etiquetas({ textos, vacio, vertical = false }) {
  if (!textos.length) return <span className="text-secondary">{vacio}</span>;
  const resto = textos.slice(3);
  return (
    <div className={vertical ? "d-flex flex-column align-items-start gap-1" : "d-inline"}>
      {textos.slice(0, 3).map((t) => (
        <span key={t} className={`badge rounded-pill text-bg-light border fw-normal ${vertical ? "" : "me-1"}`}>
          {t}
        </span>
      ))}
      {resto.length > 0 && (
        <span className="badge rounded-pill text-bg-light border fw-normal" title={resto.join(", ")}>
          +{resto.length}
        </span>
      )}
    </div>
  );
}

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [fincasFiltro, setFincasFiltro] = useState([]);
  const [fincaFiltro, setFincaFiltro] = useState("");
  // Filtro por rol (en el navegador, sobre los usuarios cargados): "" = todos, "__sin__" = sin roles, o el uuid del rol.
  const [rolesFiltro, setRolesFiltro] = useState([]);
  const [rolFiltro, setRolFiltro] = useState("");

  const [usuarioModal, setUsuarioModal] = useState(null); // null | {} | usuario
  const [rolesModal, setRolesModal] = useState(null); // null | usuario
  const [permisosModal, setPermisosModal] = useState(null); // null | usuario (permisos adicionales)
  const [fincasModal, setFincasModal] = useState(null); // null | usuario
  const [lugaresModal, setLugaresModal] = useState(null); // null | usuario
  const [almacenesModal, setAlmacenesModal] = useState(null); // null | usuario
  const [firmaModal, setFirmaModal] = useState(null); // null | usuario

  const [selected, setSelected] = useState(new Set());
  const [resetModal, setResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetResult, setResetResult] = useState(null);
  const [esAdmin, setEsAdmin] = useState(false);
  const [miUuid, setMiUuid] = useState(null);
  const [verComoLoadingUuid, setVerComoLoadingUuid] = useState(null);

  useEffect(() => {
    setEsAdmin(esAdministrador());
    setMiUuid(getCurrentUser()?.uuid || null);
  }, []);

  async function loadUsuarios(fincaUuid = fincaFiltro) {
    setLoading(true);
    setError("");
    try {
      const { items } = await apiFetch(`/users?limit=100${search ? `&search=${encodeURIComponent(search)}` : ""}${fincaUuid ? `&fincaUuid=${fincaUuid}` : ""}`);
      setUsuarios(items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsuarios();
    apiFetch("/fincas?limit=100")
      .then((d) => setFincasFiltro(d.items || []))
      .catch(() => {});
    apiFetch("/roles?limit=100")
      .then((d) => setRolesFiltro([...(d.items || [])].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sin permiso para ver roles, las opciones salen de los roles de los usuarios cargados.
  const opcionesRol = rolesFiltro.length
    ? rolesFiltro
    : [...new Map(usuarios.flatMap((u) => u.roles || []).map((rol) => [rol.uuid, rol])).values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  const visibles = !rolFiltro
    ? usuarios
    : usuarios.filter((u) => (rolFiltro === "__sin__" ? !(u.roles || []).length : (u.roles || []).some((rol) => rol.uuid === rolFiltro)));

  const handleToggleEstado = async (usuario) => {
    const nuevoEstado = !usuario.estado;
    const accion = nuevoEstado ? "activar" : "desactivar";
    if (!confirm(`¿${accion} a ${usuario.nombre} ${usuario.apellido}?`)) return;
    try {
      await apiFetch(`/users/${usuario.uuid}`, {
        method: "PUT",
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      loadUsuarios();
    } catch (err) {
      setError(err.message);
    }
  };

  // "Ver como usuario": junta los permisos de TODOS los roles del usuario
  // (unión, igual que hace el backend al armar el token en login — ver
  // auth.service.js#buildTokenPair) y los guarda como simulación de
  // frontend (ver lib/auth.js). Mismo criterio ya aprobado para "Ver como
  // rol" en Roles: no crea una sesión nueva, solo cambia lo que se ve en
  // el menú/pantallas de este navegador.
  const handleVerComoUsuario = async (usuario) => {
    setVerComoLoadingUuid(usuario.uuid);
    try {
      const tokenPair = await apiFetch(`/users/${usuario.uuid}/impersonate`, { method: "POST" });
      startImpersonation(tokenPair);
      window.location.assign("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setVerComoLoadingUuid(null);
    }
  };

  const toggleAll = () => {
    if (selected.size === visibles.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(visibles.map((u) => u.uuid)));
    }
  };

  const toggleOne = (uuid) => {
    const next = new Set(selected);
    if (next.has(uuid)) next.delete(uuid);
    else next.add(uuid);
    setSelected(next);
  };

  const handleBulkReset = async () => {
    setResetting(true);
    setResetResult(null);
    try {
      const r = await apiFetch("/users/bulk-reset-password", {
        method: "POST",
        body: JSON.stringify({ uuids: [...selected] }),
      });
      setResetResult(r);
    } catch (err) {
      setError(err.message);
      setResetResult(null);
    } finally {
      setResetting(false);
    }
  };

  const closeResetModal = () => {
    setResetModal(false);
    setResetResult(null);
    setSelected(new Set());
    loadUsuarios();
  };

  return (
    <RequirePermission code="menu.maestros.usuarios">
    <div className="px-2 px-md-3 py-2">
      <div className="mb-4">
        <h1 className="fw-bold h3 mb-1">Usuarios</h1>
        <p className="text-secondary mb-0">
          Administra los usuarios del sistema y sus roles. El rol <strong>Administrador</strong> tiene acceso a todo;
          el resto depende de los permisos que traiga cada rol asignado.
        </p>
      </div>

      <div className="d-flex flex-column flex-sm-row gap-2 mb-3">
        <div className="flex-grow-1 position-relative">
          <FiSearch className="position-absolute text-secondary" style={{ top: "0.65rem", left: "0.75rem" }} />
          <input
            type="text"
            className="form-control rounded-3 ps-5"
            placeholder="Buscar por nombre, usuario o email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadUsuarios()}
          />
        </div>
        <select
          className="form-select rounded-3"
          style={{ maxWidth: "14rem" }}
          value={fincaFiltro}
          onChange={(e) => {
            setFincaFiltro(e.target.value);
            loadUsuarios(e.target.value);
          }}
          title="Filtrar por finca asignada"
        >
          <option value="">Todas las fincas</option>
          {fincasFiltro.map((f) => (
            <option key={f.uuid} value={f.uuid}>{f.codigo} — {f.nombre}</option>
          ))}
        </select>
        <select
          className="form-select rounded-3"
          style={{ maxWidth: "14rem" }}
          value={rolFiltro}
          onChange={(e) => {
            setRolFiltro(e.target.value);
            setSelected(new Set());
          }}
          title="Filtrar por rol"
        >
          <option value="">Todos los roles</option>
          {opcionesRol.map((rol) => (
            <option key={rol.uuid} value={rol.uuid}>{rol.nombre}</option>
          ))}
          <option value="__sin__">Sin roles</option>
        </select>
        <button type="button" className="btn btn-brand btn-sm rounded-3 text-nowrap d-flex align-items-center gap-1" onClick={() => setUsuarioModal({})}>
          <FiPlus /> Nuevo Usuario
        </button>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-sm table-hover mb-0 align-middle" style={{ fontSize: "0.72rem" }}>
            <thead className="table-light">
              <tr>
                <th style={{ width: 40 }}>
                  <div className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={selected.size > 0 && selected.size === visibles.length}
                      ref={(el) => { if (el) el.indeterminate = selected.size > 0 && selected.size < visibles.length; }}
                      onChange={toggleAll}
                    />
                  </div>
                </th>
                <th>Usuario</th>
                <th>Email</th>
                <th>Roles</th>
                <th>Fincas</th>
                <th>Lugares</th>
                <th>Almacenes</th>
                <th>Estado</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="text-center text-secondary py-4">
                    Cargando...
                  </td>
                </tr>
              )}
              {!loading && visibles.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center text-secondary py-4">
                    {usuarios.length === 0 ? "No hay usuarios registrados todavía." : "Ningún usuario tiene ese rol."}
                  </td>
                </tr>
              )}
              {!loading &&
                visibles.map((usuario) => (
                  <tr key={usuario.uuid}>
                    <td>
                      <div className="form-check">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selected.has(usuario.uuid)}
                          onChange={() => toggleOne(usuario.uuid)}
                        />
                      </div>
                    </td>
                    <td>
                      <div className="fw-medium text-nowrap">
                        {usuario.nombre} {usuario.apellido}
                      </div>
                      <div className="text-secondary" style={{ fontSize: "0.66rem" }}>@{usuario.usuario}</div>
                    </td>
                    <td>{usuario.email}</td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-link p-1 d-inline-flex text-secondary"
                          title="Asignar roles"
                          onClick={() => setRolesModal(usuario)}
                        >
                          <FiShield />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-link p-1 d-inline-flex text-secondary"
                          title="Permisos adicionales (además de los de sus roles)"
                          onClick={() => setPermisosModal(usuario)}
                        >
                          <FiKey />
                        </button>
                        <span>
                          <Etiquetas textos={(usuario.roles || []).map((r) => r.nombre)} vacio="Sin roles" vertical />
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-link p-1 d-inline-flex text-secondary"
                          title="Asignar fincas"
                          onClick={() => setFincasModal(usuario)}
                        >
                          <FiMapPin />
                        </button>
                        <span>
                          <Etiquetas textos={(usuario.fincas || []).map((f) => f.codigo)} vacio="Sin fincas" />
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-link p-1 d-inline-flex text-secondary"
                          title="Asignar lugares"
                          onClick={() => setLugaresModal(usuario)}
                        >
                          <FiHome />
                        </button>
                        <span>
                          <Etiquetas textos={(usuario.lugares || []).map((l) => l.nombre)} vacio="Sin lugares" />
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-link p-1 d-inline-flex text-secondary"
                          title="Asignar almacenes"
                          onClick={() => setAlmacenesModal(usuario)}
                        >
                          <FiBox />
                        </button>
                        <span>
                          <Etiquetas textos={(usuario.almacenes || []).map((a) => a.codigo || a.nombre)} vacio="Sin almacenes" />
                        </span>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`badge rounded-pill border-0 ${usuario.estado ? "" : "text-bg-secondary"}`}
                        style={usuario.estado ? { backgroundColor: "#d1fae5", color: "#047857" } : undefined}
                        title={usuario.estado ? "Clic para desactivar" : "Clic para activar"}
                        onClick={() => handleToggleEstado(usuario)}
                      >
                        {usuario.estado ? "Activo" : "Inactivo"}
                      </button>
                    </td>
                    <td>
                      <div className="d-flex justify-content-end gap-1 flex-nowrap">
                        <button
                          type="button"
                          className="btn btn-sm btn-link p-1 d-inline-flex text-secondary"
                          title="Editar"
                          onClick={() => setUsuarioModal(usuario)}
                        >
                          <FiEdit2 />
                        </button>
                        {esAdmin && (
                          <button
                            type="button"
                            className={`btn btn-sm btn-link p-1 d-inline-flex ${(usuario.tieneFirma || usuario.firmaDriveId) ? "text-success" : "text-secondary"}`}
                            title={(usuario.tieneFirma || usuario.firmaDriveId) ? "Firma registrada (ver o cambiar)" : "Subir firma"}
                            onClick={() => setFirmaModal(usuario)}
                          >
                            <FiFeather />
                          </button>
                        )}
                        {esAdmin && usuario.uuid !== miUuid && usuario.estado && (
                          <button
                            type="button"
                            className="btn btn-sm btn-link p-1 d-inline-flex text-secondary"
                            title="Ver el menú y las pantallas como este usuario"
                            disabled={verComoLoadingUuid === usuario.uuid}
                            onClick={() => handleVerComoUsuario(usuario)}
                          >
                            <FiEye />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected.size > 0 && (
        <div className="d-flex align-items-center gap-2 mb-3 p-2 bg-light rounded-3 border">
          <span className="small text-secondary fw-medium">{selected.size} seleccionado(s)</span>
          <button
            type="button"
            className="btn btn-sm btn-brand d-inline-flex align-items-center gap-1"
            onClick={() => setResetModal(true)}
          >
            <FiRefreshCw /> Restablecer contraseña
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
            onClick={() => setSelected(new Set())}
          >
            <FiX /> Limpiar
          </button>
        </div>
      )}

      {resetModal && (
        <ModalShell title="Restablecer contraseñas" onClose={() => setResetModal(false)}>
          {resetResult ? (
            <div>
              <p className="small text-secondary mb-3">
                Resultado del restablecimiento para {resetResult.data?.length ?? 0} usuario(s):
              </p>
              <div className="mb-3" style={{ maxHeight: 240, overflowY: "auto" }}>
                {(resetResult.data || []).map((r) => (
                  <div key={r.uuid} className="d-flex align-items-center gap-2 mb-1 small">
                    {r.ok ? (
                      <FiCheck className="text-success flex-shrink-0" />
                    ) : (
                      <FiX className="text-danger flex-shrink-0" />
                    )}
                    <span>
                      <strong>{r.usuario}</strong> — {r.email}
                      {!r.ok && <span className="text-danger ms-1">(error al enviar correo)</span>}
                    </span>
                  </div>
                ))}
              </div>
              <div className="d-flex">
                <button
                  type="button"
                  className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                  onClick={closeResetModal}
                >
                  <FiCheck /> Listo
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="small text-secondary mb-3">
                Se restablecerá la contraseña de <strong>{selected.size} usuario(s)</strong>. Recibirán un correo con
                su nueva contraseña y se les pedirá cambiarla. ¿Continuar?
              </p>
              {error && <div className="alert alert-danger py-2 small">{error}</div>}
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                  onClick={() => setResetModal(false)}
                >
                  <FiX /> Cancelar
                </button>
                <button
                  type="button"
                  disabled={resetting}
                  className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                  onClick={handleBulkReset}
                >
                  <FiRefreshCw /> {resetting ? "Restableciendo..." : "Sí, restablecer"}
                </button>
              </div>
            </div>
          )}
        </ModalShell>
      )}

      {usuarioModal && (
        <UsuarioModal
          usuario={usuarioModal.uuid ? usuarioModal : null}
          onClose={() => setUsuarioModal(null)}
          onSaved={() => {
            setUsuarioModal(null);
            loadUsuarios();
          }}
        />
      )}

      {permisosModal && <PermisosUsuarioModal usuario={permisosModal} onClose={() => setPermisosModal(null)} />}
      {rolesModal && (
        <RolesModal
          usuario={rolesModal}
          onClose={() => setRolesModal(null)}
          onChanged={loadUsuarios}
        />
      )}

      {fincasModal && (
        <FincasModal
          usuario={fincasModal}
          onClose={() => setFincasModal(null)}
          onChanged={loadUsuarios}
        />
      )}

      {lugaresModal && <LugaresUsuarioModal usuario={lugaresModal} onClose={() => setLugaresModal(null)} onChanged={loadUsuarios} />}

      {firmaModal && <FirmaUsuarioModal usuario={firmaModal} onClose={() => setFirmaModal(null)} onChanged={loadUsuarios} />}

      {almacenesModal && (
        <AlmacenesModal
          usuario={almacenesModal}
          onClose={() => setAlmacenesModal(null)}
          onChanged={loadUsuarios}
        />
      )}
    </div>
    </RequirePermission>
  );
}

// ─── Modal: crear/editar usuario ───
function UsuarioModal({ usuario, onClose, onSaved }) {
  const [nombre, setNombre] = useState(usuario?.nombre || "");
  const [apellido, setApellido] = useState(usuario?.apellido || "");
  const [usuarioField, setUsuarioField] = useState(usuario?.usuario || "");
  const [email, setEmail] = useState(usuario?.email || "");
  const [password, setPassword] = useState("");
  const [cargo, setCargo] = useState(usuario?.cargo || "");
  const [estado, setEstado] = useState(usuario ? usuario.estado : true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const body = {
        nombre,
        apellido,
        usuario: usuarioField,
        email,
        estado,
        cargo: cargo || null,
        ...(password ? { password } : {}),
      };
      await apiFetch(usuario ? `/users/${usuario.uuid}` : "/users", {
        method: usuario ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={usuario ? "Editar Usuario" : "Nuevo Usuario"} onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="row g-2 mb-2">
          <div className="col-6">
            <label className="form-label small fw-medium">Nombre</label>
            <input
              type="text"
              required
              className="form-control rounded-3"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className="col-6">
            <label className="form-label small fw-medium">Apellido</label>
            <input
              type="text"
              required
              className="form-control rounded-3"
              value={apellido}
              onChange={(e) => setApellido(e.target.value)}
            />
          </div>
        </div>
        <div className="mb-2">
          <label className="form-label small fw-medium">Usuario</label>
          <input
            type="text"
            required
            minLength={3}
            className="form-control rounded-3"
            placeholder="Ej: jperez"
            value={usuarioField}
            onChange={(e) => setUsuarioField(e.target.value)}
          />
        </div>
        <div className="mb-2">
          <label className="form-label small fw-medium">Email</label>
          <input
            type="email"
            required
            className="form-control rounded-3"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="mb-2">
          <label className="form-label small fw-medium">Cargo</label>
          <CargoSelect value={cargo} onChange={setCargo} />
          <p className="form-text small text-secondary mb-0">
            Se usa para las firmas de documentos (ej. visitas de Sanidad Vegetal), en vez del rol del sistema.
          </p>
        </div>
        <div className="mb-3">
          <label className="form-label small fw-medium">
            {usuario ? "Nueva contraseña (dejar en blanco para no cambiar)" : "Contraseña"}
          </label>
          <input
            type="password"
            required={!usuario}
            minLength={8}
            className="form-control rounded-3"
            placeholder="Mínimo 8 caracteres, letras y números"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="form-check mb-3">
          <input
            type="checkbox"
            className="form-check-input"
            id="usuarioEstado"
            checked={estado}
            onChange={(e) => setEstado(e.target.checked)}
          />
          <label className="form-check-label small" htmlFor="usuarioEstado">
            Activo
          </label>
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1" onClick={onClose}>
            <FiX /> Cancelar
          </button>
          <button type="submit" disabled={saving} className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1">
            <FiSave /> {saving ? "Guardando..." : "Guardar Usuario"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// ─── Modal: asignar roles a un usuario ───
function RolesModal({ usuario, onClose, onChanged }) {
  const [allItems, setAllItems] = useState([]);
  const [selected, setSelected] = useState([]);
  const [originalUuids, setOriginalUuids] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [{ items: todosLosRoles }, misRoles] = await Promise.all([
        apiFetch(`/roles?limit=100`),
        apiFetch(`/users/${usuario.uuid}/roles`),
      ]);
      setAllItems(todosLosRoles.map((r) => ({ uuid: r.uuid, label: r.nombre, sublabel: r.descripcion })));
      const misItems = misRoles.map((r) => ({ uuid: r.uuid, label: r.nombre, sublabel: r.descripcion }));
      setSelected(misItems);
      setOriginalUuids(new Set(misItems.map((r) => r.uuid)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGuardar = async () => {
    setError("");
    setSaving(true);
    const selectedUuids = new Set(selected.map((s) => s.uuid));
    const aAgregar = [...selectedUuids].filter((uuid) => !originalUuids.has(uuid));
    const aQuitar = [...originalUuids].filter((uuid) => !selectedUuids.has(uuid));

    try {
      await Promise.all([
        ...aAgregar.map((roleUuid) =>
          apiFetch(`/users/${usuario.uuid}/roles`, { method: "POST", body: JSON.stringify({ roleUuid }) }),
        ),
        ...aQuitar.map((roleUuid) => apiFetch(`/users/${usuario.uuid}/roles/${roleUuid}`, { method: "DELETE" })),
      ]);
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`Roles de ${usuario.nombre} ${usuario.apellido}`} onClose={onClose}>
      <p className="small text-secondary mb-3">
        Los permisos del usuario dependen de los roles asignados aquí. El rol <strong>Administrador</strong> incluye
        todos los permisos del sistema.
      </p>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {loading ? (
        <p className="text-center text-secondary small py-4 mb-0">Cargando roles...</p>
      ) : (
        <TagPicker items={allItems} selected={selected} onChange={setSelected} placeholder="Buscar rol para agregar..." />
      )}

      <div className="d-flex gap-2 mt-3">
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1" onClick={onClose}>
          <FiX /> Cancelar
        </button>
        <button
          type="button"
          disabled={saving || loading}
          className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
          onClick={handleGuardar}
        >
          <FiSave /> {saving ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </ModalShell>
  );
}

// ─── Modal: asignar fincas a un usuario ───
// Un usuario solo puede ver/administrar los datos de las fincas asignadas
// aquí (salvo que sea Administrador, que ve todas sin restricción). Un
// usuario sin ninguna finca asignada no ve ningún dato hasta que se le
// asigne al menos una.
function FincasModal({ usuario, onClose, onChanged }) {
  const [allItems, setAllItems] = useState([]);
  const [selected, setSelected] = useState([]);
  const [originalUuids, setOriginalUuids] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [{ items: todasLasFincas }, misFincas] = await Promise.all([
        apiFetch(`/fincas?limit=100`),
        apiFetch(`/users/${usuario.uuid}/fincas`),
      ]);
      setAllItems(todasLasFincas.map((f) => ({ uuid: f.uuid, label: f.nombre, sublabel: f.codigo })));
      const misItems = misFincas.map((f) => ({ uuid: f.uuid, label: f.nombre, sublabel: f.codigo }));
      setSelected(misItems);
      setOriginalUuids(new Set(misItems.map((f) => f.uuid)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGuardar = async () => {
    setError("");
    setSaving(true);
    const selectedUuids = new Set(selected.map((s) => s.uuid));
    const aAgregar = [...selectedUuids].filter((uuid) => !originalUuids.has(uuid));
    const aQuitar = [...originalUuids].filter((uuid) => !selectedUuids.has(uuid));

    try {
      await Promise.all([
        ...aAgregar.map((fincaUuid) =>
          apiFetch(`/users/${usuario.uuid}/fincas`, { method: "POST", body: JSON.stringify({ fincaUuid }) }),
        ),
        ...aQuitar.map((fincaUuid) => apiFetch(`/users/${usuario.uuid}/fincas/${fincaUuid}`, { method: "DELETE" })),
      ]);
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`Fincas de ${usuario.nombre} ${usuario.apellido}`} onClose={onClose}>
      <p className="small text-secondary mb-3">
        Sin ninguna finca seleccionada aquí, el usuario ve todas (sin restricción). En cuanto le asignes al menos
        una, queda restringido a ver y administrar (según sus permisos) solo los datos de esas fincas. El rol{" "}
        <strong>Administrador</strong> siempre ve todas las fincas sin restricción, sin importar lo que se elija
        aquí.
      </p>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {loading ? (
        <p className="text-center text-secondary small py-4 mb-0">Cargando fincas...</p>
      ) : (
        <TagPicker items={allItems} selected={selected} onChange={setSelected} placeholder="Buscar finca para agregar..." />
      )}

      <div className="d-flex gap-2 mt-3">
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1" onClick={onClose}>
          <FiX /> Cancelar
        </button>
        <button
          type="button"
          disabled={saving || loading}
          className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
          onClick={handleGuardar}
        >
          <FiSave /> {saving ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </ModalShell>
  );
}

// ─── Modal: lugares de asistencia de un usuario ───
// Junto con sus fincas, definen de qué colaboradores recibe el resumen de jornadas incompletas.
function LugaresUsuarioModal({ usuario, onClose, onChanged }) {
  const [allItems, setAllItems] = useState([]);
  const [selected, setSelected] = useState([]);
  const [originalUuids, setOriginalUuids] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const aItem = (l) => ({ uuid: l.uuid, label: l.nombre, sublabel: l.tipo });
    Promise.all([apiFetch("/asistencia/lugares?activos=true"), apiFetch(`/users/${usuario.uuid}/lugares`)])
      .then(([todos, mios]) => {
        setAllItems(todos.map(aItem));
        setSelected(mios.map(aItem));
        setOriginalUuids(new Set(mios.map((l) => l.uuid)));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [usuario.uuid]);

  const handleGuardar = async () => {
    setError("");
    setSaving(true);
    const elegidos = new Set(selected.map((s) => s.uuid));
    try {
      await Promise.all([
        ...[...elegidos]
          .filter((uuid) => !originalUuids.has(uuid))
          .map((lugarUuid) => apiFetch(`/users/${usuario.uuid}/lugares`, { method: "POST", body: JSON.stringify({ lugarUuid }) })),
        ...[...originalUuids].filter((uuid) => !elegidos.has(uuid)).map((lugarUuid) => apiFetch(`/users/${usuario.uuid}/lugares/${lugarUuid}`, { method: "DELETE" })),
      ]);
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`Lugares de ${usuario.nombre} ${usuario.apellido}`} onClose={onClose}>
      <p className="small text-secondary mb-3">
        Junto con sus fincas, definen de qué colaboradores recibe el resumen de jornadas incompletas, según el lugar predeterminado de cada uno. Sin fincas ni lugares asignados, recibe
        todos. No cambia lo que el usuario ve en Asistencia.
      </p>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {loading ? (
        <p className="text-center text-secondary small py-4 mb-0">Cargando lugares...</p>
      ) : (
        <TagPicker items={allItems} selected={selected} onChange={setSelected} placeholder="Buscar lugar para agregar..." />
      )}

      <div className="d-flex gap-2 mt-3">
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1" onClick={onClose}>
          <FiX /> Cancelar
        </button>
        <button
          type="button"
          disabled={saving || loading}
          className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
          onClick={handleGuardar}
        >
          <FiSave /> {saving ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </ModalShell>
  );
}

// ─── Modal: almacenes asignados a un usuario ───
function AlmacenesModal({ usuario, onClose, onChanged }) {
  const [allItems, setAllItems] = useState([]);
  const [selected, setSelected] = useState([]);
  const [originalUuids, setOriginalUuids] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [{ items: todosLosAlmacenes }, misAlmacenes] = await Promise.all([
        apiFetch(`/inventarios/almacenes?limit=100`),
        apiFetch(`/users/${usuario.uuid}/almacenes`),
      ]);
      setAllItems(todosLosAlmacenes.map((a) => ({ uuid: a.uuid, label: a.nombre, sublabel: a.codigo })));
      const misItems = misAlmacenes.map((a) => ({ uuid: a.uuid, label: a.nombre, sublabel: a.codigo }));
      setSelected(misItems);
      setOriginalUuids(new Set(misItems.map((a) => a.uuid)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGuardar = async () => {
    setError("");
    setSaving(true);
    const selectedUuids = new Set(selected.map((s) => s.uuid));
    const aAgregar = [...selectedUuids].filter((uuid) => !originalUuids.has(uuid));
    const aQuitar = [...originalUuids].filter((uuid) => !selectedUuids.has(uuid));

    try {
      await Promise.all([
        ...aAgregar.map((almacenUuid) =>
          apiFetch(`/users/${usuario.uuid}/almacenes`, { method: "POST", body: JSON.stringify({ almacenUuid }) }),
        ),
        ...aQuitar.map((almacenUuid) => apiFetch(`/users/${usuario.uuid}/almacenes/${almacenUuid}`, { method: "DELETE" })),
      ]);
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={`Almacenes de ${usuario.nombre} ${usuario.apellido}`} onClose={onClose}>
      <p className="small text-secondary mb-3">
        Sin ningún almacén seleccionado aquí, el usuario ve todos (sin restricción) — incluidos los artículos
        asignados a ellos. En cuanto le asignes al menos uno, queda restringido a ver y seleccionar solo esos
        almacenes (y los artículos asignados a ellos, o sin ningún almacén asignado). El rol{" "}
        <strong>Administrador</strong> siempre ve todos los almacenes sin restricción, sin importar lo que se elija
        aquí.
      </p>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {loading ? (
        <p className="text-center text-secondary small py-4 mb-0">Cargando almacenes...</p>
      ) : (
        <TagPicker items={allItems} selected={selected} onChange={setSelected} placeholder="Buscar almacén para agregar..." />
      )}

      <div className="d-flex gap-2 mt-3">
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1" onClick={onClose}>
          <FiX /> Cancelar
        </button>
        <button
          type="button"
          disabled={saving || loading}
          className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
          onClick={handleGuardar}
        >
          <FiSave /> {saving ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </ModalShell>
  );
}

// El administrador sube, cambia o quita la firma de un usuario (la misma que el usuario sube en Mi perfil).
function FirmaUsuarioModal({ usuario, onClose, onChanged }) {
  const [url, setUrl] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  async function cargarVista() {
    setCargando(true);
    try {
      const blob = await apiFetchBlob(`/auth/firmas/${usuario.uuid}`);
      setUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    } catch {
      setUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarVista();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usuario.uuid]);

  async function subir(file) {
    setError("");
    setMensaje("");
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("La firma debe ser una imagen (PNG, JPG, WEBP...).");
    setGuardando(true);
    try {
      const png = await firmaComoPng(file);
      if (!png) throw new Error("No se pudo convertir la imagen de la firma.");
      if (png.size > 1024 * 1024) throw new Error("La imagen es demasiado grande incluso después de reducirla; recórtala alrededor de la firma.");
      const fd = new FormData();
      fd.append("firma", png, "firma.png");
      await apiFetchFormData(`/auth/firmas/${usuario.uuid}`, fd, { method: "PUT" });
      await cargarVista();
      setMensaje("Firma guardada");
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function quitar() {
    if (!confirm(`¿Quitar la firma de ${usuario.nombre} ${usuario.apellido}? Los documentos dejarán de llevarla.`)) return;
    setError("");
    setMensaje("");
    setGuardando(true);
    try {
      await apiFetch(`/auth/firmas/${usuario.uuid}`, { method: "DELETE" });
      setUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalShell title={`Firma de ${usuario.nombre} ${usuario.apellido}`} onClose={onClose}>
      <p className="small text-secondary mb-2">
        Sube una imagen de la firma (PNG, JPG, WEBP). Si tiene fondo blanco, el fondo se vuelve transparente. Se usa en los documentos que firma este
        usuario.
      </p>
      <div className="border rounded-3 d-flex align-items-center justify-content-center mb-3 bg-light" style={{ minHeight: 140 }}>
        {cargando ? (
          <span className="spinner-border spinner-border-sm text-secondary" />
        ) : url ? (
          <img src={url} alt="Firma" style={{ maxHeight: 130, maxWidth: "100%" }} />
        ) : (
          <span className="small text-secondary">Sin firma registrada</span>
        )}
      </div>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {mensaje && <div className="alert alert-success py-2 small">{mensaje}</div>}
      <div className="d-flex gap-2 justify-content-end">
        {url && (
          <button type="button" className="btn btn-sm btn-outline-danger" disabled={guardando} onClick={quitar}>
            Quitar firma
          </button>
        )}
        <label className={`btn btn-sm btn-primary mb-0 ${guardando ? "disabled" : ""}`}>
          {guardando ? "Guardando..." : url ? "Cambiar firma" : "Subir firma"}
          <input type="file" accept="image/*" className="d-none" disabled={guardando} onChange={(e) => subir(e.target.files?.[0])} />
        </label>
      </div>
    </ModalShell>
  );
}
