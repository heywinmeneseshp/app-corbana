"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FiAlertTriangle, FiAward, FiCheckCircle, FiClipboard, FiEdit2, FiFlag, FiPaperclip, FiPlus, FiRotateCcw, FiTrash2, FiX } from "react-icons/fi";
import { apiFetch, apiFetchBlob, apiFetchFormData } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";
import InfoModulo from "@/components/InfoModulo";

const fecha = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—");
const hoy = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const nombreUsuario = (u) => [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario || u.email;
const ESTADO_CERT = { VIGENTE: ["Vigente", "#16a34a"], POR_VENCER: ["Por vencer", "#d97706"], VENCIDO: ["Vencido", "#dc2626"] };
const ESTADO_AUD = { PROGRAMADA: ["Programada", "#2563eb"], REALIZADA: ["Realizada", "#16a34a"], CANCELADA: ["Cancelada", "#64748b"] };
const TIPO_AUD = { INTERNA: "Interna", EXTERNA: "Externa", AUTOEVALUACION: "Autoevaluación" };
const NIVEL = { MAYOR: ["Mayor", "#dc2626"], MENOR: ["Menor", "#d97706"], RECOMENDACION: ["Recomendación", "#2563eb"] };
const RESP = [
  ["CUMPLE", "Cumple", "#16a34a"],
  ["NO_CUMPLE", "No cumple", "#dc2626"],
  ["NO_APLICA", "N/A", "#64748b"],
];
const Etiqueta = ({ par }) => (par ? <span className="badge rounded-1 fw-medium" style={{ background: `${par[1]}1a`, color: par[1] }}>{par[0]}</span> : null);
const vacioANull = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === "" ? null : v]));

async function abrirArchivo(uuid) {
  const blob = await apiFetchBlob(`/certificaciones/archivos/${uuid}`);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Archivos (PDF o imágenes) de un certificado, una auditoría o un hallazgo: abrir, quitar y adjuntar.
function Archivos({ lista, entidad, uuid, puede, onCambio, setError }) {
  const [subiendo, setSubiendo] = useState(false);
  const subir = async (files) => {
    if (!files?.length) return;
    setSubiendo(true);
    try {
      const fd = new FormData();
      Array.from(files).slice(0, 10).forEach((f) => fd.append("archivos", f));
      await apiFetchFormData(`/certificaciones/${entidad}/${uuid}/archivos`, fd);
      await onCambio();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubiendo(false);
    }
  };
  const quitar = async (a) => {
    if (!confirm("¿Quitar este archivo?")) return;
    try {
      await apiFetch(`/certificaciones/archivos/${a.uuid}`, { method: "DELETE" });
      await onCambio();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <span className="d-inline-flex flex-wrap align-items-center gap-1">
      {lista.map((a, i) => (
        <span key={a.uuid} className="text-nowrap">
          <button type="button" className="btn btn-link btn-sm p-0" title={a.nombre} onClick={() => abrirArchivo(a.uuid).catch((e) => setError(e.message))}>
            <FiPaperclip /> {i + 1}
          </button>
          {puede && (
            <button type="button" className="btn btn-link btn-sm p-0 text-danger" title="Quitar archivo" onClick={() => quitar(a)}>
              <FiX />
            </button>
          )}
        </span>
      ))}
      {puede && (
        <label className="btn btn-link btn-sm p-0 text-secondary mb-0" title="Adjuntar PDF o imagen">
          {subiendo ? "Subiendo..." : (
            <>
              <FiPlus /> archivo
            </>
          )}
          <input type="file" multiple accept="image/*,application/pdf" hidden onChange={(e) => subir(e.target.files)} />
        </label>
      )}
    </span>
  );
}

// Certificaciones y auditorías: resumen de alertas, certificados con su vencimiento, auditorías con checklist y puntaje,
// hallazgos (no conformidades) con acción y cierre, y las normas configurables con su lista de chequeo.
export default function CertificacionesPage() {
  const [tab, setTab] = useState("resumen");
  const [normas, setNormas] = useState([]);
  const [fincas, setFincas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [filtro, setFiltro] = useState({ normaUuid: "", fincaUuid: "" });
  const [resumen, setResumen] = useState(null);
  const [certificados, setCertificados] = useState([]);
  const [auditorias, setAuditorias] = useState([]);
  const [hallazgos, setHallazgos] = useState([]);
  const [estadoHallazgo, setEstadoHallazgo] = useState("ABIERTO");
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // { clase: 'certificado'|'auditoria'|'norma'|'hallazgo', ...datos }
  const [detalle, setDetalle] = useState(null); // auditoría abierta
  const [normaItems, setNormaItems] = useState(null); // { norma, items, texto, nivel }
  const [guardando, setGuardando] = useState(false);
  const puede = { crear: hasPermission("certificacion.crear"), editar: hasPermission("certificacion.editar"), eliminar: hasPermission("certificacion.eliminar") };

  const qs = useMemo(() => new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString(), [filtro]);

  const cargarNormas = useCallback(() => apiFetch("/certificaciones/normas?todas=true").then(setNormas).catch((e) => setError(e.message)), []);
  useEffect(() => {
    cargarNormas();
    apiFetch("/fincas?limit=100").then((f) => setFincas(f.items || f || [])).catch(() => {});
    apiFetch("/users?limit=100").then((u) => setUsuarios((u.items || u || []).filter((x) => x.estado !== false))).catch(() => {});
  }, [cargarNormas]);

  const cargar = useCallback(async () => {
    setError("");
    try {
      if (tab === "resumen") setResumen(await apiFetch("/certificaciones/resumen"));
      if (tab === "certificados") setCertificados(await apiFetch(`/certificaciones/certificados${qs ? `?${qs}` : ""}`));
      if (tab === "auditorias") setAuditorias(await apiFetch(`/certificaciones/auditorias${qs ? `?${qs}` : ""}`));
      if (tab === "hallazgos") {
        const q = new URLSearchParams(qs);
        if (estadoHallazgo) q.set("estado", estadoHallazgo);
        setHallazgos(await apiFetch(`/certificaciones/hallazgos?${q}`));
      }
      if (tab === "normas") await cargarNormas();
    } catch (e) {
      setError(e.message);
    }
  }, [tab, qs, estadoHallazgo, cargarNormas]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const abrirAuditoria = async (uuid) => {
    try {
      setDetalle(await apiFetch(`/certificaciones/auditorias/${uuid}`));
    } catch (e) {
      setError(e.message);
    }
  };
  const refrescarDetalle = async () => {
    if (!detalle) return;
    try {
      setDetalle(await apiFetch(`/certificaciones/auditorias/${detalle.uuid}`));
    } catch {
      setDetalle(null);
    }
  };

  async function eliminar(ruta, texto) {
    if (!confirm(texto)) return;
    try {
      await apiFetch(ruta, { method: "DELETE" });
      await cargar();
      await refrescarDetalle();
    } catch (e) {
      setError(e.message);
    }
  }

  async function guardarForm(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    const { clase, uuid, auditoriaUuid, ...datos } = form;
    const body = vacioANull(datos);
    if (clase === "norma") body.diasAlerta = Number(body.diasAlerta || 0);
    if (clase === "auditoria" && !uuid) for (const k of ["estado", "fechaRealizada", "resultado"]) delete body[k];
    if (clase === "hallazgo" && (uuid || !body.itemUuid)) delete body.itemUuid;
    const rutas = {
      certificado: uuid ? `/certificaciones/certificados/${uuid}` : "/certificaciones/certificados",
      auditoria: uuid ? `/certificaciones/auditorias/${uuid}` : "/certificaciones/auditorias",
      norma: uuid ? `/certificaciones/normas/${uuid}` : "/certificaciones/normas",
      hallazgo: uuid ? `/certificaciones/hallazgos/${uuid}` : `/certificaciones/auditorias/${auditoriaUuid}/hallazgos`,
    };
    try {
      await apiFetch(rutas[clase], { method: uuid ? "PUT" : "POST", body: JSON.stringify(body) });
      setForm(null);
      await cargar();
      await refrescarDetalle();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function guardarRespuesta(item, respuesta, observacion) {
    try {
      setDetalle(
        await apiFetch(`/certificaciones/auditorias/${detalle.uuid}/respuestas`, {
          method: "PUT",
          body: JSON.stringify({ respuestas: [{ itemUuid: item.uuid, respuesta, observacion }] }),
        }),
      );
    } catch (e) {
      setError(e.message);
    }
  }

  async function accionHallazgo(h, accion) {
    try {
      if (accion === "cerrar") {
        const obs = prompt("Observación de cierre (qué se hizo para corregirlo):", "");
        if (obs === null) return;
        await apiFetch(`/certificaciones/hallazgos/${h.uuid}/cerrar`, { method: "POST", body: JSON.stringify({ cierreObservacion: obs }) });
      } else {
        await apiFetch(`/certificaciones/hallazgos/${h.uuid}/reabrir`, { method: "POST" });
      }
      await cargar();
      await refrescarDetalle();
    } catch (e) {
      setError(e.message);
    }
  }

  async function marcarRealizada() {
    try {
      await apiFetch(`/certificaciones/auditorias/${detalle.uuid}`, { method: "PUT", body: JSON.stringify({ estado: "REALIZADA" }) });
      await refrescarDetalle();
      await cargar();
    } catch (e) {
      setError(e.message);
    }
  }

  const abrirItems = async (n, extra = {}) => {
    try {
      const items = await apiFetch(`/certificaciones/normas/${n.uuid}/items?todas=true`);
      setNormaItems((prev) => ({ texto: "", nivel: "MENOR", ...(prev?.norma?.uuid === n.uuid ? prev : {}), ...extra, norma: n, items }));
    } catch (e) {
      setError(e.message);
    }
  };
  async function agregarItems(e) {
    e.preventDefault();
    // Una línea = un requisito; si empieza con un código seguido de « - » o tabulador, se toma como código.
    const items = normaItems.texto
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const m = /^([\w.]{1,30})\s*(?:\t| - )\s*(.+)$/.exec(l);
        return m ? { codigo: m[1], requisito: m[2].slice(0, 500), nivel: normaItems.nivel } : { requisito: l.slice(0, 500), nivel: normaItems.nivel };
      });
    if (!items.length) return;
    try {
      const lista = await apiFetch(`/certificaciones/normas/${normaItems.norma.uuid}/items`, { method: "POST", body: JSON.stringify({ items }) });
      setNormaItems({ ...normaItems, items: lista, texto: "" });
      cargarNormas();
    } catch (err) {
      setError(err.message);
    }
  }
  async function cambiarItem(i, cambio) {
    try {
      await apiFetch(`/certificaciones/items/${i.uuid}`, { method: "PUT", body: JSON.stringify(cambio) });
      await abrirItems(normaItems.norma);
      cargarNormas();
    } catch (err) {
      setError(err.message);
    }
  }
  async function eliminarItem(i) {
    if (!confirm("¿Eliminar este requisito?")) return;
    try {
      await apiFetch(`/certificaciones/items/${i.uuid}`, { method: "DELETE" });
      await abrirItems(normaItems.norma);
      cargarNormas();
    } catch (err) {
      setError(err.message);
    }
  }

  const normasActivas = normas.filter((n) => n.estado);
  const selectNorma = (valor, onChange, vacio = "Todas las normas", requerido = false) => (
    <select className="form-select form-select-sm" required={requerido} value={valor} onChange={(e) => onChange(e.target.value)}>
      <option value="">{vacio}</option>
      {(requerido ? normasActivas : normas).map((n) => (
        <option key={n.uuid} value={n.uuid}>
          {n.nombre}
        </option>
      ))}
    </select>
  );
  const selectFinca = (valor, onChange, vacio = "Todas las fincas", requerido = false) => (
    <select className="form-select form-select-sm" required={requerido} value={valor} onChange={(e) => onChange(e.target.value)}>
      <option value="">{vacio}</option>
      {fincas.map((f) => (
        <option key={f.uuid} value={f.uuid}>
          {f.nombre}
        </option>
      ))}
    </select>
  );
  const campo = (label, input, col = "col-12 col-sm-6") => (
    <div className={col}>
      <label className="form-label small mb-1">{label}</label>
      {input}
    </div>
  );
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }));
  const opciones = (mapa) =>
    Object.entries(mapa).map(([k, t]) => (
      <option key={k} value={k}>
        {Array.isArray(t) ? t[0] : t}
      </option>
    ));

  const TABS = [
    ["resumen", "Resumen"],
    ["certificados", "Certificados"],
    ["auditorias", "Auditorías"],
    ["hallazgos", "Hallazgos"],
    ["normas", "Normas y checklist"],
  ];
  const tituloForm = form && {
    certificado: form.uuid ? "Editar certificado" : "Nuevo certificado",
    auditoria: form.uuid ? "Editar auditoría" : "Programar auditoría",
    norma: form.uuid ? "Editar norma" : "Nueva norma",
    hallazgo: form.uuid ? "Editar hallazgo" : "Nuevo hallazgo",
  }[form.clase];

  return (
    <RequirePermission code="menu.certificaciones">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-3">
          <h1 className="h4 fw-bold mb-0 d-flex align-items-center gap-2">
            <FiAward /> Certificaciones y auditorías <InfoModulo titulo="Certificaciones y auditorías" />
          </h1>
          <p className="text-secondary small mb-0">Certificados por finca y su vencimiento, auditorías con lista de chequeo, hallazgos y sus acciones.</p>
        </div>
        {error && !form && <div className="alert alert-danger py-2 small">{error}</div>}

        <div className="card border-0 shadow-sm rounded-3 mb-2">
          <div className="card-body py-2 px-3 d-flex flex-wrap gap-2 align-items-center">
            <ul className="nav nav-pills small flex-wrap">
              {TABS.map(([k, t]) => (
                <li key={k} className="nav-item">
                  <button type="button" className={`nav-link rounded-1 py-1 px-3 ${tab === k ? "active" : "text-secondary"}`} style={tab === k ? { background: "#15803d" } : undefined} onClick={() => setTab(k)}>
                    {t}
                  </button>
                </li>
              ))}
            </ul>
            {["certificados", "auditorias", "hallazgos"].includes(tab) && (
              <>
                <div className="vr d-none d-md-block mx-1" />
                <div style={{ width: 190 }}>{selectNorma(filtro.normaUuid, (v) => setFiltro({ ...filtro, normaUuid: v }))}</div>
                <div style={{ width: 190 }}>{selectFinca(filtro.fincaUuid, (v) => setFiltro({ ...filtro, fincaUuid: v }))}</div>
                {tab === "hallazgos" && (
                  <select className="form-select form-select-sm" style={{ width: 140 }} value={estadoHallazgo} onChange={(e) => setEstadoHallazgo(e.target.value)}>
                    <option value="ABIERTO">Abiertos</option>
                    <option value="CERRADO">Cerrados</option>
                    <option value="">Todos</option>
                  </select>
                )}
              </>
            )}
            <div className="ms-auto d-flex gap-2">
              {tab === "certificados" && puede.crear && (
                <button
                  type="button"
                  className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1"
                  onClick={() => setForm({ clase: "certificado", normaUuid: filtro.normaUuid, fincaUuid: filtro.fincaUuid, numero: "", enteCertificador: "", fechaEmision: "", fechaVencimiento: "", alcance: "", observacion: "" })}
                >
                  <FiPlus /> Nuevo certificado
                </button>
              )}
              {tab === "auditorias" && puede.crear && (
                <button
                  type="button"
                  className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1"
                  onClick={() => setForm({ clase: "auditoria", normaUuid: filtro.normaUuid, fincaUuid: filtro.fincaUuid, tipo: "INTERNA", fechaProgramada: hoy(), auditor: "" })}
                >
                  <FiPlus /> Programar auditoría
                </button>
              )}
              {tab === "normas" && puede.crear && (
                <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" onClick={() => setForm({ clase: "norma", nombre: "", entidad: "", descripcion: "", diasAlerta: 60, estado: true })}>
                  <FiPlus /> Nueva norma
                </button>
              )}
            </div>
          </div>
        </div>

        {tab === "resumen" && resumen && (
          <>
            <div className="row g-2 mb-3">
              {[
                ["Certificados vigentes", resumen.certificados.vigentes, "#16a34a", FiAward],
                ["Por vencer", resumen.certificados.porVencer, "#d97706", FiAlertTriangle],
                ["Vencidos", resumen.certificados.vencidos, "#dc2626", FiAlertTriangle],
                ["Hallazgos abiertos", resumen.hallazgos.abiertos, "#2563eb", FiFlag],
                ["Hallazgos vencidos", resumen.hallazgos.vencidos, "#dc2626", FiFlag],
              ].map(([t, v, color, Icono]) => (
                <div key={t} className="col-6 col-md">
                  <div className="card border-0 shadow-sm rounded-3 h-100" style={{ borderLeft: `4px solid ${color}` }}>
                    <div className="card-body py-2 px-3 d-flex align-items-center gap-3">
                      <span className="d-none d-sm-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0" style={{ width: 36, height: 36, background: `${color}1a`, color }}>
                        <Icono size={17} />
                      </span>
                      <div>
                        <div className="small text-secondary">{t}</div>
                        <div className="fs-4 fw-bold lh-sm" style={{ color }}>
                          {v}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="row g-3">
              <div className="col-12 col-lg-6">
                <div className="card border-0 shadow-sm rounded-3 h-100">
                  <div className="card-header bg-white small fw-bold">Certificados vencidos o por vencer</div>
                  <ul className="list-group list-group-flush small">
                    {resumen.certificados.alertas.length === 0 && <li className="list-group-item text-secondary">No hay certificados vencidos ni por vencer.</li>}
                    {resumen.certificados.alertas.map((c) => (
                      <li key={c.uuid} className="list-group-item d-flex justify-content-between gap-2">
                        <span>
                          <strong>{c.norma?.nombre}</strong> · {c.finca?.nombre}
                        </span>
                        <span className="text-nowrap">
                          <Etiqueta par={ESTADO_CERT[c.estado]} /> {fecha(c.fechaVencimiento)} {c.diasParaVencer >= 0 ? `(${c.diasParaVencer} días)` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="col-12 col-lg-6">
                <div className="card border-0 shadow-sm rounded-3 h-100">
                  <div className="card-header bg-white small fw-bold">Auditorías de los próximos 30 días y atrasadas</div>
                  <ul className="list-group list-group-flush small">
                    {resumen.auditoriasProximas.length === 0 && <li className="list-group-item text-secondary">No hay auditorías programadas próximas.</li>}
                    {resumen.auditoriasProximas.map((a) => (
                      <li key={a.uuid} className="list-group-item list-group-item-action d-flex justify-content-between gap-2" role="button" onClick={() => abrirAuditoria(a.uuid)}>
                        <span>
                          <strong>{a.norma?.nombre}</strong> · {a.finca?.nombre} · {TIPO_AUD[a.tipo]}
                        </span>
                        <span className={`text-nowrap ${a.atrasada ? "text-danger fw-medium" : ""}`}>
                          {fecha(a.fechaProgramada)}
                          {a.atrasada ? " · atrasada" : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {resumen.hallazgos.lista.length > 0 && (
                <div className="col-12">
                  <div className="card border-0 shadow-sm rounded-3">
                    <div className="card-header bg-white small fw-bold text-danger">Hallazgos con la fecha límite vencida</div>
                    <ul className="list-group list-group-flush small">
                      {resumen.hallazgos.lista.map((h) => (
                        <li key={h.uuid} className="list-group-item d-flex justify-content-between gap-2">
                          <span>
                            {h.descripcion}{" "}
                            <span className="text-secondary">
                              · {h.auditoria?.norma?.nombre} · {h.auditoria?.finca?.nombre}
                            </span>
                          </span>
                          <span className="text-nowrap">
                            {h.responsable?.nombre || "Sin responsable"} · {fecha(h.fechaLimite)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {tab === "certificados" && (
          <div className="card border-0 shadow-sm rounded-3">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 tabla-compacta">
                <thead className="table-light small text-secondary">
                  <tr>
                    <th className="fw-medium">Norma</th>
                    <th className="fw-medium">Finca</th>
                    <th className="fw-medium">Número</th>
                    <th className="fw-medium">Ente certificador</th>
                    <th className="fw-medium">Emisión</th>
                    <th className="fw-medium">Vencimiento</th>
                    <th className="fw-medium">Estado</th>
                    <th className="fw-medium">Certificado</th>
                    <th style={{ width: 60 }} />
                  </tr>
                </thead>
                <tbody>
                  {certificados.length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center text-secondary small py-3">
                        No hay certificados.
                      </td>
                    </tr>
                  )}
                  {certificados.map((c) => (
                    <tr key={c.uuid}>
                      <td className="fw-medium">{c.norma?.nombre}</td>
                      <td>{c.finca?.nombre}</td>
                      <td className="small">{c.numero || "—"}</td>
                      <td className="small">{c.enteCertificador || "—"}</td>
                      <td className="small text-nowrap">{fecha(c.fechaEmision)}</td>
                      <td className="small text-nowrap">{fecha(c.fechaVencimiento)}</td>
                      <td className="small text-nowrap">
                        <Etiqueta par={ESTADO_CERT[c.estado]} /> {c.diasParaVencer >= 0 ? <span className="text-secondary">{c.diasParaVencer} días</span> : null}
                      </td>
                      <td className="small">
                        <Archivos lista={c.archivos} entidad="certificado" uuid={c.uuid} puede={puede.editar} onCambio={cargar} setError={setError} />
                      </td>
                      <td className="text-end text-nowrap celda-acciones">
                        {puede.editar && (
                          <button
                            type="button"
                            className="btn btn-link btn-sm text-secondary p-0 me-2"
                            title="Editar"
                            onClick={() =>
                              setForm({
                                clase: "certificado",
                                uuid: c.uuid,
                                normaUuid: c.norma?.uuid,
                                fincaUuid: c.finca?.uuid,
                                numero: c.numero || "",
                                enteCertificador: c.enteCertificador || "",
                                fechaEmision: c.fechaEmision || "",
                                fechaVencimiento: c.fechaVencimiento,
                                alcance: c.alcance || "",
                                observacion: c.observacion || "",
                              })
                            }
                          >
                            <FiEdit2 />
                          </button>
                        )}
                        {puede.eliminar && (
                          <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Eliminar" onClick={() => eliminar(`/certificaciones/certificados/${c.uuid}`, `¿Eliminar el certificado ${c.norma?.nombre} de ${c.finca?.nombre}?`)}>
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
        )}

        {tab === "auditorias" && (
          <div className="card border-0 shadow-sm rounded-3">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 tabla-compacta">
                <thead className="table-light small text-secondary">
                  <tr>
                    <th className="fw-medium">Fecha</th>
                    <th className="fw-medium">Norma</th>
                    <th className="fw-medium">Finca</th>
                    <th className="fw-medium">Tipo</th>
                    <th className="fw-medium">Auditor</th>
                    <th className="fw-medium">Estado</th>
                    <th className="fw-medium text-end">Cumplimiento</th>
                    <th className="fw-medium text-center">Hallazgos abiertos</th>
                    <th style={{ width: 40 }} />
                  </tr>
                </thead>
                <tbody>
                  {auditorias.length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center text-secondary small py-3">
                        No hay auditorías.
                      </td>
                    </tr>
                  )}
                  {auditorias.map((a) => (
                    <tr key={a.uuid} role="button" onClick={() => abrirAuditoria(a.uuid)}>
                      <td className="text-nowrap small">
                        {fecha(a.fechaRealizada || a.fechaProgramada)}
                        {a.atrasada && <span className="text-danger"> · atrasada</span>}
                      </td>
                      <td className="fw-medium">{a.norma?.nombre}</td>
                      <td>{a.finca?.nombre}</td>
                      <td className="small">{TIPO_AUD[a.tipo]}</td>
                      <td className="small">{a.auditor || "—"}</td>
                      <td>
                        <Etiqueta par={ESTADO_AUD[a.estado]} />
                      </td>
                      <td className="text-end fw-medium">{a.puntaje === null ? "—" : `${a.puntaje} %`}</td>
                      <td className={`text-center ${a.hallazgosAbiertos ? "text-danger fw-medium" : "text-secondary"}`}>
                        {a.hallazgosAbiertos} / {a.hallazgosTotal}
                      </td>
                      <td className="text-end text-nowrap celda-acciones" onClick={(e) => e.stopPropagation()}>
                        {puede.eliminar && (
                          <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Eliminar" onClick={() => eliminar(`/certificaciones/auditorias/${a.uuid}`, `¿Eliminar la auditoría ${a.norma?.nombre} de ${a.finca?.nombre} y sus hallazgos?`)}>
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
        )}

        {tab === "hallazgos" && (
          <div className="card border-0 shadow-sm rounded-3">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 tabla-compacta">
                <thead className="table-light small text-secondary">
                  <tr>
                    <th className="fw-medium">Hallazgo</th>
                    <th className="fw-medium">Norma · finca</th>
                    <th className="fw-medium">Nivel</th>
                    <th className="fw-medium">Acción</th>
                    <th className="fw-medium">Responsable</th>
                    <th className="fw-medium">Fecha límite</th>
                    <th className="fw-medium">Evidencias</th>
                    <th className="fw-medium">Estado</th>
                    <th style={{ width: 40 }} />
                  </tr>
                </thead>
                <tbody>
                  {hallazgos.length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center text-secondary small py-3">
                        No hay hallazgos.
                      </td>
                    </tr>
                  )}
                  {hallazgos.map((h) => (
                    <tr key={h.uuid}>
                      <td>
                        {h.descripcion}
                        {h.requisito && (
                          <div className="small text-secondary">
                            {h.requisito.codigo ? `${h.requisito.codigo} · ` : ""}
                            {h.requisito.requisito}
                          </div>
                        )}
                      </td>
                      <td className="small">
                        <button type="button" className="btn btn-link btn-sm p-0 text-start" onClick={() => abrirAuditoria(h.auditoria?.uuid)}>
                          {h.auditoria?.norma?.nombre} · {h.auditoria?.finca?.nombre}
                        </button>
                      </td>
                      <td>
                        <Etiqueta par={NIVEL[h.tipo]} />
                      </td>
                      <td className="small">{h.accion || "—"}</td>
                      <td className="small">{h.responsable?.nombre || "—"}</td>
                      <td className={`small text-nowrap ${h.vencido ? "text-danger fw-medium" : ""}`}>{fecha(h.fechaLimite)}</td>
                      <td className="small">
                        <Archivos lista={h.archivos} entidad="hallazgo" uuid={h.uuid} puede={puede.editar} onCambio={cargar} setError={setError} />
                      </td>
                      <td className="small">
                        {h.estado === "CERRADO" ? (
                          <span className="text-success" title={h.cierreObservacion || ""}>
                            Cerrado {h.cerradoEn ? fecha(h.cerradoEn) : ""}
                          </span>
                        ) : (
                          <span className={h.vencido ? "text-danger" : "text-primary"}>{h.vencido ? "Vencido" : "Abierto"}</span>
                        )}
                      </td>
                      <td className="text-end text-nowrap celda-acciones">
                        {puede.editar && (
                          <button
                            type="button"
                            className={`btn btn-link btn-sm p-0 ${h.estado === "ABIERTO" ? "text-success" : "text-secondary"}`}
                            title={h.estado === "ABIERTO" ? "Cerrar hallazgo" : "Reabrir hallazgo"}
                            onClick={() => accionHallazgo(h, h.estado === "ABIERTO" ? "cerrar" : "reabrir")}
                          >
                            {h.estado === "ABIERTO" ? <FiCheckCircle /> : <FiRotateCcw />}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "normas" && (
          <div className="card border-0 shadow-sm rounded-3">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0 tabla-compacta">
                <thead className="table-light small text-secondary">
                  <tr>
                    <th className="fw-medium">Norma</th>
                    <th className="fw-medium">Entidad</th>
                    <th className="fw-medium text-center">Requisitos</th>
                    <th className="fw-medium text-center">Aviso de vencimiento</th>
                    <th className="fw-medium text-center">Estado</th>
                    <th style={{ width: 90 }} />
                  </tr>
                </thead>
                <tbody>
                  {normas.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary small py-3">
                        No hay normas. Crea la primera con «Nueva norma».
                      </td>
                    </tr>
                  )}
                  {normas.map((n) => (
                    <tr key={n.uuid}>
                      <td className="fw-medium">
                        {n.nombre}
                        {n.descripcion && <div className="small text-secondary fw-normal">{n.descripcion}</div>}
                      </td>
                      <td className="small">{n.entidad || "—"}</td>
                      <td className="text-center">{n.requisitos}</td>
                      <td className="text-center small">{n.diasAlerta} días antes</td>
                      <td className="text-center">
                        <span className={`small ${n.estado ? "text-success" : "text-secondary"}`}>● {n.estado ? "Activa" : "Inactiva"}</span>
                      </td>
                      <td className="text-end text-nowrap celda-acciones">
                        <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2" title="Lista de chequeo" onClick={() => abrirItems(n, { texto: "", nivel: "MENOR" })}>
                          <FiClipboard />
                        </button>
                        {puede.editar && (
                          <button
                            type="button"
                            className="btn btn-link btn-sm text-secondary p-0 me-2"
                            title="Editar"
                            onClick={() => setForm({ clase: "norma", uuid: n.uuid, nombre: n.nombre, entidad: n.entidad || "", descripcion: n.descripcion || "", diasAlerta: n.diasAlerta, estado: n.estado })}
                          >
                            <FiEdit2 />
                          </button>
                        )}
                        {puede.eliminar && (
                          <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Eliminar" onClick={() => eliminar(`/certificaciones/normas/${n.uuid}`, `¿Eliminar la norma ${n.nombre}?`)}>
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
        )}

        {detalle && (
          <ModalShell title={`Auditoría ${detalle.norma?.nombre} · ${detalle.finca?.nombre}`} onClose={() => setDetalle(null)} size="xl">
            <div className="p-3">
              {error && !form && <div className="alert alert-danger py-1 small">{error}</div>}
              <div className="row g-2 small mb-3">
                <div className="col-6 col-md-3">
                  <span className="text-secondary">Tipo:</span> {TIPO_AUD[detalle.tipo]}
                </div>
                <div className="col-6 col-md-3">
                  <span className="text-secondary">Programada:</span> {fecha(detalle.fechaProgramada)}
                </div>
                <div className="col-6 col-md-3">
                  <span className="text-secondary">Realizada:</span> {fecha(detalle.fechaRealizada)}
                </div>
                <div className="col-6 col-md-3">
                  <span className="text-secondary">Auditor:</span> {detalle.auditor || "—"}
                </div>
                <div className="col-6 col-md-3">
                  <span className="text-secondary">Estado:</span> <Etiqueta par={ESTADO_AUD[detalle.estado]} />
                </div>
                <div className="col-6 col-md-3">
                  <span className="text-secondary">Cumplimiento:</span> <strong>{detalle.puntaje === null ? "—" : `${detalle.puntaje} %`}</strong>
                </div>
                <div className="col-12 col-md-6">
                  <span className="text-secondary">Informe:</span> <Archivos lista={detalle.archivos} entidad="auditoria" uuid={detalle.uuid} puede={puede.editar} onCambio={refrescarDetalle} setError={setError} />
                </div>
                {detalle.resultado && (
                  <div className="col-12">
                    <span className="text-secondary">Resultado:</span> {detalle.resultado}
                  </div>
                )}
              </div>
              <div className="d-flex flex-wrap gap-2 mb-3">
                {puede.editar && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-1"
                    onClick={() =>
                      setForm({
                        clase: "auditoria",
                        uuid: detalle.uuid,
                        normaUuid: detalle.norma?.uuid,
                        fincaUuid: detalle.finca?.uuid,
                        tipo: detalle.tipo,
                        fechaProgramada: detalle.fechaProgramada,
                        fechaRealizada: detalle.fechaRealizada || "",
                        auditor: detalle.auditor || "",
                        estado: detalle.estado,
                        resultado: detalle.resultado || "",
                      })
                    }
                  >
                    <FiEdit2 /> Editar datos
                  </button>
                )}
                {puede.editar && detalle.estado === "PROGRAMADA" && (
                  <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" onClick={marcarRealizada}>
                    <FiCheckCircle /> Marcar como realizada
                  </button>
                )}
                {puede.crear && (
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm rounded-1 d-flex align-items-center gap-1"
                    onClick={() => setForm({ clase: "hallazgo", auditoriaUuid: detalle.uuid, itemUuid: "", tipo: "MENOR", descripcion: "", accion: "", responsableUuid: "", fechaLimite: "" })}
                  >
                    <FiFlag /> Nuevo hallazgo
                  </button>
                )}
              </div>

              <h6 className="fw-bold small mb-2">
                Lista de chequeo ({detalle.checklist.filter((i) => i.respuesta).length} de {detalle.checklist.length} respondidos)
              </h6>
              {detalle.checklist.length === 0 && <div className="small text-secondary mb-3">La norma no tiene requisitos. Agrégalos en la pestaña «Normas y checklist».</div>}
              <div className="table-responsive mb-3">
                <table className="table table-sm align-middle mb-0 small">
                  <tbody>
                    {detalle.checklist.map((i) => (
                      <tr key={i.uuid}>
                        <td style={{ width: 70 }} className="text-secondary">
                          {i.codigo || ""}
                        </td>
                        <td>
                          {i.requisito} <Etiqueta par={NIVEL[i.nivel]} />
                          {i.respuesta === "NO_CUMPLE" && (
                            <input
                              className="form-control form-control-sm mt-1"
                              placeholder="Observación"
                              defaultValue={i.observacion || ""}
                              disabled={!puede.editar}
                              onBlur={(e) => (i.observacion || "") !== e.target.value && guardarRespuesta(i, i.respuesta, e.target.value)}
                            />
                          )}
                        </td>
                        <td className="text-end text-nowrap" style={{ width: 240 }}>
                          {RESP.map(([k, t, color]) => (
                            <button
                              key={k}
                              type="button"
                              disabled={!puede.editar || detalle.estado === "CANCELADA"}
                              className="btn btn-sm rounded-1 ms-1 py-0"
                              style={i.respuesta === k ? { background: color, color: "#fff", borderColor: color } : { borderColor: "#cbd5e1", color: "#475569" }}
                              onClick={() => guardarRespuesta(i, i.respuesta === k ? null : k, i.observacion)}
                            >
                              {t}
                            </button>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h6 className="fw-bold small mb-2">Hallazgos ({detalle.hallazgos.length})</h6>
              {detalle.hallazgos.length === 0 && <div className="small text-secondary">Sin hallazgos.</div>}
              {detalle.hallazgos.map((h) => (
                <div key={h.uuid} className="border rounded-2 p-2 mb-2 small">
                  <div className="d-flex justify-content-between gap-2">
                    <div>
                      <Etiqueta par={NIVEL[h.tipo]} /> <strong>{h.descripcion}</strong>
                      {h.requisito && (
                        <div className="text-secondary">
                          {h.requisito.codigo ? `${h.requisito.codigo} · ` : ""}
                          {h.requisito.requisito}
                        </div>
                      )}
                    </div>
                    <div className="text-nowrap">
                      {h.estado === "CERRADO" ? <span className="text-success">Cerrado</span> : <span className={h.vencido ? "text-danger" : "text-primary"}>{h.vencido ? "Vencido" : "Abierto"}</span>}
                      {puede.editar && (
                        <>
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 ms-2 text-secondary"
                            title="Editar"
                            onClick={() => setForm({ clase: "hallazgo", uuid: h.uuid, tipo: h.tipo, descripcion: h.descripcion, accion: h.accion || "", responsableUuid: h.responsable?.uuid || "", fechaLimite: h.fechaLimite || "" })}
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            className={`btn btn-link btn-sm p-0 ms-2 ${h.estado === "ABIERTO" ? "text-success" : "text-secondary"}`}
                            title={h.estado === "ABIERTO" ? "Cerrar" : "Reabrir"}
                            onClick={() => accionHallazgo(h, h.estado === "ABIERTO" ? "cerrar" : "reabrir")}
                          >
                            {h.estado === "ABIERTO" ? <FiCheckCircle /> : <FiRotateCcw />}
                          </button>
                        </>
                      )}
                      {puede.eliminar && (
                        <button type="button" className="btn btn-link btn-sm p-0 ms-2 text-danger" title="Eliminar" onClick={() => eliminar(`/certificaciones/hallazgos/${h.uuid}`, "¿Eliminar este hallazgo?")}>
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="text-secondary mt-1">
                    Acción: {h.accion || "—"} · Responsable: {h.responsable?.nombre || "—"} · Límite: {fecha(h.fechaLimite)}
                    {h.cierreObservacion && <> · Cierre: {h.cierreObservacion}</>}
                  </div>
                  <div className="mt-1">
                    Evidencias: <Archivos lista={h.archivos} entidad="hallazgo" uuid={h.uuid} puede={puede.editar} onCambio={refrescarDetalle} setError={setError} />
                  </div>
                </div>
              ))}
            </div>
          </ModalShell>
        )}

        {normaItems && (
          <ModalShell title={`Lista de chequeo · ${normaItems.norma.nombre}`} onClose={() => setNormaItems(null)} size="xl">
            <div className="p-3">
              {puede.editar && (
                <form className="mb-3" onSubmit={agregarItems}>
                  <label className="form-label small mb-1">Agregar requisitos: uno por línea. Para ponerle código, escríbelo antes con « - » (ej.: «AF 1.1 - Hay registro de…»).</label>
                  <textarea className="form-control form-control-sm" rows={4} value={normaItems.texto} onChange={(e) => setNormaItems({ ...normaItems, texto: e.target.value })} />
                  <div className="d-flex gap-2 mt-2 align-items-center">
                    <span className="small text-secondary">Nivel</span>
                    <select className="form-select form-select-sm" style={{ width: 160 }} value={normaItems.nivel} onChange={(e) => setNormaItems({ ...normaItems, nivel: e.target.value })}>
                      {opciones(NIVEL)}
                    </select>
                    <button type="submit" className="btn btn-brand btn-sm rounded-1 ms-auto" disabled={!normaItems.texto.trim()}>
                      Agregar
                    </button>
                  </div>
                </form>
              )}
              <table className="table table-sm align-middle small mb-0">
                <thead className="table-light text-secondary">
                  <tr>
                    <th>Código</th>
                    <th>Requisito</th>
                    <th>Nivel</th>
                    <th className="text-center">Activo</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {normaItems.items.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-secondary py-3">
                        Sin requisitos.
                      </td>
                    </tr>
                  )}
                  {normaItems.items.map((i) => (
                    <tr key={i.uuid}>
                      <td className="text-secondary">{i.codigo || ""}</td>
                      <td>{i.requisito}</td>
                      <td>
                        <select className="form-select form-select-sm" style={{ width: 150 }} disabled={!puede.editar} value={i.nivel} onChange={(e) => cambiarItem(i, { nivel: e.target.value })}>
                          {opciones(NIVEL)}
                        </select>
                      </td>
                      <td className="text-center">
                        <input type="checkbox" className="form-check-input" disabled={!puede.editar} checked={i.estado} onChange={(e) => cambiarItem(i, { estado: e.target.checked })} />
                      </td>
                      <td className="text-end">
                        {puede.editar && (
                          <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Eliminar" onClick={() => eliminarItem(i)}>
                            <FiTrash2 />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ModalShell>
        )}

        {form && (
          <ModalShell title={tituloForm} onClose={() => setForm(null)} width="36rem">
            <form className="p-3" onSubmit={guardarForm}>
              {error && <div className="alert alert-danger py-1 small">{error}</div>}
              <div className="row g-2">
                {form.clase === "certificado" && (
                  <>
                    {campo("Norma", selectNorma(form.normaUuid || "", set("normaUuid"), "Selecciona la norma", true))}
                    {campo("Finca", selectFinca(form.fincaUuid || "", set("fincaUuid"), "Selecciona la finca", true))}
                    {campo("Número del certificado", <input className="form-control form-control-sm" maxLength={80} value={form.numero} onChange={set("numero")} />)}
                    {campo("Ente certificador", <input className="form-control form-control-sm" maxLength={150} value={form.enteCertificador} onChange={set("enteCertificador")} />)}
                    {campo("Fecha de emisión", <input type="date" className="form-control form-control-sm" value={form.fechaEmision} onChange={set("fechaEmision")} />)}
                    {campo("Fecha de vencimiento", <input type="date" required className="form-control form-control-sm" value={form.fechaVencimiento} onChange={set("fechaVencimiento")} />)}
                    {campo("Alcance", <input className="form-control form-control-sm" maxLength={500} value={form.alcance} onChange={set("alcance")} />, "col-12")}
                    {campo("Observación", <input className="form-control form-control-sm" maxLength={500} value={form.observacion} onChange={set("observacion")} />, "col-12")}
                    {!form.uuid && <div className="col-12 small text-secondary">El PDF del certificado se adjunta en la tabla después de guardar (columna «Certificado»).</div>}
                  </>
                )}
                {form.clase === "auditoria" && (
                  <>
                    {campo("Norma", selectNorma(form.normaUuid || "", set("normaUuid"), "Selecciona la norma", true))}
                    {campo("Finca", selectFinca(form.fincaUuid || "", set("fincaUuid"), "Selecciona la finca", true))}
                    {campo(
                      "Tipo",
                      <select className="form-select form-select-sm" value={form.tipo} onChange={set("tipo")}>
                        {opciones(TIPO_AUD)}
                      </select>,
                    )}
                    {campo("Fecha programada", <input type="date" required className="form-control form-control-sm" value={form.fechaProgramada} onChange={set("fechaProgramada")} />)}
                    {campo("Auditor", <input className="form-control form-control-sm" maxLength={150} value={form.auditor} onChange={set("auditor")} />, "col-12")}
                    {form.uuid && (
                      <>
                        {campo(
                          "Estado",
                          <select className="form-select form-select-sm" value={form.estado} onChange={set("estado")}>
                            {opciones(ESTADO_AUD)}
                          </select>,
                        )}
                        {campo("Fecha realizada", <input type="date" className="form-control form-control-sm" value={form.fechaRealizada} onChange={set("fechaRealizada")} />)}
                        {campo("Resultado / conclusión", <input className="form-control form-control-sm" maxLength={500} value={form.resultado} onChange={set("resultado")} />, "col-12")}
                      </>
                    )}
                  </>
                )}
                {form.clase === "norma" && (
                  <>
                    {campo("Nombre", <input required className="form-control form-control-sm" maxLength={120} placeholder="Ej.: GlobalG.A.P." value={form.nombre} onChange={set("nombre")} />)}
                    {campo("Entidad", <input className="form-control form-control-sm" maxLength={150} value={form.entidad} onChange={set("entidad")} />)}
                    {campo("Descripción", <input className="form-control form-control-sm" maxLength={500} value={form.descripcion} onChange={set("descripcion")} />, "col-12")}
                    {campo("Avisar el vencimiento con (días)", <input type="number" min={0} max={730} className="form-control form-control-sm" value={form.diasAlerta} onChange={set("diasAlerta")} />)}
                    <div className="col-12 col-sm-6 d-flex align-items-end">
                      <div className="form-check form-switch mb-1">
                        <input className="form-check-input" type="checkbox" id="norma-activa" checked={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.checked })} />
                        <label className="form-check-label small" htmlFor="norma-activa">
                          Activa
                        </label>
                      </div>
                    </div>
                  </>
                )}
                {form.clase === "hallazgo" && (
                  <>
                    {campo("Descripción del hallazgo", <textarea required rows={2} className="form-control form-control-sm" maxLength={1000} value={form.descripcion} onChange={set("descripcion")} />, "col-12")}
                    {!form.uuid &&
                      detalle &&
                      campo(
                        "Requisito del checklist (opcional)",
                        <select className="form-select form-select-sm" value={form.itemUuid} onChange={set("itemUuid")}>
                          <option value="">Sin requisito</option>
                          {detalle.checklist.map((i) => (
                            <option key={i.uuid} value={i.uuid}>
                              {i.codigo ? `${i.codigo} · ` : ""}
                              {i.requisito.slice(0, 90)}
                            </option>
                          ))}
                        </select>,
                        "col-12",
                      )}
                    {campo(
                      "Nivel",
                      <select className="form-select form-select-sm" value={form.tipo} onChange={set("tipo")}>
                        {opciones(NIVEL)}
                      </select>,
                    )}
                    {campo("Fecha límite", <input type="date" className="form-control form-control-sm" value={form.fechaLimite} onChange={set("fechaLimite")} />)}
                    {campo("Acción correctiva", <textarea rows={2} className="form-control form-control-sm" maxLength={1000} value={form.accion} onChange={set("accion")} />, "col-12")}
                    {campo(
                      "Responsable",
                      <select className="form-select form-select-sm" value={form.responsableUuid} onChange={set("responsableUuid")}>
                        <option value="">Sin responsable</option>
                        {usuarios.map((u) => (
                          <option key={u.uuid} value={u.uuid}>
                            {nombreUsuario(u)}
                          </option>
                        ))}
                      </select>,
                      "col-12",
                    )}
                  </>
                )}
              </div>
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setForm(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={guardando}>
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </ModalShell>
        )}
      </div>
    </RequirePermission>
  );
}
