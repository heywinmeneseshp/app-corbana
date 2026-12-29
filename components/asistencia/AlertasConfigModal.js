"use client";

import { useEffect, useState } from "react";
import { FiSave, FiX } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import TagPicker from "@/components/TagPicker";
import { apiFetch, apiFetchTodos } from "@/lib/api";

// Configuración de asistencia (solo Administrador): radio de las fincas sin perímetro y a quién le llega cada correo o aviso.
const SECCIONES = [
  { k: "jornadaIncompleta", label: "Jornadas incompletas" },
  { k: "ausencia", label: "Ausencias" },
  { k: "informeSemanal", label: "Informe semanal" },
  { k: "informeMensual", label: "Informe mensual" },
  { k: "exentos", label: "Exentos" },
  { k: "general", label: "General" },
];

const AYUDA = {
  jornadaIncompleta:
    "Al día siguiente (desde las 10:00 a. m.) se avisa a cada colaborador que dejó una jornada sin entrada o sin salida. En copia van los usuarios de estos roles y los usuarios elegidos, según sus fincas y lugares asignados (sin ninguno asignado, de todos).",
  ausencia:
    "Al día siguiente (desde las 10:00 a. m.) se avisa cuando un colaborador debía trabajar (según sus días laborales, sin festivos), no marcó y no tiene novedad registrada. En copia van los usuarios de estos roles y los usuarios elegidos, según sus fincas y lugares asignados.",
  informeSemanal: "El lunes desde las 7:00 a. m. llega el informe de la semana anterior. Cada usuario recibe solo los colaboradores de sus fincas y lugares asignados (sin ninguno, todos).",
  informeMensual: "El día 1 desde las 7:00 a. m. llega el informe del mes anterior. Cada usuario recibe solo los colaboradores de sus fincas y lugares asignados (sin ninguno, todos).",
  exentos: "Estos colaboradores no generan avisos de jornada incompleta ni de ausencia: ni a ellos ni a quienes están en copia.",
};

const vacio = { roles: [], usuarios: [] };

export default function AlertasConfigModal({ onClose }) {
  const [seccion, setSeccion] = useState("jornadaIncompleta");
  const [roles, setRoles] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [grupos, setGrupos] = useState({ jornadaIncompleta: vacio, ausencia: vacio, informeSemanal: vacio, informeMensual: vacio });
  const [alColaborador, setAlColaborador] = useState({ jornadaIncompleta: { correo: false, app: true }, ausencia: { correo: false, app: false } });
  const [ausenciaActiva, setAusenciaActiva] = useState(false);
  const [exentos, setExentos] = useState([]);
  const [radio, setRadio] = useState("500");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiFetch("/roles?limit=100"),
      apiFetchTodos("/users?limit=100"),
      apiFetchTodos("/colaboradores?limit=100"),
      apiFetch("/asistencia/alertas/destinatarios"),
      apiFetch("/asistencia/radio-finca"),
    ])
      .then(([{ items }, us, cols, cfg, rad]) => {
        setRadio(String(rad?.radioMetros ?? 500));
        const listaRoles = (items || []).map((r) => ({ uuid: r.uuid, label: r.nombre }));
        const listaUs = (us?.items || us || [])
          .filter((u) => u.estado !== false)
          .map((u) => ({ uuid: u.uuid, label: `${u.nombre || ""} ${u.apellido || ""}`.trim() || u.usuario, sublabel: u.email || "Sin correo" }));
        const listaCols = (cols?.items || cols || [])
          .filter((c) => c.estado !== false)
          .map((c) => ({ uuid: c.uuid, label: `${c.nombre || ""} ${c.apellido || ""}`.trim(), sublabel: [c.documento && `C.C. ${c.documento}`, c.finca?.nombre || c.lugar?.nombre].filter(Boolean).join(" · ") }));
        setRoles(listaRoles);
        setUsuarios(listaUs);
        setColaboradores(listaCols);
        const g = {};
        for (const k of ["jornadaIncompleta", "ausencia", "informeSemanal", "informeMensual"]) {
          g[k] = {
            roles: listaRoles.filter((r) => (cfg?.[k]?.rolesUuids || []).includes(r.uuid)),
            usuarios: listaUs.filter((u) => (cfg?.[k]?.usuariosUuids || []).includes(u.uuid)),
          };
        }
        setGrupos(g);
        setAlColaborador({
          jornadaIncompleta: { correo: false, app: true, ...(cfg?.jornadaIncompleta?.alColaborador || {}) },
          ausencia: { correo: false, app: false, ...(cfg?.ausencia?.alColaborador || {}) },
        });
        setAusenciaActiva(Boolean(cfg?.ausencia?.activo));
        setExentos(listaCols.filter((c) => (cfg?.exentos?.colaboradoresUuids || []).includes(c.uuid)));
      })
      .catch((err) => setError(err.message))
      .finally(() => setCargando(false));
  }, []);

  async function guardar() {
    setGuardando(true);
    setError("");
    try {
      await apiFetch("/asistencia/radio-finca", { method: "PUT", body: JSON.stringify({ radioMetros: Number(radio) }) });
      const grupo = (k) => ({ rolesUuids: grupos[k].roles.map((r) => r.uuid), usuariosUuids: grupos[k].usuarios.map((u) => u.uuid) });
      await apiFetch("/asistencia/alertas/destinatarios", {
        method: "PUT",
        body: JSON.stringify({
          jornadaIncompleta: { ...grupo("jornadaIncompleta"), alColaborador: alColaborador.jornadaIncompleta },
          ausencia: { ...grupo("ausencia"), activo: ausenciaActiva, alColaborador: alColaborador.ausencia },
          informeSemanal: grupo("informeSemanal"),
          informeMensual: grupo("informeMensual"),
          exentos: { colaboradoresUuids: exentos.map((c) => c.uuid) },
        }),
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  const setGrupo = (k, campo, valor) => setGrupos((g) => ({ ...g, [k]: { ...g[k], [campo]: valor } }));
  const setAlCol = (k, campo, valor) => setAlColaborador((a) => ({ ...a, [k]: { ...a[k], [campo]: valor } }));

  const destinatarios = (k) => (
    <>
      <div className="small fw-medium mb-1">Roles</div>
      <TagPicker items={roles} selected={grupos[k].roles} onChange={(v) => setGrupo(k, "roles", v)} placeholder="Buscar rol para agregar..." />
      <div className="small fw-medium mb-1 mt-3">Usuarios</div>
      <TagPicker items={usuarios} selected={grupos[k].usuarios} onChange={(v) => setGrupo(k, "usuarios", v)} placeholder="Buscar usuario para agregar..." />
    </>
  );

  const alColab = (k) => (
    <div className="border rounded-1 p-2 mb-3 bg-light">
      <div className="small fw-medium mb-1">Al colaborador</div>
      <div className="form-check form-switch small mb-1">
        <input className="form-check-input" type="checkbox" id={`${k}-app`} checked={alColaborador[k].app} onChange={(e) => setAlCol(k, "app", e.target.checked)} />
        <label className="form-check-label" htmlFor={`${k}-app`}>
          Notificación en la app (si el colaborador tiene usuario)
        </label>
      </div>
      <div className="form-check form-switch small mb-0">
        <input className="form-check-input" type="checkbox" id={`${k}-correo`} checked={alColaborador[k].correo} onChange={(e) => setAlCol(k, "correo", e.target.checked)} />
        <label className="form-check-label" htmlFor={`${k}-correo`}>
          Correo (si tiene correo en su ficha)
        </label>
      </div>
    </div>
  );

  return (
    <ModalShell title="Configuración de asistencia" onClose={onClose} width="56rem">
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      <ul className="nav nav-pills nav-fill small mb-3 gap-1 w-100 d-flex flex-nowrap">
        {SECCIONES.map((s) => (
          <li className="nav-item flex-fill" key={s.k}>
            <button type="button" className={`nav-link w-100 d-flex align-items-center justify-content-center text-center text-nowrap py-1 px-2 rounded-1 ${seccion === s.k ? "active" : "text-secondary"}`} onClick={() => setSeccion(s.k)}>
              {s.label}
              {s.k === "exentos" && exentos.length > 0 && <span className="badge bg-secondary ms-1">{exentos.length}</span>}
            </button>
          </li>
        ))}
      </ul>

      {cargando ? (
        <p className="small text-secondary mb-0">Cargando...</p>
      ) : (
        <>
          {AYUDA[seccion] && <p className="small text-secondary mb-2">{AYUDA[seccion]}</p>}

          {seccion === "jornadaIncompleta" && (
            <>
              {alColab("jornadaIncompleta")}
              <div className="small fw-semibold mb-1">En copia</div>
              {destinatarios("jornadaIncompleta")}
            </>
          )}

          {seccion === "ausencia" && (
            <>
              <div className="form-check form-switch small mb-2">
                <input className="form-check-input" type="checkbox" id="ausencia-activo" checked={ausenciaActiva} onChange={(e) => setAusenciaActiva(e.target.checked)} />
                <label className="form-check-label fw-medium" htmlFor="ausencia-activo">
                  Enviar avisos de ausencia
                </label>
              </div>
              <fieldset disabled={!ausenciaActiva} style={{ opacity: ausenciaActiva ? 1 : 0.55 }}>
                {alColab("ausencia")}
                <div className="small fw-semibold mb-1">En copia</div>
                {destinatarios("ausencia")}
              </fieldset>
            </>
          )}

          {seccion === "informeSemanal" && destinatarios("informeSemanal")}
          {seccion === "informeMensual" && destinatarios("informeMensual")}

          {seccion === "exentos" && (
            <>
              <div className="small fw-medium mb-1">Colaboradores exentos</div>
              <TagPicker items={colaboradores} selected={exentos} onChange={setExentos} placeholder="Buscar colaborador para agregar..." />
            </>
          )}

          {seccion === "general" && (
            <>
              <div className="fw-semibold small mb-1">Radio de las fincas sin perímetro</div>
              <p className="small text-secondary mb-2">
                Si una finca no tiene perímetro (KML) cargado, se usa su latitud y longitud: una marcación a más metros que esto queda fuera de la finca.
              </p>
              <div className="d-flex align-items-center gap-2">
                <input type="number" min="10" max="50000" step="10" className="form-control form-control-sm" style={{ maxWidth: 120 }} value={radio} onChange={(e) => setRadio(e.target.value)} />
                <span className="small text-secondary">metros a la redonda</span>
              </div>
            </>
          )}
        </>
      )}

      <div className="d-flex justify-content-end gap-2 mt-3">
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-1" onClick={onClose}>
          <FiX /> Cancelar
        </button>
        <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={cargando || guardando} onClick={guardar}>
          <FiSave /> {guardando ? "Guardando..." : "Guardar"}
        </button>
      </div>
    </ModalShell>
  );
}
