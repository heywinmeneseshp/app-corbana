"use client";

import { useState } from "react";
import { FiSend, FiX } from "react-icons/fi";
import { apiFetch, apiFetchFormData } from "@/lib/api";
import ModalShell from "@/components/ModalShell";
import HoraMilitar from "@/components/HoraMilitar";
import CopiasUsuarios from "./CopiasUsuarios";
import { BotonArchivos, GRAVEDADES, MAX_ARCHIVOS, TIPOS, formularioArchivos } from "./comunes";

const hoy = () => new Date().toLocaleDateString("en-CA");
const inicial = (d) => ({
  tipo: d?.tipo || "",
  gravedad: d?.gravedad || "",
  fecha: d?.fecha || hoy(),
  hora: d?.hora || "",
  lugar: d?.lugar || "",
  destino: d?.destino ? `${d.destino.tipo}:${d.destino.uuid}` : "",
  titulo: d?.titulo || "",
  descripcion: d?.descripcion || "",
  personas: d?.personas || "",
  hayLesionados: d?.hayLesionados || false,
  lesionados: d?.lesionados || "",
  danos: d?.danos || "",
  atencionInmediata: d?.atencionInmediata || "",
  equipoUuid: d?.equipo?.uuid || "",
  equipoFueraServicio: d?.equipoFueraServicio || false,
  copiasUuids: (d?.copias || []).map((u) => u.uuid),
});

// Agrega a la lista la opción ya guardada si no viene (equipo dado de baja, finca fuera del alcance...).
const conActual = (lista, actual) => (actual && !lista.some((x) => x.uuid === actual.uuid) ? [actual, ...lista] : lista);

// Reporte de un incidente (nuevo, o edición con `incidente`). `onGuardado(detalle, avisoArchivos)`.
export default function ReporteModal({ incidente, opciones, onClose, onGuardado }) {
  const [form, setForm] = useState(() => inicial(incidente));
  const [uuid] = useState(() => crypto.randomUUID()); // evita duplicar el reporte si el envío se repite
  const [archivos, setArchivos] = useState([]);
  const [guardando, setGuardando] = useState("");
  const [error, setError] = useState("");
  const poner = (c) => setForm((f) => ({ ...f, ...c }));
  const campo = (k) => ({ value: form[k], onChange: (e) => poner({ [k]: e.target.value }) });

  const destinos = ["FINCA", "LUGAR"].map((tipo) => ({
    tipo,
    rotulo: tipo === "FINCA" ? "Fincas" : "Otros lugares",
    lista: conActual(tipo === "FINCA" ? opciones.fincas : opciones.lugares, incidente?.destino?.tipo === tipo ? incidente.destino : null),
  }));
  const equipos = conActual(opciones.equipos, incidente?.equipo);

  async function guardar(e) {
    e.preventDefault();
    setError("");
    const [tipo, destinoUuid] = form.destino.split(":");
    const datos = { ...form, destino: form.destino ? { tipo, uuid: destinoUuid } : null };
    try {
      // Al editar, los archivos van primero: si se envía a otra finca, quien edita puede dejar de tener acceso.
      if (incidente && archivos.length) {
        setGuardando("Subiendo archivos...");
        await apiFetchFormData(`/incidentes/${incidente.uuid}/adjuntos`, formularioArchivos(archivos));
        setArchivos([]);
      }
      setGuardando("Guardando...");
      let d = incidente
        ? await apiFetch(`/incidentes/${incidente.uuid}`, { method: "PUT", body: JSON.stringify(datos) })
        : await apiFetch("/incidentes", { method: "POST", body: JSON.stringify({ uuid, ...datos }) });
      let aviso = "";
      if (!incidente && archivos.length) {
        setGuardando("Subiendo archivos...");
        try {
          d = await apiFetchFormData(`/incidentes/${d.uuid}/adjuntos`, formularioArchivos(archivos));
        } catch (err) {
          aviso = `El reporte se guardó, pero los archivos no se subieron: ${err.message} Vuelve a adjuntarlos aquí.`;
        }
      }
      onGuardado(d, aviso);
    } catch (err) {
      setError(err.message);
      setGuardando("");
    }
  }

  return (
    <ModalShell title={incidente ? `Editar incidente N.° ${incidente.numero}` : "Reportar incidente"} onClose={onClose} width="52rem" height="92vh">
      <form onSubmit={guardar}>
        <div className="row g-2">
          <div className="col-12 col-md-4">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-tipo">Tipo *</label>
            <select id="inc-tipo" className="form-select form-select-sm" required {...campo("tipo")} onChange={(e) => poner({ tipo: e.target.value, ...(e.target.value === "ACCIDENTE_TRABAJO" ? { hayLesionados: true } : e.target.value === "INCIDENTE" ? { hayLesionados: false } : {}) })}>
              <option value="">Elige</option>
              {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-grav">Gravedad *</label>
            <select id="inc-grav" className="form-select form-select-sm" required {...campo("gravedad")}>
              <option value="">Elige</option>
              {GRAVEDADES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-fecha">Fecha *</label>
            <input id="inc-fecha" type="date" className="form-control form-control-sm" required max={hoy()} {...campo("fecha")} />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Hora (24 h)</label>
            <HoraMilitar value={form.hora} onChange={(hora) => poner({ hora })} />
          </div>

          <div className="col-12 col-md-6">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-lugar">Lugar *</label>
            <input id="inc-lugar" className="form-control form-control-sm" required minLength={2} maxLength={200} placeholder="Ej. finca Banafe, lote 5, cerca del canal" {...campo("lugar")} />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-destino">Enviar a</label>
            <select id="inc-destino" className="form-select form-select-sm" {...campo("destino")}>
              <option value="">Todos los que gestionan incidentes</option>
              {destinos.filter((g) => g.lista.length > 0).map((g) => (
                <optgroup key={g.tipo} label={g.rotulo}>
                  {g.lista.map((x) => <option key={x.uuid} value={`${g.tipo}:${x.uuid}`}>{x.nombre}</option>)}
                </optgroup>
              ))}
            </select>
            <div className="form-text mt-0">Lo investiga y gestiona quien tenga el permiso y esa finca o lugar asignado.</div>
          </div>

          <div className="col-12">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-titulo">Título *</label>
            <input id="inc-titulo" className="form-control form-control-sm" required minLength={3} maxLength={200} placeholder="Ej. Caída del dron EVA 01" {...campo("titulo")} />
          </div>
          <div className="col-12">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-desc">Qué pasó *</label>
            <textarea id="inc-desc" className="form-control form-control-sm" required minLength={3} maxLength={10000} rows={5} placeholder="Cuenta los hechos en orden: qué se estaba haciendo, qué ocurrió y cómo terminó" {...campo("descripcion")} />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-personas">Personas involucradas y testigos</label>
            <textarea id="inc-personas" className="form-control form-control-sm" maxLength={2000} rows={2} placeholder="Nombre y función (piloto, operario, testigo)" {...campo("personas")} />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-danos">Daños</label>
            <textarea id="inc-danos" className="form-control form-control-sm" maxLength={5000} rows={2} placeholder="Qué se dañó o se perdió" {...campo("danos")} />
          </div>
          <div className="col-12">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-atencion">Qué se hizo en el momento</label>
            <textarea id="inc-atencion" className="form-control form-control-sm" maxLength={5000} rows={2} placeholder="Primeros auxilios, se detuvo la operación, se avisó a..." {...campo("atencionInmediata")} />
          </div>

          <div className="col-12">
            <div className="form-check mb-0">
              <input id="inc-les" type="checkbox" className="form-check-input" checked={form.hayLesionados} disabled={form.tipo === "INCIDENTE"} onChange={(e) => poner({ hayLesionados: e.target.checked })} />
              <label htmlFor="inc-les" className="form-check-label small fw-medium">Hubo personas lesionadas</label>
            </div>
            {form.hayLesionados && (
              <div className="mt-1">
                <textarea className="form-control form-control-sm" aria-label="Lesionados" maxLength={3000} rows={2} placeholder="Quién, qué lesión tuvo y a dónde se remitió" {...campo("lesionados")} />
                <div className="form-text mt-0">Dato reservado: lo ven solo quien reporta, quien investiga y quien gestiona los incidentes; los usuarios en copia no.</div>
              </div>
            )}
          </div>

          <div className="col-12 col-md-6">
            <label className="form-label small fw-medium mb-1" htmlFor="inc-equipo">Equipo afectado</label>
            <select id="inc-equipo" className="form-select form-select-sm" value={form.equipoUuid} onChange={(e) => poner({ equipoUuid: e.target.value, ...(e.target.value ? {} : { equipoFueraServicio: false }) })}>
              <option value="">Ninguno</option>
              {equipos.map((e) => <option key={e.uuid} value={e.uuid}>{e.codigo} · {e.nombre}</option>)}
            </select>
          </div>
          {form.equipoUuid && (
            <div className="col-12 col-md-6 d-flex align-items-end">
              <div className="form-check mb-1">
                <input id="inc-fuera" type="checkbox" className="form-check-input" checked={form.equipoFueraServicio} onChange={(e) => poner({ equipoFueraServicio: e.target.checked })} />
                <label htmlFor="inc-fuera" className="form-check-label small">El equipo quedó fuera de servicio</label>
              </div>
            </div>
          )}

          <div className="col-12">
            <CopiasUsuarios usuarios={opciones.usuarios} actuales={incidente?.copias || []} value={form.copiasUuids} onChange={(copiasUuids) => poner({ copiasUuids })} />
          </div>

          <div className="col-12">
            <BotonArchivos onElegir={(n) => setArchivos((a) => [...a, ...n].slice(0, MAX_ARCHIVOS))} disabled={archivos.length >= MAX_ARCHIVOS} texto="Adjuntar fotos, videos o documentos" />
            {archivos.length > 0 && (
              <div className="d-flex flex-wrap gap-1 mt-1">
                {archivos.map((a, i) => (
                  <span key={`${a.name}-${i}`} className="badge rounded-1 fw-normal text-dark border d-inline-flex align-items-center gap-1" style={{ background: "#f8fafc" }}>
                    {a.name}
                    <button type="button" className="btn btn-link btn-sm p-0 text-secondary lh-1" aria-label={`Quitar ${a.name}`} onClick={() => setArchivos(archivos.filter((_, j) => j !== i))}><FiX /></button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {error && <div className="alert alert-danger py-2 small mt-2 mb-0">{error}</div>}
        <div className="d-flex gap-2 justify-content-end mt-3 pt-2 border-top">
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={onClose} disabled={!!guardando}>Cancelar</button>
          <button type="submit" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={!!guardando}>
            <FiSend /> {guardando || (incidente ? "Guardar" : "Reportar")}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
