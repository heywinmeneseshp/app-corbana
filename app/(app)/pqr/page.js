"use client";

import { useEffect, useState } from "react";
import { FiMessageSquare, FiPaperclip, FiPlus, FiSend, FiX } from "react-icons/fi";
import { apiFetch, apiFetchFormData } from "@/lib/api";
import { VisorArchivos } from "@/components/incidentes/comunes";
import InfoModulo from "@/components/InfoModulo";
import ModalShell from "@/components/ModalShell";
import { useAbrirDesdeNotificacion } from "@/lib/abrirDesdeNotificacion";

// PQR: todos los usuarios envían peticiones, quejas, reclamos y sugerencias y ven las suyas.
// Quien tiene el permiso «Ver y responder todas las PQR» ve todas, responde y cambia el estado.
const TIPOS = [
  { id: "PETICION", label: "Petición" },
  { id: "QUEJA", label: "Queja" },
  { id: "RECLAMO", label: "Reclamo" },
  { id: "SUGERENCIA", label: "Sugerencia" },
];
const ESTADOS = [
  { id: "ABIERTA", label: "Abierta", color: "#b45309", fondo: "#fef3c7" },
  { id: "EN_PROCESO", label: "En proceso", color: "#1d4ed8", fondo: "#dbeafe" },
  { id: "CERRADA", label: "Cerrada", color: "#15803d", fondo: "#dcfce7" },
];
const tipoTexto = (t) => TIPOS.find((x) => x.id === t)?.label || t;
const estadoDe = (e) => ESTADOS.find((x) => x.id === e) || ESTADOS[0];
const fechaHora = (f) => (f ? new Date(f).toLocaleString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const fecha = (f) => (f ? new Date(f).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }) : "");

const ACEPTA = "image/*,.pdf,.doc,.docx,.xls,.xlsx";
const MAX_ARCHIVOS = 5;
const MAX_MB = 10;

// Arma el FormData con los campos y los soportes (hasta 5).
function formulario(campos, archivos) {
  const fd = new FormData();
  Object.entries(campos).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && fd.append(k, v));
  archivos.forEach((a) => fd.append("soportes", a));
  return fd;
}

// Selector de soportes con la lista de los elegidos.
function ElegirSoportes({ archivos, setArchivos }) {
  function elegir(e) {
    const elegidos = Array.from(e.target.files || []);
    e.target.value = "";
    const pesados = elegidos.filter((a) => a.size > MAX_MB * 1024 * 1024);
    const todos = [...archivos, ...elegidos.filter((a) => !pesados.includes(a))];
    const avisos = [
      pesados.length > 0 && `Pesan más de ${MAX_MB} MB y no se agregan: ${pesados.map((a) => a.name).join(", ")}.`,
      todos.length > MAX_ARCHIVOS && `Se adjuntan máximo ${MAX_ARCHIVOS} archivos por envío.`,
    ].filter(Boolean);
    if (avisos.length) alert(avisos.join("\n"));
    setArchivos(todos.slice(0, MAX_ARCHIVOS));
  }
  return (
    <div>
      <label className="btn btn-outline-secondary btn-sm rounded-1 d-inline-flex align-items-center gap-1 mb-0">
        <FiPaperclip /> Adjuntar soportes
        <input type="file" multiple accept={ACEPTA} hidden onChange={elegir} />
      </label>
      <span className="small text-secondary ms-2">Hasta {MAX_ARCHIVOS} archivos de {MAX_MB} MB: fotos, PDF, Word o Excel.</span>
      {archivos.length > 0 && (
        <div className="d-flex flex-wrap gap-1 mt-1">
          {archivos.map((a, i) => (
            <span key={`${a.name}-${i}`} className="badge rounded-1 fw-normal text-dark border d-inline-flex align-items-center gap-1" style={{ background: "#f8fafc" }}>
              {a.name}
              <FiX role="button" aria-label={`Quitar ${a.name}`} onClick={() => setArchivos(archivos.filter((_, j) => j !== i))} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// Soportes guardados: al hacer clic se ven a pantalla completa, sin salir de la página.
function VerSoportes({ lista }) {
  const [visor, setVisor] = useState(null); // posición del archivo abierto
  if (!lista?.length) return null;
  return (
    <div className="d-flex flex-wrap gap-1 mt-1">
      {lista.map((s, i) => (
        <button key={s.uuid} type="button" className="btn btn-link btn-sm p-0 px-1 rounded-1 border text-decoration-none d-inline-flex align-items-center gap-1" style={{ fontSize: "0.75rem", background: "#fff" }} onClick={() => setVisor(i)}>
          <FiPaperclip /> {s.nombre || "Soporte"}
        </button>
      ))}
      {visor !== null && <VisorArchivos lista={lista} inicio={visor} ruta="/pqr/soportes" onClose={() => setVisor(null)} />}
    </div>
  );
}

function Estado({ estado }) {
  const e = estadoDe(estado);
  return (
    <span className="badge rounded-1 fw-medium" style={{ background: e.fondo, color: e.color }}>
      {e.label}
    </span>
  );
}

export default function PqrPage() {
  const [vista, setVista] = useState("mias");
  const [esGestor, setEsGestor] = useState(false);
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [filtros, setFiltros] = useState({ estado: "", tipo: "", buscar: "" });
  const [nueva, setNueva] = useState(null);
  const [abierta, setAbierta] = useState(null); // uuid
  const [aviso, setAviso] = useState(""); // la PQR se creó pero fallaron sus archivos

  async function cargar() {
    setCargando(true);
    setError("");
    try {
      const q = new URLSearchParams({ vista });
      if (filtros.estado) q.set("estado", filtros.estado);
      if (filtros.tipo) q.set("tipo", filtros.tipo);
      if (filtros.buscar.trim()) q.set("buscar", filtros.buscar.trim());
      const r = await apiFetch(`/pqr?${q}`);
      setLista(r.items || []);
      setEsGestor(!!r.esGestor);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }
  useEffect(() => {
    const t = setTimeout(cargar, filtros.buscar ? 300 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista, filtros.estado, filtros.tipo, filtros.buscar]);

  useAbrirDesdeNotificacion((uuid) => setAbierta(uuid));

  const hayFiltros = filtros.estado || filtros.tipo || filtros.buscar;

  return (
    <div className="px-2 px-md-3 py-2">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <FiMessageSquare /> PQR <InfoModulo titulo="PQR" />
          </h1>
          <p className="text-secondary mb-0">Peticiones, quejas, reclamos y sugerencias.</p>
        </div>
        <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" onClick={() => setNueva({ tipo: "PETICION", asunto: "", descripcion: "" })}>
          <FiPlus /> Nueva PQR
        </button>
      </div>

      {esGestor && (
        <ul className="nav nav-tabs mb-3 small">
          {[
            ["mias", "Mis PQR"],
            ["todas", "Todas las PQR"],
          ].map(([id, label]) => (
            <li key={id} className="nav-item">
              <button type="button" className={`nav-link ${vista === id ? "active fw-medium" : "text-secondary"}`} onClick={() => setVista(id)}>
                {label}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="card border-0 shadow-sm rounded-3 p-2 mb-2">
        <div className="row g-2 align-items-end">
          <div className="col-12 col-md-5">
            <label className="form-label small mb-1">Buscar</label>
            <input className="form-control form-control-sm" placeholder="Asunto o descripción" value={filtros.buscar} onChange={(e) => setFiltros({ ...filtros, buscar: e.target.value })} />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small mb-1">Tipo</label>
            <select className="form-select form-select-sm" value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
              <option value="">Todos</option>
              {TIPOS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small mb-1">Estado</label>
            <select className="form-select form-select-sm" value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
              <option value="">Todos</option>
              {ESTADOS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          {hayFiltros && (
            <div className="col-12 col-md-1">
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 w-100 d-flex align-items-center justify-content-center gap-1" onClick={() => setFiltros({ estado: "", tipo: "", buscar: "" })} title="Quitar los filtros">
                <FiX /> Limpiar
              </button>
            </div>
          )}
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="card border-0 shadow-sm rounded-3">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 tabla-compacta">
            <thead className="table-light small text-secondary">
              <tr>
                <th className="fw-medium">N.°</th>
                <th className="fw-medium">Fecha</th>
                <th className="fw-medium">Tipo</th>
                <th className="fw-medium">Asunto</th>
                {vista === "todas" && <th className="fw-medium">Enviada por</th>}
                <th className="fw-medium text-center">Respuestas</th>
                <th className="fw-medium text-center">Estado</th>
              </tr>
            </thead>
            <tbody>
              {!cargando && lista.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-secondary small py-3">
                    {hayFiltros ? "Ninguna PQR coincide con los filtros." : vista === "todas" ? "No hay PQR." : "Aún no has enviado PQR. Usa «Nueva PQR»."}
                  </td>
                </tr>
              )}
              {lista.map((p) => (
                <tr key={p.uuid} role="button" title="Ver la PQR" onClick={() => setAbierta(p.uuid)}>
                  <td className="fw-medium">{p.numero}</td>
                  <td className="small text-nowrap">{fecha(p.creadaEn)}</td>
                  <td className="small">{tipoTexto(p.tipo)}</td>
                  <td className="small">{p.asunto}</td>
                  {vista === "todas" && <td className="small">{p.usuario?.nombre || "—"}</td>}
                  <td className="text-center small">{p.cantidadRespuestas || 0}</td>
                  <td className="text-center">
                    <Estado estado={p.estado} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {nueva && (
        <NuevaPqr
          form={nueva}
          setForm={setNueva}
          onClose={() => setNueva(null)}
          onCreada={(p) => {
            setNueva(null);
            cargar();
            setAbierta(p.uuid);
            setAviso(p.avisoSoportes || "");
          }}
        />
      )}
      {abierta && <DetallePqr uuid={abierta} aviso={aviso} esGestor={esGestor} onClose={() => { setAbierta(null); setAviso(""); }} onCambio={cargar} />}
    </div>
  );
}

function NuevaPqr({ form, setForm, onClose, onCreada }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [archivos, setArchivos] = useState([]);
  async function enviar(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      onCreada(await apiFetchFormData("/pqr", formulario(form, archivos)));
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <ModalShell title="Nueva PQR" onClose={onClose} width="40rem">
      <form className="p-3" onSubmit={enviar}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <label className="form-label small fw-medium mb-1" htmlFor="pqr-tipo">Tipo</label>
        <select id="pqr-tipo" className="form-select form-select-sm mb-3" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
          {TIPOS.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
        <label className="form-label small fw-medium mb-1">Asunto</label>
        <input className="form-control form-control-sm mb-3" required minLength={3} maxLength={200} value={form.asunto} onChange={(e) => setForm({ ...form, asunto: e.target.value })} placeholder="Resumen en pocas palabras" />
        <label className="form-label small fw-medium mb-1">Descripción</label>
        <textarea className="form-control form-control-sm" required minLength={3} maxLength={5000} rows={6} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Cuéntanos con detalle" />
        <div className="mt-2"><ElegirSoportes archivos={archivos} setArchivos={setArchivos} /></div>
        <div className="small text-secondary mt-1">Te avisaremos en la campana y por correo cuando haya respuesta.</div>
        <div className="d-flex gap-2 justify-content-end mt-3 pt-2 border-top">
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={guardando}>
            <FiSend /> {guardando ? "Enviando..." : "Enviar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function DetallePqr({ uuid, aviso, esGestor, onClose, onCambio }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [estado, setEstado] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [archivos, setArchivos] = useState([]);

  useEffect(() => {
    apiFetch(`/pqr/${uuid}`)
      .then((d) => {
        setP(d);
        setEstado(d.estado);
      })
      .catch((e) => setError(e.message));
  }, [uuid]);

  async function enviar(e) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      const body = { mensaje };
      if (esGestor && estado && estado !== p.estado) body.estado = estado;
      const d = await apiFetchFormData(`/pqr/${uuid}/mensajes`, formulario(body, archivos));
      setP(d);
      setEstado(d.estado);
      setMensaje("");
      setArchivos([]);
      onCambio();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const cerrada = p?.estado === "CERRADA";
  const puedeEscribir = p && (!cerrada || esGestor);
  const cambiaEstado = esGestor && p && estado !== p.estado;

  return (
    <ModalShell title={p ? `PQR N.° ${p.numero} · ${tipoTexto(p.tipo)}` : "PQR"} onClose={onClose} width="44rem">
      <div className="p-3">
        {aviso && <div className="alert alert-warning py-2 small">{aviso}</div>}
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {!p ? (
          !error && <div className="text-secondary small">Cargando...</div>
        ) : (
          <>
            <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
              <div>
                <div className="fw-semibold">{p.asunto}</div>
                <div className="small text-secondary">
                  {p.usuario?.nombre} · {fechaHora(p.creadaEn)}
                </div>
              </div>
              <Estado estado={p.estado} />
            </div>
            <div className="border rounded-2 p-2 small mb-3" style={{ whiteSpace: "pre-wrap", background: "#f9fafb" }}>
              {p.descripcion}
              <VerSoportes lista={p.soportes} />
            </div>

            <div className="small fw-semibold mb-2" style={{ color: "#166534" }}>Conversación</div>
            {p.mensajes.length === 0 && <div className="small text-secondary mb-3">Aún no hay respuestas.</div>}
            <div className="d-flex flex-column gap-2 mb-3">
              {p.mensajes.map((m) => (
                <div
                  key={m.uuid}
                  className={`rounded-2 p-2 small ${m.esRespuesta ? "align-self-start" : "align-self-end"}`}
                  style={{ maxWidth: "85%", background: m.esRespuesta ? "#dcfce7" : "#f1f5f9", borderLeft: m.esRespuesta ? "3px solid #166534" : "3px solid #94a3b8" }}
                >
                  <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                    {m.esRespuesta ? "Respuesta · " : ""}
                    {m.usuario} · {fechaHora(m.fecha)}
                  </div>
                  {m.mensaje && <div style={{ whiteSpace: "pre-wrap" }}>{m.mensaje}</div>}
                  <VerSoportes lista={m.soportes} />
                </div>
              ))}
            </div>

            {puedeEscribir ? (
              <form onSubmit={enviar} className="border-top pt-2">
                <textarea
                  className="form-control form-control-sm mb-2"
                  rows={3}
                  maxLength={5000}
                  value={mensaje}
                  onChange={(e) => setMensaje(e.target.value)}
                  placeholder={esGestor ? "Escribe la respuesta" : "Agrega más información"}
                />
                <div className="mb-2"><ElegirSoportes archivos={archivos} setArchivos={setArchivos} /></div>
                <div className="d-flex flex-wrap gap-2 justify-content-end align-items-center">
                  {esGestor && (
                    <div className="d-flex align-items-center gap-2 me-auto">
                      <label className="small text-secondary mb-0">Estado</label>
                      <select className="form-select form-select-sm" style={{ width: "auto" }} value={estado} onChange={(e) => setEstado(e.target.value)}>
                        {ESTADOS.map((e) => (
                          <option key={e.id} value={e.id}>{e.label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button type="submit" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={enviando || (!mensaje.trim() && !cambiaEstado && !archivos.length)}>
                    <FiSend /> {enviando ? "Enviando..." : esGestor ? (mensaje.trim() || archivos.length ? "Responder" : "Cambiar estado") : "Enviar"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="small text-secondary border-top pt-2">Esta PQR está cerrada{p.cerradaEn ? ` desde el ${fecha(p.cerradaEn)}` : ""}.</div>
            )}
          </>
        )}
      </div>
    </ModalShell>
  );
}
