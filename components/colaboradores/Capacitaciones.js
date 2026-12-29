"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiDownload,
  FiEdit2,
  FiEye,
  FiLink,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import ModalShell from "@/components/ModalShell";
import TagPicker from "@/components/TagPicker";

// Capacitaciones (Maestros → Colaboradores). Se programan aquí: ficha, enlaces de estudio, preguntas opcionales e invitados
// (usuarios, que marcan ellos mismos en App Finca, y colaboradores sin usuario, que el capacitador registra con reconocimiento
// facial). La marcación la habilita quien la programó desde App Finca. El registro se descarga en el formato de la empresa.

const ESTADOS = {
  PROGRAMADA: ["Programada", "text-bg-secondary"],
  ABIERTA: ["Marcación abierta", "text-bg-success"],
  CERRADA: ["Cerrada", "text-bg-dark"],
};
const vacia = () => ({
  tema: "",
  fecha: new Date().toISOString().slice(0, 10),
  hora: "",
  fincaUuid: "",
  lugarUuid: "",
  capacitadorNombre: "",
  duracion: "",
  competencias: "",
  frecuenciaCada: "",
  frecuenciaUnidad: "MESES",
  entidad: "",
  dirigidaA: "",
  objetivos: "",
  temasTratados: "",
  enlaces: [],
  preguntas: [],
  invitados: [],
});
const fechaCorta = (iso) =>
  iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "";

export default function Capacitaciones() {
  const puede = hasPermission("capacitacion.gestionar");
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [estado, setEstado] = useState("");
  const [fincas, setFincas] = useState([]);
  const [candidatos, setCandidatos] = useState({
    colaboradores: [],
    usuarios: [],
    lugares: [],
  });
  const [form, setForm] = useState(null); // { uuid?, ...campos, guardando, error }
  const [detalle, setDetalle] = useState(null);

  async function cargar() {
    setCargando(true);
    setError("");
    try {
      const d = await apiFetch(
        `/capacitaciones${estado ? `?estado=${estado}` : ""}`,
      );
      setItems(d.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    if (!puede) return;
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  useEffect(() => {
    if (!puede) return;
    apiFetch("/fincas?limit=100")
      .then((d) => setFincas(d.items || []))
      .catch(() => {});
    apiFetch("/capacitaciones/candidatos")
      .then(setCandidatos)
      .catch(() => {});
  }, [puede]);

  // Opciones del buscador de invitados: usuarios (marcan ellos) y colaboradores sin usuario (biometría).
  const opcionesInvitados = useMemo(
    () => [
      ...candidatos.usuarios.map((u) => ({
        uuid: `u:${u.uuid}`,
        label: u.nombre,
        sublabel: `Usuario${u.cargo ? ` · ${u.cargo}` : ""}`,
      })),
      ...candidatos.colaboradores
        .filter((c) => !c.tieneUsuario)
        .map((c) => ({
          uuid: `c:${c.uuid}`,
          label: c.nombre,
          sublabel: `Colaborador${c.fincaNombre ? ` · ${c.fincaNombre}` : ""}${c.tieneRostro ? " · con rostro" : " · SIN rostro registrado"}`,
        })),
    ],
    [candidatos],
  );

  async function abrirEditar(uuid) {
    try {
      const c = await apiFetch(`/capacitaciones/${uuid}`);
      setForm({
        ...vacia(),
        uuid: c.uuid,
        ...Object.fromEntries(
          Object.keys(vacia())
            .filter(
              (k) =>
                ![
                  "enlaces",
                  "preguntas",
                  "invitados",
                  "fincaUuid",
                  "lugarUuid",
                ].includes(k),
            )
            .map((k) => [k, c[k] || ""]),
        ),
        fecha: String(c.fecha).slice(0, 10),
        frecuenciaCada: c.frecuenciaCada ? String(c.frecuenciaCada) : "",
        frecuenciaUnidad: c.frecuenciaUnidad || "MESES",
        fincaUuid: c.finca?.uuid || "",
        lugarUuid: c.lugar?.uuid || "",
        enlaces: c.enlaces || [],
        preguntas: (c.preguntas || []).map((p) => ({
          texto: p.texto,
          tipo: p.tipo,
          opcionesTexto: (p.opciones || []).join("\n"),
          respuestaCorrecta: p.respuestaCorrecta || "",
        })),
        invitados: (c.invitados || []).map((i) =>
          i.usuarioUuid
            ? {
                uuid: `u:${i.usuarioUuid}`,
                label: i.nombre,
                sublabel: "Usuario",
              }
            : {
                uuid: `c:${i.colaboradorUuid}`,
                label: i.nombre,
                sublabel: "Colaborador",
              },
        ),
        bloqueaPreguntas: (c.invitados || []).some((i) => i.asistioEn),
        guardando: false,
        error: "",
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function guardar(e) {
    e.preventDefault();
    setForm((f) => ({ ...f, guardando: true, error: "" }));
    const body = {
      ...Object.fromEntries(
        [
          "tema",
          "fecha",
          "hora",
          "capacitadorNombre",
          "duracion",
          "competencias",
          "entidad",
          "dirigidaA",
          "objetivos",
          "temasTratados",
        ].map((k) => [k, form[k] || null]),
      ),
      // Frecuencia: vacío = única vez; con número se programa la siguiente al cerrar esta.
      frecuenciaCada: Number(form.frecuenciaCada) || null,
      frecuenciaUnidad: Number(form.frecuenciaCada)
        ? form.frecuenciaUnidad
        : null,
      tema: form.tema,
      fecha: form.fecha,
      fincaUuid: form.fincaUuid || null,
      lugarUuid: form.lugarUuid || null,
      enlaces: form.enlaces
        .filter((x) => x.url?.trim())
        .map((x) => ({ titulo: x.titulo || null, url: x.url.trim() })),
      preguntas: form.preguntas
        .filter((p) => p.texto?.trim())
        .map((p) => ({
          texto: p.texto.trim(),
          tipo: p.tipo,
          ...(p.tipo === "OPCIONES"
            ? {
                opciones: (p.opcionesTexto || "")
                  .split("\n")
                  .map((o) => o.trim())
                  .filter(Boolean),
                respuestaCorrecta: p.respuestaCorrecta || null,
              }
            : {}),
        })),
      userUuids: form.invitados
        .filter((i) => i.uuid.startsWith("u:"))
        .map((i) => i.uuid.slice(2)),
      colaboradorUuids: form.invitados
        .filter((i) => i.uuid.startsWith("c:"))
        .map((i) => i.uuid.slice(2)),
    };
    try {
      await apiFetch(
        form.uuid ? `/capacitaciones/${form.uuid}` : "/capacitaciones",
        { method: form.uuid ? "PUT" : "POST", body: JSON.stringify(body) },
      );
      setForm(null);
      cargar();
    } catch (err) {
      setForm((f) => ({ ...f, guardando: false, error: err.message }));
    }
  }

  async function eliminar(c) {
    if (!window.confirm(`¿Eliminar la capacitación «${c.tema}»?`)) return;
    try {
      await apiFetch(`/capacitaciones/${c.uuid}`, { method: "DELETE" });
      cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  async function verDetalle(uuid) {
    try {
      setDetalle(await apiFetch(`/capacitaciones/${uuid}`));
    } catch (err) {
      setError(err.message);
    }
  }

  async function descargar(c) {
    try {
      // Registro en PDF con el formato de la hoja REGISTRO (33 asistentes por hoja).
      const { descargarRegistroCapacitacionPdf } = await import("@/lib/capacitacionPdf");
      await descargarRegistroCapacitacionPdf(c);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!puede)
    return (
      <p className="text-secondary small">
        No tienes permiso para programar capacitaciones.
      </p>
    );

  const setCampo = (k) => (e) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const campo = (k, label, props = {}) => (
    <div className={props.col || "col-md-4"}>
      <label className="form-label small fw-medium mb-1">
        {label}
        {props.required && <span className="text-danger"> *</span>}
      </label>
      {props.area ? (
        <textarea
          className="form-control form-control-sm rounded-3"
          rows={3}
          value={form[k]}
          onChange={setCampo(k)}
        />
      ) : (
        <input
          type={props.type || "text"}
          className="form-control form-control-sm rounded-3"
          required={props.required}
          value={form[k]}
          onChange={setCampo(k)}
        />
      )}
    </div>
  );

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <select
          className="form-select form-select-sm rounded-3"
          style={{ maxWidth: 220 }}
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
        >
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([k, [l]]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <span className="small text-secondary">
          La marcación la habilita quien la programó, desde App Finca.
        </span>
        <button
          type="button"
          className="btn btn-brand btn-sm rounded-3 ms-auto d-flex align-items-center gap-1"
          onClick={() => setForm({ ...vacia(), guardando: false, error: "" })}
        >
          <FiPlus /> Nueva capacitación
        </button>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {cargando ? (
        <p className="text-secondary small">Cargando...</p>
      ) : items.length === 0 ? (
        <p className="text-secondary small">
          No hay capacitaciones programadas.
        </p>
      ) : (
        <div className="card border-0 shadow-sm rounded-4">
          <div className="table-responsive">
            <table className="table table-sm table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th className="ps-3">Fecha</th>
                  <th>Tema</th>
                  <th>Finca</th>
                  <th>Programó</th>
                  <th className="text-center">Asistencia</th>
                  <th>Estado</th>
                  <th className="pe-3"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.uuid}>
                    <td className="ps-3 small text-nowrap">
                      {fechaCorta(c.fecha)} {c.hora || ""}
                    </td>
                    <td className="fw-semibold">{c.tema}</td>
                    <td className="small">
                      {c.finca?.nombre || c.lugar?.nombre || "—"}
                    </td>
                    <td className="small">{c.creador?.nombre || "—"}</td>
                    <td className="text-center small">
                      {c.totalAsistentes}/{c.totalInvitados}
                    </td>
                    <td>
                      <span
                        className={`badge rounded-pill ${ESTADOS[c.estado]?.[1]}`}
                      >
                        {ESTADOS[c.estado]?.[0]}
                      </span>
                    </td>
                    <td className="pe-3 text-end text-nowrap">
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-1 text-secondary"
                        title="Ver"
                        onClick={() => verDetalle(c.uuid)}
                      >
                        <FiEye />
                      </button>
                      {c.estado !== "CERRADA" && (
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-1"
                          style={{ color: "#d97706" }}
                          title="Editar"
                          onClick={() => abrirEditar(c.uuid)}
                        >
                          <FiEdit2 />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-1 text-danger"
                        title="Eliminar"
                        onClick={() => eliminar(c)}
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
      )}

      {form && (
        <ModalShell
          title={form.uuid ? "Editar capacitación" : "Nueva capacitación"}
          onClose={() => setForm(null)}
          size="xl"
        >
          <form onSubmit={guardar}>
            <div className="row g-3 mb-3">
              {campo("tema", "Tema de capacitación", {
                col: "col-md-8",
                required: true,
              })}
              <div className="col-md-4">
                <label className="form-label small fw-medium mb-1">
                  Finca o lugar
                </label>
                <select
                  className="form-select form-select-sm rounded-3"
                  value={
                    form.fincaUuid
                      ? `f:${form.fincaUuid}`
                      : form.lugarUuid
                        ? `l:${form.lugarUuid}`
                        : ""
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm((f) => ({
                      ...f,
                      fincaUuid: v.startsWith("f:") ? v.slice(2) : "",
                      lugarUuid: v.startsWith("l:") ? v.slice(2) : "",
                    }));
                  }}
                >
                  <option value="">Sin finca ni lugar</option>
                  <optgroup label="Fincas">
                    {fincas.map((f) => (
                      <option key={f.uuid} value={`f:${f.uuid}`}>
                        {f.nombre}
                      </option>
                    ))}
                  </optgroup>
                  {candidatos.lugares?.length > 0 && (
                    <optgroup label="Lugares">
                      {candidatos.lugares.map((l) => (
                        <option key={l.uuid} value={`l:${l.uuid}`}>
                          {l.nombre}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              {campo("fecha", "Fecha", { type: "date", required: true })}
              {campo("hora", "Hora", { type: "time" })}
              {campo("duracion", "Duración (ej. 2 horas)")}
              {campo("capacitadorNombre", "Capacitador (quien dicta y firma)", { required: true })}
              {campo("entidad", "Entidad")}
              {campo("competencias", "Competencias")}
              <div className="col-md-4">
                <label className="form-label small fw-medium mb-1">
                  Frecuencia
                </label>
                <div className="input-group input-group-sm">
                  <span className="input-group-text rounded-start-3">Cada</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    className="form-control"
                    placeholder="Única vez"
                    value={form.frecuenciaCada}
                    onChange={setCampo("frecuenciaCada")}
                  />
                  <select
                    className="form-select rounded-end-3"
                    value={form.frecuenciaUnidad}
                    onChange={setCampo("frecuenciaUnidad")}
                  >
                    <option value="DIAS">días</option>
                    <option value="SEMANAS">semanas</option>
                    <option value="MESES">meses</option>
                  </select>
                </div>
                <div className="form-text small">
                  Vacío = única vez. Al cerrarla se programa sola la siguiente.
                </div>
              </div>
              {campo("dirigidaA", "Dirigida a (puestos de trabajo)")}
              {campo("objetivos", "Objetivos", { col: "col-md-6", area: true })}
              {campo("temasTratados", "Temas tratados", {
                col: "col-md-6",
                area: true,
              })}
            </div>

            <div className="mb-3">
              <label className="form-label small fw-medium mb-1">
                Invitados
              </label>
              <TagPicker
                items={opcionesInvitados}
                selected={form.invitados}
                onChange={(invitados) => setForm((f) => ({ ...f, invitados }))}
                placeholder="Buscar usuario o colaborador..."
              />
              <div className="form-text small">
                Los usuarios marcan su asistencia en App Finca. Invitar
                colaboradores sin usuario es opcional: el capacitador o
                cualquier usuario invitado puede registrar con el rostro a
                cualquier colaborador enrolado (invitado o no; si no lo estaba,
                se agrega).
              </div>
            </div>

            <div className="mb-3">
              <div className="d-flex align-items-center mb-1">
                <label className="form-label small fw-medium mb-0">
                  Enlaces de estudio o multimedia
                </label>
                <button
                  type="button"
                  className="btn btn-link btn-sm ms-auto"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      enlaces: [...f.enlaces, { titulo: "", url: "" }],
                    }))
                  }
                >
                  <FiPlus /> Agregar enlace
                </button>
              </div>
              {form.enlaces.map((x, i) => (
                <div key={i} className="d-flex gap-2 mb-1">
                  <input
                    className="form-control form-control-sm rounded-3"
                    style={{ maxWidth: 220 }}
                    placeholder="Título"
                    value={x.titulo || ""}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        enlaces: f.enlaces.map((y, j) =>
                          j === i ? { ...y, titulo: e.target.value } : y,
                        ),
                      }))
                    }
                  />
                  <input
                    type="url"
                    className="form-control form-control-sm rounded-3"
                    placeholder="https://..."
                    value={x.url}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        enlaces: f.enlaces.map((y, j) =>
                          j === i ? { ...y, url: e.target.value } : y,
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-danger"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        enlaces: f.enlaces.filter((_, j) => j !== i),
                      }))
                    }
                  >
                    <FiTrash2 />
                  </button>
                </div>
              ))}
            </div>

            <div className="mb-3">
              <div className="d-flex align-items-center mb-1">
                <label className="form-label small fw-medium mb-0">
                  Preguntas (opcional: para marcar hay que responderlas)
                </label>
                {!form.bloqueaPreguntas && (
                  <button
                    type="button"
                    className="btn btn-link btn-sm ms-auto"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        preguntas: [
                          ...f.preguntas,
                          { texto: "", tipo: "ABIERTA", opcionesTexto: "" },
                        ],
                      }))
                    }
                  >
                    <FiPlus /> Agregar pregunta
                  </button>
                )}
              </div>
              {form.bloqueaPreguntas && (
                <div className="small text-secondary mb-1">
                  Ya hay asistentes con respuestas: las preguntas no se pueden
                  cambiar.
                </div>
              )}
              {form.preguntas.map((p, i) => (
                <div key={i} className="border rounded-3 p-2 mb-2">
                  <div className="d-flex gap-2">
                    <input
                      className="form-control form-control-sm rounded-3"
                      placeholder={`Pregunta ${i + 1}`}
                      disabled={form.bloqueaPreguntas}
                      value={p.texto}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          preguntas: f.preguntas.map((y, j) =>
                            j === i ? { ...y, texto: e.target.value } : y,
                          ),
                        }))
                      }
                    />
                    <select
                      className="form-select form-select-sm rounded-3"
                      style={{ maxWidth: 190 }}
                      disabled={form.bloqueaPreguntas}
                      value={p.tipo}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          preguntas: f.preguntas.map((y, j) =>
                            j === i ? { ...y, tipo: e.target.value } : y,
                          ),
                        }))
                      }
                    >
                      <option value="ABIERTA">Respuesta abierta</option>
                      <option value="OPCIONES">Opciones</option>
                    </select>
                    {!form.bloqueaPreguntas && (
                      <button
                        type="button"
                        className="btn btn-link btn-sm text-danger"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            preguntas: f.preguntas.filter((_, j) => j !== i),
                          }))
                        }
                      >
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                  {p.tipo === "OPCIONES" && (
                    <>
                      <textarea
                        className="form-control form-control-sm rounded-3 mt-1"
                        rows={3}
                        placeholder="Una opción por línea (mínimo 2)"
                        disabled={form.bloqueaPreguntas}
                        value={p.opcionesTexto}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            preguntas: f.preguntas.map((y, j) =>
                              j === i
                                ? { ...y, opcionesTexto: e.target.value }
                                : y,
                            ),
                          }))
                        }
                      />
                      <div className="d-flex align-items-center gap-2 mt-1">
                        <span className="small text-secondary text-nowrap">
                          Respuesta correcta
                        </span>
                        <select
                          className="form-select form-select-sm rounded-3"
                          style={{ maxWidth: 280 }}
                          disabled={form.bloqueaPreguntas}
                          value={p.respuestaCorrecta || ""}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              preguntas: f.preguntas.map((y, j) =>
                                j === i
                                  ? { ...y, respuestaCorrecta: e.target.value }
                                  : y,
                              ),
                            }))
                          }
                        >
                          <option value="">Sin calificar</option>
                          {(p.opcionesTexto || "")
                            .split("\n")
                            .map((o) => o.trim())
                            .filter(Boolean)
                            .map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                        </select>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>

            {form.error && (
              <div className="alert alert-danger py-2 small">{form.error}</div>
            )}
            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3"
                onClick={() => setForm(null)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-brand btn-sm rounded-3"
                disabled={form.guardando}
              >
                {form.guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {detalle && (
        <ModalShell
          title={`Capacitación — ${detalle.tema}`}
          onClose={() => setDetalle(null)}
          size="xl"
        >
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            <span
              className={`badge rounded-pill ${ESTADOS[detalle.estado]?.[1]}`}
            >
              {ESTADOS[detalle.estado]?.[0]}
            </span>
            <span className="small text-secondary">
              {fechaCorta(detalle.fecha)} {detalle.hora || ""} ·{" "}
              {detalle.finca?.nombre || detalle.lugar?.nombre || "Sin finca"} ·
              Programó {detalle.creador?.nombre || "—"} ·{" "}
              {detalle.frecuenciaTexto}
              {detalle.proximaFecha
                ? ` (siguiente: ${fechaCorta(detalle.proximaFecha)})`
                : ""}
            </span>
            <button
              type="button"
              className="btn btn-outline-success btn-sm rounded-3 ms-auto d-flex align-items-center gap-1"
              onClick={() => descargar(detalle)}
            >
              <FiDownload /> Descargar registro (PDF)
            </button>
          </div>
          {detalle.enlaces?.length > 0 && (
            <div className="mb-3 small">
              {detalle.enlaces.map((x, i) => (
                <div key={i}>
                  <FiLink className="me-1" />
                  <a href={x.url} target="_blank" rel="noreferrer">
                    {x.titulo || x.url}
                  </a>
                </div>
              ))}
            </div>
          )}
          <div className="table-responsive">
            <table className="table table-sm align-middle small">
              <thead>
                <tr className="text-secondary">
                  <th>Nombre</th>
                  <th>Cédula</th>
                  <th>Cargo / Finca</th>
                  <th>Tipo</th>
                  <th>Invitación</th>
                  <th>Asistencia</th>
                  {detalle.preguntas?.some((p) => p.califica) && (
                    <th className="text-center">Calificación</th>
                  )}
                  {detalle.preguntas?.length > 0 && <th>Respuestas</th>}
                </tr>
              </thead>
              <tbody>
                {(detalle.invitados || []).map((i) => (
                  <tr key={i.uuid}>
                    <td className="fw-semibold">{i.nombre}</td>
                    <td>{i.documento || "—"}</td>
                    <td>
                      {[i.cargo, i.fincaNombre].filter(Boolean).join(" / ") ||
                        "—"}
                    </td>
                    <td>{i.tipo === "USUARIO" ? "Usuario" : "Colaborador"}</td>
                    <td>
                      {i.respuesta === "ACEPTADA" ? (
                        <span className="badge rounded-pill text-bg-success">Aceptó</span>
                      ) : i.respuesta === "RECHAZADA" ? (
                        <span className="badge rounded-pill text-bg-danger">Rechazó</span>
                      ) : i.tipo === "USUARIO" ? (
                        <span className="text-secondary small">Sin responder</span>
                      ) : null}
                    </td>
                    <td>
                      {i.asistioEn ? (
                        <span className="text-success">
                          {i.metodo === "BIOMETRICO" ? "Biométrico" : "App"} ·{" "}
                          {new Date(i.asistioEn).toLocaleString("es-CO", {
                            timeZone: "America/Bogota",
                          })}
                        </span>
                      ) : (
                        <span className="text-secondary">Pendiente</span>
                      )}
                    </td>
                    {detalle.preguntas?.some((p) => p.califica) && (
                      <td className="text-center fw-semibold">
                        {i.calificacion
                          ? `${i.calificacion.aciertos}/${i.calificacion.total} · ${i.calificacion.porcentaje}%`
                          : "—"}
                      </td>
                    )}
                    {detalle.preguntas?.length > 0 && (
                      <td>
                        {(i.respuestas || []).map((r, k) => (
                          <div key={k}>
                            <span className="text-secondary">{r.pregunta}</span>{" "}
                            {r.respuesta}
                            {r.correcta === true && (
                              <span className="text-success ms-1">✓</span>
                            )}
                            {r.correcta === false && (
                              <span className="text-danger ms-1">✗</span>
                            )}
                          </div>
                        ))}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ModalShell>
      )}
    </div>
  );
}
