"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FiClock, FiLock, FiMessageSquare, FiPaperclip, FiPlus, FiRefreshCw, FiSearch, FiSend, FiUsers, FiX } from "react-icons/fi";
import { apiFetch, apiFetchFormData } from "@/lib/api";
import { VisorArchivos } from "@/components/incidentes/comunes";
import InfoModulo from "@/components/InfoModulo";
import ModalShell from "@/components/ModalShell";
import { useAbrirDesdeNotificacion } from "@/lib/abrirDesdeNotificacion";

// PQRS (igual que en Logística): todos envían y ven las suyas y las que tienen en copia. Quien gestiona las PQRS ve todas,
// responde y cambia el estado. Turnos: quien la envió y los usuarios en copia esperan la respuesta de quien gestiona;
// mientras esperan, el autor del último mensaje puede complementarlo. Cerrada: nadie escribe.
const TIPOS = [
  { id: "PETICION", label: "Petición", ayuda: "Solicitar algo: información, un trámite o un servicio." },
  { id: "QUEJA", label: "Queja", ayuda: "Inconformidad con la atención o el trato de alguien." },
  { id: "RECLAMO", label: "Reclamo", ayuda: "Algo que salió mal y debe corregirse." },
  { id: "SUGERENCIA", label: "Sugerencia", ayuda: "Una idea para mejorar." },
];
const ESTADOS = [
  { id: "ABIERTA", label: "Abierta", color: "#b45309", fondo: "#fef3c7" },
  { id: "EN_PROCESO", label: "En proceso", color: "#1d4ed8", fondo: "#dbeafe" },
  { id: "CERRADA", label: "Cerrada", color: "#475569", fondo: "#e2e8f0" },
];
const ROL = { SOLICITANTE: "Solicitante", COPIA: "En copia", GESTION: "Gestión" };
const tipoTexto = (t) => TIPOS.find((x) => x.id === t)?.label || t;
const estadoDe = (e) => ESTADOS.find((x) => x.id === e) || ESTADOS[0];
const fechaHora = (f) => (f ? new Date(f).toLocaleString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
// Fecha corta para la lista: hace 5 min, ayer, 12/12/26.
function hace(f) {
  if (!f) return "";
  const min = Math.round((Date.now() - new Date(f)) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  if (min < 24 * 60) return `hace ${Math.round(min / 60)} h`;
  if (min < 48 * 60) return "ayer";
  return new Date(f).toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "2-digit" });
}
const iniciales = (n) => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("");

const ACEPTA = "image/*,.pdf,.doc,.docx,.xls,.xlsx";
const MAX_ARCHIVOS = 5;
const MAX_MB = 10;
const EVENTO_NOVEDADES_PQR = "pqr-novedades"; // avisa al menú que cambió el número de PQRS con novedades

function formulario(campos, archivos) {
  const fd = new FormData();
  Object.entries(campos).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && fd.append(k, v));
  archivos.forEach((a) => fd.append("soportes", a));
  return fd;
}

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
    <div className="d-flex flex-wrap align-items-center gap-1">
      <label className="btn btn-outline-secondary btn-sm rounded-1 d-inline-flex align-items-center gap-1 mb-0" title={`Hasta ${MAX_ARCHIVOS} archivos de ${MAX_MB} MB: fotos, PDF, Word o Excel`}>
        <FiPaperclip /> Adjuntar
        <input type="file" multiple accept={ACEPTA} hidden onChange={elegir} />
      </label>
      {archivos.map((a, i) => (
        <span key={`${a.name}-${i}`} className="badge rounded-1 fw-normal text-dark border d-inline-flex align-items-center gap-1" style={{ background: "#f8fafc" }}>
          {a.name}
          <FiX role="button" aria-label={`Quitar ${a.name}`} onClick={() => setArchivos(archivos.filter((_, j) => j !== i))} />
        </span>
      ))}
    </div>
  );
}

function VerSoportes({ lista }) {
  const [visor, setVisor] = useState(null);
  if (!lista?.length) return null;
  return (
    <div className="d-flex flex-wrap gap-1 mt-2">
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
  return <span className="badge rounded-1 fw-medium" style={{ background: e.fondo, color: e.color }}>{e.label}</span>;
}

// Usuarios en copia: se buscan en una lista dinámica y quedan como etiquetas verde oscuro.
// `fijos`: los que ya no se pueden quitar (hubo un mensaje después de ponerlos en copia).
function Copias({ usuarios, value, onChange, editable = true, fijos = [], nombres = {} }) {
  const [texto, setTexto] = useState("");
  const etiqueta = (u) => (u.usuario ? `${u.nombre} (${u.usuario})` : u.nombre);
  const disponibles = usuarios.filter((u) => !value.includes(u.uuid));
  const nombreDe = (uuid) => usuarios.find((u) => u.uuid === uuid)?.nombre || nombres[uuid] || "Usuario";
  function agregar(t) {
    const u = disponibles.find((x) => etiqueta(x).toLowerCase() === t.trim().toLowerCase());
    if (!u) return false;
    onChange([...value, u.uuid]);
    setTexto("");
    return true;
  }
  return (
    <div className="d-flex flex-wrap align-items-center gap-1">
      {editable && (
        <>
          <input
            className="form-control form-control-sm"
            style={{ maxWidth: 260 }}
            list="pqr-usuarios"
            autoComplete="off"
            placeholder="Escribe un nombre y elígelo"
            value={texto}
            onChange={(e) => agregar(e.target.value) || setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              const t = texto.trim().toLowerCase();
              const hallados = t ? disponibles.filter((u) => etiqueta(u).toLowerCase().includes(t)) : [];
              if (hallados.length === 1) agregar(etiqueta(hallados[0]));
            }}
            onBlur={() => setTexto("")}
          />
          <datalist id="pqr-usuarios">
            {disponibles.map((u) => <option key={u.uuid} value={etiqueta(u)} />)}
          </datalist>
        </>
      )}
      {value.map((uuid) => (
        <span key={uuid} className="badge rounded-1 fw-normal d-inline-flex align-items-center gap-1" style={{ background: "#166534", color: "#fff" }}>
          {nombreDe(uuid)}
          {editable && !fijos.includes(uuid) && (
            <button type="button" className="btn btn-link btn-sm p-0 text-white lh-1" aria-label={`Quitar ${nombreDe(uuid)}`} onClick={() => onChange(value.filter((x) => x !== uuid))}><FiX /></button>
          )}
        </span>
      ))}
      {!editable && !value.length && <span className="small text-secondary">Nadie</span>}
    </div>
  );
}

function Evento({ nombre, rol, fecha, texto, soportes }) {
  const g = rol === "GESTION";
  return (
    <div className="d-flex gap-2 mb-3">
      <div className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0" style={{ width: 36, height: 36, fontSize: "0.75rem", background: g ? "#d8f3e3" : "#dbe7ff", color: g ? "#146c43" : "#1d4ed8" }}>
        {iniciales(nombre)}
      </div>
      <div className="flex-grow-1 border rounded-1 bg-white" style={{ minWidth: 0, borderColor: g ? "#cfead9" : undefined }}>
        <div className="d-flex align-items-center gap-2 px-2 py-1 small text-secondary border-bottom" style={{ background: g ? "#f3fbf6" : "#f8f9fa" }}>
          <span className="fw-medium text-dark">{nombre}</span>
          <span className="border rounded-1 px-1" style={{ fontSize: "0.7rem", color: g ? "#146c43" : "#1d4ed8", borderColor: g ? "#a6dcbc" : "#c9dafc" }}>{ROL[rol]}</span>
          <span className="ms-auto">{fechaHora(fecha)}</span>
        </div>
        <div className="px-2 py-2 small" style={{ whiteSpace: "pre-wrap" }}>
          {texto}
          <VerSoportes lista={soportes} />
        </div>
      </div>
    </div>
  );
}

export default function PqrPage() {
  const [vista, setVista] = useState("todas");
  const [esGestor, setEsGestor] = useState(false);
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [estado, setEstado] = useState("");
  const [tipo, setTipo] = useState("");
  const [buscar, setBuscar] = useState("");
  const [usuarios, setUsuarios] = useState([]);
  const [nueva, setNueva] = useState(null);
  const [abierta, setAbierta] = useState(null); // uuid
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    apiFetch("/pqr/usuarios").then(setUsuarios).catch(() => setUsuarios([]));
  }, []);

  async function cargar() {
    setCargando(true);
    setError("");
    try {
      const q = new URLSearchParams({ vista });
      if (tipo) q.set("tipo", tipo);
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
    const t = setTimeout(cargar, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vista, tipo]);

  useAbrirDesdeNotificacion((uuid) => setAbierta(uuid));
  const avisarMenu = () => window.dispatchEvent(new Event(EVENTO_NOVEDADES_PQR));

  // Estado y búsqueda se filtran en pantalla para mostrar el conteo de cada estado.
  const conteo = useMemo(() => {
    const c = { "": lista.length, nuevas: 0 };
    lista.forEach((p) => {
      c[p.estado] = (c[p.estado] || 0) + 1;
      if (p.nueva) c.nuevas += 1;
    });
    return c;
  }, [lista]);
  const filas = useMemo(() => {
    const t = buscar.trim().toLowerCase();
    return lista.filter((p) => (!estado || p.estado === estado) && (!t || `${p.numero} ${p.asunto} ${p.usuario?.nombre || ""}`.toLowerCase().includes(t)));
  }, [lista, estado, buscar]);

  return (
    <div className="px-2 px-md-3 py-2">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <FiMessageSquare /> PQRS <InfoModulo titulo="PQRS" />
          </h1>
          <p className="text-secondary mb-0">Peticiones, quejas, reclamos y sugerencias.</p>
        </div>
        <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" onClick={() => setNueva({ tipo: "", asunto: "", descripcion: "", copias: [] })}>
          <FiPlus /> Nueva PQRS
        </button>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className={`pqr-bandeja card border-0 shadow-sm rounded-3 overflow-hidden ${abierta ? "con-detalle" : ""}`}>
        <style>{`
          .pqr-bandeja { display: grid; grid-template-columns: 24rem minmax(0, 1fr); height: calc(100vh - 210px); min-height: 30rem; }
          .pqr-izq { display: flex; flex-direction: column; border-right: 1px solid #e5e7eb; min-height: 0; }
          .pqr-lista { flex: 1; overflow-y: auto; }
          .pqr-item { padding: .7rem .9rem; border-bottom: 1px solid #f1f5f9; border-left: 3px solid transparent; cursor: pointer; }
          .pqr-item:hover { background: #f4fbf7; }
          .pqr-item.activa { background: #e8f6ee; border-left-color: #166534; }
          .pqr-item.nueva .pqr-asunto { font-weight: 700; }
          .pqr-punto { display: inline-block; width: .45rem; height: .45rem; border-radius: 50%; background: #dc3545; vertical-align: middle; }
          .pqr-der { display: flex; flex-direction: column; min-height: 0; }
          .pqr-hilo { flex: 1; overflow-y: auto; padding: 1rem; background: #fafbfc; }
          .pqr-volver { display: none; }
          @media (max-width: 900px) {
            .pqr-bandeja { grid-template-columns: 1fr; height: auto; }
            .pqr-bandeja.con-detalle .pqr-izq { display: none; }
            .pqr-bandeja:not(.con-detalle) .pqr-der { display: none; }
            .pqr-izq { border-right: 0; }
            .pqr-volver { display: inline-block; }
          }
        `}</style>

        <div className="pqr-izq">
          <div className="p-2 border-bottom d-flex flex-column gap-2">
            <div className="d-flex gap-1 align-items-center">
              <div className="position-relative flex-grow-1">
                <FiSearch className="position-absolute text-secondary" style={{ left: 8, top: 8 }} size={13} />
                <input className="form-control form-control-sm ps-4" placeholder="Buscar N.°, asunto o persona" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
              </div>
              <button type="button" className="btn btn-link btn-sm text-secondary p-1" onClick={cargar} disabled={cargando} title="Actualizar"><FiRefreshCw /></button>
            </div>
            <div className="d-grid gap-1" style={{ gridTemplateColumns: "repeat(4, 1fr)" }} role="group" aria-label="Estado">
              {[{ id: "", label: "Todas" }, ...ESTADOS].map((e) => (
                <button key={e.id || "todas"} type="button" className={`btn btn-sm rounded-1 px-1 text-nowrap ${estado === e.id ? "btn-success" : "btn-outline-secondary"}`} style={{ fontSize: "0.78rem" }} onClick={() => setEstado(e.id)}>
                  {e.label} <span className="opacity-75" style={{ fontSize: "0.7rem" }}>{conteo[e.id] || 0}</span>
                </button>
              ))}
            </div>
            <div className="d-flex gap-1">
              <select className="form-select form-select-sm" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo">
                <option value="">Todos los tipos</option>
                {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
              {esGestor && (
                <select className="form-select form-select-sm" value={vista} onChange={(e) => setVista(e.target.value)} aria-label="Ver">
                  <option value="todas">De todos</option>
                  <option value="mias">Mis PQRS</option>
                </select>
              )}
            </div>
            {conteo.nuevas > 0 && (
              <div className="small text-secondary"><span className="pqr-punto me-1" />{conteo.nuevas === 1 ? "1 con novedades sin ver" : `${conteo.nuevas} con novedades sin ver`}</div>
            )}
          </div>
          <div className="pqr-lista">
            {cargando ? (
              <div className="text-center text-secondary small py-4">Cargando...</div>
            ) : !filas.length ? (
              <div className="text-center text-secondary small py-4">{lista.length ? "Ninguna PQRS coincide con el filtro." : "Aún no hay PQRS. Usa «Nueva PQRS»."}</div>
            ) : (
              filas.map((p) => (
                <div key={p.uuid} role="button" tabIndex={0} className={`pqr-item ${p.nueva ? "nueva" : ""} ${abierta === p.uuid ? "activa" : ""}`} onClick={() => setAbierta(p.uuid)} onKeyDown={(e) => e.key === "Enter" && setAbierta(p.uuid)}>
                  <div className="d-flex gap-2 small text-secondary">
                    <span>N.° {p.numero}</span>·<span>{tipoTexto(p.tipo)}</span>
                    <span className="ms-auto" title={fechaHora(p.actualizadaEn)}>{hace(p.actualizadaEn)}</span>
                  </div>
                  <div className="pqr-asunto text-truncate my-1 small">{p.nueva && <span className="pqr-punto me-1" />}{p.asunto}</div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="small text-secondary text-truncate me-auto">
                      {p.usuario?.nombre}
                      {p.cantidadAdjuntos > 0 && <> · <FiPaperclip size={10} /> {p.cantidadAdjuntos}</>}
                    </span>
                    <Estado estado={p.estado} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="pqr-der">
          {!abierta ? (
            <div className="d-flex flex-column align-items-center justify-content-center flex-grow-1 text-secondary small p-4 text-center">
              <div className="fw-semibold text-dark mb-1">Selecciona una PQRS</div>
              <div className="mb-3">Elige una de la lista para ver la conversación, o envía una nueva.</div>
            </div>
          ) : (
            <DetallePqr
              key={abierta}
              uuid={abierta}
              aviso={aviso}
              usuarios={usuarios}
              onClose={() => { setAbierta(null); setAviso(""); }}
              onCambio={() => { cargar(); avisarMenu(); }}
            />
          )}
        </div>
      </div>

      {nueva && (
        <NuevaPqr
          form={nueva}
          setForm={setNueva}
          usuarios={usuarios}
          onClose={() => setNueva(null)}
          onCreada={(p) => {
            setNueva(null);
            cargar();
            setAbierta(p.uuid);
            setAviso(p.avisoSoportes || "");
          }}
        />
      )}
    </div>
  );
}

function NuevaPqr({ form, setForm, usuarios, onClose, onCreada }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [archivos, setArchivos] = useState([]);
  async function enviar(e) {
    e.preventDefault();
    if (!form.tipo) return setError("Elige el tipo.");
    setGuardando(true);
    setError("");
    try {
      const { copias, ...campos } = form;
      onCreada(await apiFetchFormData("/pqr", formulario({ ...campos, copias: copias.length ? JSON.stringify(copias) : "" }, archivos)));
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <ModalShell title="Nueva PQR" onClose={onClose} width="44rem">
      <form className="p-3" onSubmit={enviar}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <div className="small fw-semibold mb-1">1. ¿Qué tipo es?</div>
        <div className="row g-2 mb-3" role="radiogroup" aria-label="Tipo">
          {TIPOS.map((t) => (
            <div key={t.id} className="col-6">
              <button
                type="button"
                role="radio"
                aria-checked={form.tipo === t.id}
                className="w-100 text-start border rounded-1 px-2 py-2 bg-white"
                style={form.tipo === t.id ? { borderColor: "#166534", background: "#f0fdf4", boxShadow: "inset 0 0 0 1px #166534" } : {}}
                onClick={() => setForm({ ...form, tipo: t.id })}
              >
                <div className="fw-semibold small">{t.label}</div>
                <div className="text-secondary" style={{ fontSize: "0.75rem" }}>{t.ayuda}</div>
              </button>
            </div>
          ))}
        </div>
        <div className="small fw-semibold mb-1">2. Cuéntanos</div>
        <label className="form-label small text-secondary mb-0">Asunto</label>
        <input className="form-control form-control-sm mb-2" required minLength={3} maxLength={200} value={form.asunto} onChange={(e) => setForm({ ...form, asunto: e.target.value })} placeholder="Resumen en una línea" />
        <div className="d-flex">
          <label className="form-label small text-secondary mb-0 me-auto">Descripción</label>
          <span className="small text-secondary">{form.descripcion.length}/5000</span>
        </div>
        <textarea className="form-control form-control-sm mb-2" required minLength={3} maxLength={5000} rows={5} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Qué pasó, cuándo, dónde y qué esperas que se haga." />
        <ElegirSoportes archivos={archivos} setArchivos={setArchivos} />
        <div className="small fw-semibold mt-3 mb-1">3. ¿Alguien más debe hacerle seguimiento? <span className="fw-normal text-secondary">(opcional)</span></div>
        <Copias usuarios={usuarios} value={form.copias} onChange={(copias) => setForm({ ...form, copias })} />
        <div className="form-text">Los usuarios en copia ven la PQRS y pueden escribir en su turno.</div>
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

function DetallePqr({ uuid, aviso, usuarios, onClose, onCambio }) {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [archivos, setArchivos] = useState([]);
  const [complementando, setComplementando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const fin = useRef(null);

  useEffect(() => {
    apiFetch(`/pqr/${uuid}`)
      .then((d) => {
        setP(d);
        onCambio(); // abrirla quita la novedad
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid]);
  useEffect(() => {
    fin.current?.scrollIntoView({ block: "end" });
  }, [p?.mensajes?.length]);

  async function enviar() {
    if (!mensaje.trim() && !archivos.length) return setError(complementando ? "Escribe el complemento o adjunta un soporte." : "Escribe un mensaje o adjunta un soporte.");
    setEnviando(true);
    setError("");
    try {
      const ruta = complementando ? "complemento" : "mensajes";
      setP(await apiFetchFormData(`/pqr/${uuid}/${ruta}`, formulario({ mensaje }, archivos)));
      setMensaje("");
      setArchivos([]);
      setComplementando(false);
      onCambio();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function cambiarEstado(estado) {
    if (estado === p.estado) return;
    setError("");
    try {
      setP(await apiFetch(`/pqr/${uuid}/mensajes`, { method: "POST", body: JSON.stringify({ estado }) }));
      onCambio();
    } catch (err) {
      setError(err.message);
    }
  }

  async function guardarCopias(lista) {
    setError("");
    try {
      setP(await apiFetch(`/pqr/${uuid}/copias`, { method: "PUT", body: JSON.stringify({ usuarios: lista }) }));
      onCambio();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!p) return <div className="p-3 small text-secondary">{error ? <div className="alert alert-danger py-2">{error}</div> : "Cargando..."}</div>;

  const caja = (placeholder, boton) => (
    <div className="border-top p-2 bg-white">
      <textarea
        className="form-control form-control-sm mb-2"
        rows={3}
        maxLength={5000}
        value={mensaje}
        onChange={(e) => setMensaje(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && enviar()}
      />
      <div className="d-flex flex-wrap align-items-center gap-2">
        <div className="me-auto"><ElegirSoportes archivos={archivos} setArchivos={setArchivos} /></div>
        {complementando && (
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => { setComplementando(false); setMensaje(""); setArchivos([]); }}>Cancelar</button>
        )}
        <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" onClick={enviar} disabled={enviando} title="Ctrl + Enter">
          <FiSend /> {enviando ? "Enviando..." : boton}
        </button>
      </div>
    </div>
  );

  let pie;
  if (p.estado === "CERRADA") {
    pie = (
      <div className="border-top p-2 small text-secondary d-flex align-items-center gap-2" style={{ background: "#fafbfc" }}>
        <FiLock /> La PQRS está cerrada.{p.esGestor ? " Para volver a escribir, cámbiala a «En proceso»." : ""}
      </div>
    );
  } else if (p.puedeEscribir) {
    pie = caja(p.esGestor && !p.esSolicitante ? "Escribe la respuesta…" : "Escribe un mensaje…", "Enviar");
  } else if (complementando) {
    pie = caja("Lo que escribas se agrega a tu último mensaje…", "Agregar");
  } else {
    pie = (
      <div className="border-top p-2 small text-secondary d-flex flex-wrap align-items-center gap-2" style={{ background: "#fafbfc" }}>
        <span className="me-auto"><FiClock className="me-1" />Esperando la respuesta de quien gestiona la PQRS.</span>
        {p.puedeComplementar && (
          <button type="button" className="btn btn-outline-success btn-sm rounded-1" onClick={() => { setComplementando(true); setError(""); }}>Complementar mi último mensaje</button>
        )}
      </div>
    );
  }

  const nombresCopias = Object.fromEntries((p.copias || []).map((c) => [c.uuid, c.nombre]));

  return (
    <>
      <div className="p-3 border-bottom">
        <button type="button" className="btn btn-link btn-sm p-0 mb-2 text-decoration-none pqr-volver" onClick={onClose}>← Volver a la lista</button>
        <div className="d-flex align-items-start gap-2">
          <h2 className="h5 fw-semibold mb-0 me-auto">{p.asunto}</h2>
          {p.esGestor ? (
            <select className="form-select form-select-sm" style={{ width: 140 }} value={p.estado} onChange={(e) => cambiarEstado(e.target.value)} aria-label="Cambiar estado">
              {ESTADOS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
          ) : (
            <Estado estado={p.estado} />
          )}
          <button type="button" className="btn btn-link btn-sm text-secondary p-1" onClick={onClose} title="Cerrar"><FiX /></button>
        </div>
        <div className="d-flex flex-wrap gap-3 small text-secondary mt-2">
          <span>N.° <span className="text-dark">{p.numero}</span></span>
          <span className="badge rounded-1 fw-normal text-dark border" style={{ background: "#f1f5f9" }}>{tipoTexto(p.tipo)}</span>
          <span>Solicitante <span className="text-dark">{p.usuario?.nombre}</span></span>
          <span>Creada <span className="text-dark">{fechaHora(p.creadaEn)}</span></span>
        </div>
        <div className="d-flex align-items-start gap-2 mt-2 small">
          <span className="text-secondary pt-1 text-nowrap"><FiUsers className="me-1" />En copia</span>
          <Copias
            usuarios={usuarios}
            value={(p.copias || []).map((c) => c.uuid)}
            onChange={guardarCopias}
            editable={p.puedeCopiar}
            fijos={p.puedeQuitarCopias ? [] : (p.copias || []).filter((c) => c.fija).map((c) => c.uuid)}
            nombres={nombresCopias}
          />
        </div>
      </div>
      <div className="pqr-hilo">
        {aviso && <div className="alert alert-warning py-2 small">{aviso}</div>}
        <Evento nombre={p.usuario?.nombre} rol="SOLICITANTE" fecha={p.creadaEn} texto={p.descripcion} soportes={p.soportes} />
        {p.mensajes.map((m) => (
          <Evento key={m.uuid} nombre={m.usuario} rol={m.rol} fecha={m.fecha} texto={m.mensaje} soportes={m.soportes} />
        ))}
        <div ref={fin} />
      </div>
      {error && <div className="small text-danger px-3 py-1">{error}</div>}
      {pie}
    </>
  );
}
