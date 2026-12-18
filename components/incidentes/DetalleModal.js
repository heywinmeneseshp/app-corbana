"use client";

import { useEffect, useState } from "react";
import { FiCheckCircle, FiDownload, FiEdit2, FiFile, FiFilm, FiImage, FiLock, FiPlus, FiRotateCcw, FiTool, FiTrash2 } from "react-icons/fi";
import { apiFetch, apiFetchBlob, apiFetchFormData } from "@/lib/api";
import ModalShell from "@/components/ModalShell";
import { BotonArchivos, ESTADOS, Etiqueta, GRAVEDADES, VisorArchivos, fecha, fechaHora, formularioArchivos, tipoTexto } from "./comunes";

const investigacionDe = (d) => ({ responsableUuid: d.responsable?.uuid || "", causaPreliminar: d.causaPreliminar || "", causaDefinitiva: d.causaDefinitiva || "", conclusion: d.conclusion || "" });
const ACCION_VACIA = { descripcion: "", responsableUuid: "", responsableExterno: "", fechaLimite: "" };

function Titulo({ children }) {
  return <div className="small fw-semibold border-bottom pb-1 mb-2 mt-3" style={{ color: "#166534" }}>{children}</div>;
}
function Dato({ rotulo, children, ancho = "col-6 col-md-3" }) {
  if (!children) return null;
  return (
    <div className={ancho}>
      <div className="text-secondary" style={{ fontSize: "0.72rem" }}>{rotulo}</div>
      <div className="small" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{children}</div>
    </div>
  );
}

// Detalle de un incidente: reporte, archivos, investigación, acciones y cierre. Los botones salen según `d.puede`.
export default function DetalleModal({ uuid, aviso, opciones, onClose, onCambio, onEditar }) {
  const [d, setD] = useState(null);
  const [inv, setInv] = useState(null);
  const [accion, setAccion] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  const [visor, setVisor] = useState(null);
  const [equipoOperativo, setEquipoOperativo] = useState(false);

  useEffect(() => {
    apiFetch(`/incidentes/${uuid}`)
      .then((r) => {
        setD(r);
        setInv(investigacionDe(r));
      })
      .catch((e) => setError(e.message));
  }, [uuid]);

  // Ejecuta una acción y muestra el incidente actualizado. `conInvestigacion`: también recarga esos campos
  // (si no, se conserva lo que se esté escribiendo).
  async function hacer(nombre, fn, { conInvestigacion = false } = {}) {
    setOcupado(nombre);
    setError("");
    try {
      const r = await fn();
      if (r?.uuid) {
        setD(r);
        if (conInvestigacion) setInv(investigacionDe(r));
      }
      onCambio();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setOcupado("");
    }
  }
  const enviar = (ruta, method, body) => apiFetch(`/incidentes/${uuid}${ruta}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) });

  async function descargarPdf() {
    setOcupado("pdf");
    setError("");
    try {
      const url = URL.createObjectURL(await apiFetchBlob(`/incidentes/${uuid}/pdf`));
      const a = document.createElement("a");
      a.href = url;
      a.download = `incidente_${d.numero}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado("");
    }
  }

  const sinGuardar = d && inv && JSON.stringify(inv) !== JSON.stringify(investigacionDe(d));
  const cerrarModal = () => {
    if (sinGuardar && d.puede.investigar && !confirm("Hay cambios de la investigación sin guardar. ¿Salir sin guardarlos?")) return;
    onClose();
  };
  const puede = d?.puede || {};
  const abierto = d && d.estado !== "CERRADO";
  const pendientes = d?.acciones.filter((a) => a.estado === "PENDIENTE").length || 0;

  async function cerrarIncidente() {
    if (!inv.causaDefinitiva.trim()) return setError("Para cerrar, escribe la causa definitiva.");
    if (!confirm(`¿Cerrar el incidente N.° ${d.numero}?`)) return;
    // Primero se guarda la investigación: puede haber cambios que el cierre no envía.
    const guardada = !sinGuardar || (await hacer("cerrar", () => enviar("/investigacion", "PUT", inv), { conInvestigacion: true }));
    if (guardada) await hacer("cerrar", () => enviar("/cerrar", "POST", { causaDefinitiva: inv.causaDefinitiva, conclusion: inv.conclusion, equipoOperativo }), { conInvestigacion: true });
  }

  async function eliminar() {
    if (!confirm(`¿Eliminar el incidente N.° ${d.numero}?`)) return;
    if (await hacer("eliminar", () => enviar("", "DELETE"))) onClose();
  }

  return (
    <ModalShell
      title={d ? `Incidente N.° ${d.numero}` : "Incidente"}
      onClose={cerrarModal}
      width="60rem"
      height="92vh"
      acciones={
        d && (
          <>
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-1" onClick={descargarPdf} disabled={!!ocupado}>
              <FiDownload /> {ocupado === "pdf" ? "Generando..." : "PDF"}
            </button>
            {puede.editar && (
              <button type="button" className="btn btn-link btn-sm p-1 text-warning" title="Editar el reporte" aria-label="Editar el reporte" onClick={() => onEditar(d)}><FiEdit2 /></button>
            )}
            {puede.gestionar && (
              <button type="button" className="btn btn-link btn-sm p-1 text-danger" title="Eliminar" aria-label="Eliminar" onClick={eliminar} disabled={!!ocupado}><FiTrash2 /></button>
            )}
          </>
        )
      }
    >
      {aviso && <div className="alert alert-warning py-2 small">{aviso}</div>}
      {!d ? (
        error ? <div className="alert alert-danger py-2 small mb-0">{error}</div> : <div className="text-secondary small">Cargando...</div>
      ) : (
        <>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="fw-semibold me-auto">{d.titulo}</span>
            <Etiqueta lista={GRAVEDADES} id={d.gravedad} />
            <Etiqueta lista={ESTADOS} id={d.estado} />
          </div>

          <Titulo>Reporte</Titulo>
          {d.reservado && (
            <div className="alert alert-secondary py-2 small d-flex align-items-center gap-2"><FiLock /> Hubo personas lesionadas: el relato y los archivos son reservados.</div>
          )}
          <div className="row g-2">
            <Dato rotulo="Tipo">{tipoTexto(d.tipo)}</Dato>
            <Dato rotulo="Fecha y hora">{[fecha(d.fecha), d.hora].filter(Boolean).join(" ")}</Dato>
            <Dato rotulo="Finca">{[d.finca?.nombre, d.lote && `Lote ${d.lote.codigo}`].filter(Boolean).join(" · ")}</Dato>
            <Dato rotulo="Lugar">{d.lugar}</Dato>
            <Dato rotulo="Reportó">{`${d.usuario?.nombre || "—"} · ${fechaHora(d.creadoEn)}`}</Dato>
            <Dato rotulo="Equipo">{d.equipo && `${d.equipo.codigo} · ${d.equipo.nombre}${d.equipoDetalle ? ` (${d.equipoDetalle})` : ""}`}</Dato>
            <Dato rotulo="En copia" ancho="col-12 col-md-6">{d.copias.map((u) => u.nombre).join(", ")}</Dato>
            <Dato rotulo="Qué pasó" ancho="col-12">{d.descripcion}</Dato>
            <Dato rotulo="Personas involucradas y testigos" ancho="col-12 col-md-6">{d.personas}</Dato>
            <Dato rotulo="Daños" ancho="col-12 col-md-6">{d.danos}</Dato>
            <Dato rotulo="Qué se hizo en el momento" ancho="col-12 col-md-6">{d.atencionInmediata}</Dato>
            <Dato rotulo="Lesionados" ancho="col-12 col-md-6">{d.hayLesionados ? (d.lesionadosReservado ? "Sí (detalle reservado)" : d.lesionados || "Sí") : "No se reportaron"}</Dato>
          </div>

          {d.equipo && (
            <div className="border rounded-2 p-2 mt-2 d-flex flex-wrap align-items-center gap-2 small" style={{ background: "#f9fafb" }}>
              <FiTool className="text-secondary" />
              <span className="me-auto">
                {d.equipo.codigo}: {d.equipo.estado.replace("_", " ").toLowerCase()}
                {d.orden && ` · Orden ${d.orden.numero} (${d.orden.estado.replace("_", " ").toLowerCase()})`}
                {d.equipoFueraServicio && ["OPERATIVO", "MANTENIMIENTO"].includes(d.equipo.estado) && abierto && <span className="text-danger"> · El reporte dice que quedó fuera de servicio</span>}
              </span>
              {puede.gestionar && abierto && ["OPERATIVO", "MANTENIMIENTO"].includes(d.equipo.estado) && (
                <button type="button" className="btn btn-outline-danger btn-sm rounded-1" disabled={!!ocupado} onClick={() => hacer("equipo", () => enviar("/equipo", "POST", { fueraServicio: true }))}>Dejar fuera de servicio</button>
              )}
              {puede.gestionar && abierto && !d.orden && (
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" disabled={!!ocupado} onClick={() => hacer("equipo", () => enviar("/equipo", "POST", { crearOrden: true }))}>Crear orden correctiva</button>
              )}
            </div>
          )}

          {!d.reservado && (d.adjuntos.length > 0 || puede.adjuntar) && (
            <>
              <Titulo>Archivos</Titulo>
              <div className="d-flex flex-wrap align-items-center gap-2">
                {d.adjuntos.map((a, i) => {
                  const Icono = a.mime?.startsWith("image/") ? FiImage : a.mime?.startsWith("video/") ? FiFilm : FiFile;
                  return (
                    <span key={a.uuid} className="border rounded-1 d-inline-flex align-items-center">
                      <button type="button" className="btn btn-link btn-sm py-0 px-2 text-decoration-none d-inline-flex align-items-center gap-1" onClick={() => setVisor(i)}>
                        <Icono /> <span className="text-truncate" style={{ maxWidth: "16rem" }}>{a.nombre || "Archivo"}</span>
                      </button>
                      {a.puedeEliminar && (
                        <button type="button" className="btn btn-link btn-sm p-0 pe-2 text-danger" aria-label={`Quitar ${a.nombre}`} title="Quitar" disabled={!!ocupado} onClick={() => confirm("¿Quitar este archivo?") && hacer("archivo", () => apiFetch(`/incidentes/adjuntos/${a.uuid}`, { method: "DELETE" }))}><FiTrash2 /></button>
                      )}
                    </span>
                  );
                })}
                {puede.adjuntar && (
                  <BotonArchivos
                    disabled={!!ocupado}
                    texto={ocupado === "subir" ? "Subiendo..." : "Adjuntar"}
                    onElegir={(lista) => (lista.length > 10 ? setError("Sube hasta 10 archivos a la vez.") : hacer("subir", () => apiFetchFormData(`/incidentes/${uuid}/adjuntos`, formularioArchivos(lista))))}
                  />
                )}
              </div>
            </>
          )}

          {!d.reservado && (
            <>
              <Titulo>Investigación</Titulo>
              {puede.investigar ? (
                <div className="row g-2">
                  <div className="col-12 col-md-5">
                    <label className="form-label small mb-1" htmlFor="inv-resp">Responsable de investigar</label>
                    <select id="inv-resp" className="form-select form-select-sm" disabled={!puede.gestionar} value={inv.responsableUuid} onChange={(e) => setInv({ ...inv, responsableUuid: e.target.value })}>
                      <option value="">Sin asignar</option>
                      {d.responsable && !opciones.usuarios.some((u) => u.uuid === d.responsable.uuid) && <option value={d.responsable.uuid}>{d.responsable.nombre}</option>}
                      {opciones.usuarios.map((u) => <option key={u.uuid} value={u.uuid}>{u.nombre}</option>)}
                    </select>
                  </div>
                  {[
                    ["causaPreliminar", "Causa preliminar", "Lo que se cree con la información disponible"],
                    ["causaDefinitiva", "Causa definitiva", "Obligatoria para cerrar el incidente"],
                    ["conclusion", "Conclusión", "Concepto técnico y qué se cambia para que no se repita"],
                  ].map(([k, rotulo, ayuda]) => (
                    <div key={k} className="col-12">
                      <label className="form-label small mb-1" htmlFor={`inv-${k}`}>{rotulo}</label>
                      <textarea id={`inv-${k}`} className="form-control form-control-sm" rows={2} maxLength={10000} placeholder={ayuda} value={inv[k]} onChange={(e) => setInv({ ...inv, [k]: e.target.value })} />
                    </div>
                  ))}
                  <div className="col-12 text-end">
                    <button type="button" className="btn btn-brand btn-sm rounded-1" disabled={!!ocupado || !sinGuardar} onClick={() => hacer("investigacion", () => enviar("/investigacion", "PUT", inv), { conInvestigacion: true })}>
                      {ocupado === "investigacion" ? "Guardando..." : "Guardar investigación"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="row g-2">
                  <Dato rotulo="Responsable" ancho="col-12">{d.responsable?.nombre || "Sin asignar"}</Dato>
                  <Dato rotulo="Causa preliminar" ancho="col-12">{d.causaPreliminar}</Dato>
                  <Dato rotulo="Causa definitiva" ancho="col-12">{d.causaDefinitiva || "Pendiente de establecer"}</Dato>
                  <Dato rotulo="Conclusión" ancho="col-12">{d.conclusion}</Dato>
                </div>
              )}
            </>
          )}

          <Titulo>Acciones{pendientes > 0 && ` (${pendientes} por cumplir)`}</Titulo>
          {d.acciones.length === 0 && <div className="small text-secondary mb-2">Aún no hay acciones.</div>}
          {d.acciones.length > 0 && (
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-2 tabla-compacta">
                <thead className="table-light small text-secondary">
                  <tr>
                    <th className="fw-medium text-center">Cumplida</th>
                    <th className="fw-medium">Acción</th>
                    <th className="fw-medium">Responsable</th>
                    <th className="fw-medium">Fecha límite</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {d.acciones.map((a) => (
                    <tr key={a.uuid}>
                      <td className="text-center">
                        <input type="checkbox" className="form-check-input" aria-label={`Cumplida: ${a.descripcion}`} checked={a.estado === "CUMPLIDA"} disabled={!a.puedeMarcar || !!ocupado} onChange={(e) => hacer("accion", () => enviar(`/acciones/${a.uuid}`, "PATCH", { cumplida: e.target.checked }))} />
                      </td>
                      <td className="small" style={{ whiteSpace: "pre-wrap" }}>
                        {a.descripcion}
                        {a.cumplidaEn && <div className="text-secondary" style={{ fontSize: "0.72rem" }}>Cumplida por {a.cumplidaPor} · {fechaHora(a.cumplidaEn)}</div>}
                      </td>
                      <td className="small">{a.responsable?.nombre || a.responsableExterno || "—"}</td>
                      <td className={`small text-nowrap ${a.vencida ? "text-danger fw-medium" : ""}`}>{fecha(a.fechaLimite) || "—"}{a.vencida && " (vencida)"}</td>
                      <td className="text-end">
                        {puede.investigar && (
                          <button type="button" className="btn btn-link btn-sm p-0 text-danger" title="Quitar" aria-label="Quitar la acción" disabled={!!ocupado} onClick={() => confirm("¿Quitar esta acción?") && hacer("accion", () => enviar(`/acciones/${a.uuid}`, "DELETE"))}><FiTrash2 /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {puede.investigar && !accion && (
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-inline-flex align-items-center gap-1" onClick={() => setAccion(ACCION_VACIA)}><FiPlus /> Agregar acción</button>
          )}
          {accion && puede.investigar && (
            <form
              className="border rounded-2 p-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await hacer("accion", () => enviar("/acciones", "POST", accion))) setAccion(null);
              }}
            >
              <div className="row g-2 align-items-end">
                <div className="col-12">
                  <label className="form-label small mb-1" htmlFor="acc-desc">Acción</label>
                  <input id="acc-desc" className="form-control form-control-sm" required minLength={3} maxLength={1000} placeholder="Ej. Descargar los registros de vuelo" value={accion.descripcion} onChange={(e) => setAccion({ ...accion, descripcion: e.target.value })} />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label small mb-1" htmlFor="acc-resp">Responsable (usuario)</label>
                  <select id="acc-resp" className="form-select form-select-sm" value={accion.responsableUuid} onChange={(e) => setAccion({ ...accion, responsableUuid: e.target.value, responsableExterno: "" })}>
                    <option value="">Ninguno</option>
                    {opciones.usuarios.map((u) => <option key={u.uuid} value={u.uuid}>{u.nombre}</option>)}
                  </select>
                </div>
                <div className="col-12 col-md-3">
                  <label className="form-label small mb-1" htmlFor="acc-ext">o un externo</label>
                  <input id="acc-ext" className="form-control form-control-sm" maxLength={150} placeholder="Ej. taller" disabled={!!accion.responsableUuid} value={accion.responsableExterno} onChange={(e) => setAccion({ ...accion, responsableExterno: e.target.value })} />
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small mb-1" htmlFor="acc-fecha">Fecha límite</label>
                  <input id="acc-fecha" type="date" className="form-control form-control-sm" value={accion.fechaLimite} onChange={(e) => setAccion({ ...accion, fechaLimite: e.target.value })} />
                </div>
                <div className="col-12 col-md-3 d-flex gap-2 justify-content-end">
                  <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setAccion(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={!!ocupado}>Agregar</button>
                </div>
              </div>
            </form>
          )}

          {error && <div className="alert alert-danger py-2 small mt-3 mb-0">{error}</div>}
          {!abierto && <div className="small text-secondary border-top mt-3 pt-2">Cerrado el {fechaHora(d.cerradoEn)}{d.cerradoPor ? ` por ${d.cerradoPor}` : ""}.</div>}
          {puede.gestionar && (
            <div className="d-flex flex-wrap align-items-center justify-content-end gap-2 mt-3 pt-2 border-top">
              {abierto ? (
                <>
                  {pendientes > 0 && <span className="small text-secondary me-auto">Para cerrar, primero deben cumplirse las acciones.</span>}
                  {d.equipo?.estado === "FUERA_SERVICIO" && pendientes === 0 && (
                    <div className="form-check mb-0 me-auto">
                      <input id="inc-operativo" type="checkbox" className="form-check-input" checked={equipoOperativo} onChange={(e) => setEquipoOperativo(e.target.checked)} />
                      <label htmlFor="inc-operativo" className="form-check-label small">Al cerrar, dejar {d.equipo.codigo} operativo</label>
                    </div>
                  )}
                  <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={!!ocupado || pendientes > 0} onClick={cerrarIncidente}>
                    <FiCheckCircle /> {ocupado === "cerrar" ? "Cerrando..." : "Cerrar incidente"}
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-1" disabled={!!ocupado} onClick={() => hacer("reabrir", () => enviar("/reabrir", "POST"), { conInvestigacion: true })}><FiRotateCcw /> Reabrir</button>
              )}
            </div>
          )}
        </>
      )}
      {visor !== null && <VisorArchivos lista={d.adjuntos} inicio={visor} onClose={() => setVisor(null)} />}
    </ModalShell>
  );
}
