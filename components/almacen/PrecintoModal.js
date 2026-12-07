"use client";

// Precinto de seguridad de un almacén (p. ej. un contenedor).
// modo "cerrar": se pone un precinto nuevo (serial + fotos con cámara + firma).
// modo "abrir": se revisa el precinto contra el del último cierre (se ven sus datos y fotos); si no coincide o está roto,
// queda como novedad (observación obligatoria) y se avisa a los supervisores. Se puede abrir igual.
// La firma es la del perfil del usuario; si aún no tiene, se le pide dibujarla una vez.
import { useState } from "react";
import ModalShell from "@/components/ModalShell";
import FirmaDibujoModal from "@/components/FirmaDibujoModal";
import { FotoSello, SelectorFoto } from "@/components/aspersion/SelloDronModal";
import { apiFetchFormData } from "@/lib/api";

const nombre = (u) => (u ? [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario : "—");
const fechaHora = (v) => (v ? new Date(v).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "—");
const normalizar = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const nuevoUuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`);

export const rutaArchivoPrecinto = (eventoUuid, { indice = 0, firma = false } = {}) =>
  `/inventarios/almacenes/precintos/archivos/${eventoUuid}${firma ? "?firma=1" : indice ? `?i=${indice}` : ""}`;

export default function PrecintoModal({ modo, almacen, estado, onClose, onListo }) {
  const [serial, setSerial] = useState("");
  const [fotos, setFotos] = useState([]);
  const [roto, setRoto] = useState(false);
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [pedirFirma, setPedirFirma] = useState(false);
  // Mismo uuid en los reintentos (p. ej. tras dibujar la firma): la API no duplica el registro.
  const [uuid] = useState(nuevoUuid);

  const cierre = estado?.ultimoCierre;
  const abrir = modo === "abrir";
  const noCoincide = abrir && serial.trim() && (!cierre || normalizar(serial) !== normalizar(cierre.serial));
  const novedad = abrir && (roto || noCoincide);

  async function enviar(firma) {
    setError("");
    if (!serial.trim()) return setError("Escribe el serial del precinto.");
    if (!fotos.length) return setError("Toma al menos una foto del precinto.");
    if (novedad && !observacion.trim()) return setError("Describe la novedad del precinto.");
    setGuardando(true);
    try {
      const fd = new FormData();
      fd.append("uuid", uuid);
      fd.append("serial", serial.trim());
      if (observacion.trim()) fd.append("observacion", observacion.trim());
      if (abrir) fd.append("precintoRoto", String(roto));
      fd.append("realizadoEn", new Date().toISOString());
      fd.append("metaFotos", JSON.stringify(fotos.map((f) => f.meta)));
      if (firma) fd.append("firma", firma);
      fotos.forEach((f) => fd.append("foto", f.file));
      const r = await apiFetchFormData(`/inventarios/almacenes/${almacen.uuid}/precinto/${abrir ? "abrir" : "cerrar"}`, fd);
      setPedirFirma(false);
      onListo?.(r);
    } catch (err) {
      if ((err.errores || []).some((e) => e.message === "FIRMA_REQUERIDA")) setPedirFirma(true);
      else setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  if (pedirFirma) {
    return (
      <FirmaDibujoModal
        texto="Es la primera vez que firmas: dibuja tu firma. Quedará guardada en tu perfil."
        guardando={guardando}
        onGuardar={(dataUrl) => enviar(dataUrl)}
        onCancelar={() => setPedirFirma(false)}
      />
    );
  }

  return (
    <ModalShell title={`${abrir ? "Abrir" : "Cerrar con precinto"} · ${almacen.nombre}`} onClose={onClose} width="36rem" height="auto">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
      >
        {abrir && (
          <div className="border rounded-3 p-2 mb-3 small bg-body-tertiary">
            {cierre ? (
              <>
                <div>
                  Precinto del cierre: <strong>{cierre.serial}</strong>
                </div>
                <div className="text-secondary">
                  Cerró {nombre(cierre.registradoPor)} · {fechaHora(cierre.realizadoEn)}
                </div>
                <div className="d-flex flex-wrap gap-2 mt-2">
                  {Array.from({ length: cierre.fotos || 1 }, (_, i) => (
                    <div key={i} style={{ width: 130 }}>
                      <FotoSello uuid={cierre.uuid} indice={i} ruta={rutaArchivoPrecinto(cierre.uuid, { indice: i })} />
                    </div>
                  ))}
                </div>
                <div className="text-secondary mt-1">Compara con el precinto como está ahora: que el serial coincida y que no esté roto.</div>
              </>
            ) : (
              <span className="text-warning-emphasis">No hay un cierre registrado antes: quedará como novedad.</span>
            )}
          </div>
        )}

        <label className="form-label small mb-1">{abrir ? "Serial del precinto que encontraste" : "Serial del precinto nuevo"}</label>
        <input className="form-control form-control-sm mb-2" value={serial} onChange={(e) => setSerial(e.target.value)} autoFocus />
        {noCoincide && cierre && <div className="small text-danger mb-2">No coincide con el del cierre ({cierre.serial}).</div>}

        {abrir && (
          <div className="form-check mb-2">
            <input className="form-check-input" type="checkbox" id="precinto-roto" checked={roto} onChange={(e) => setRoto(e.target.checked)} />
            <label className="form-check-label small" htmlFor="precinto-roto">
              El precinto está roto o manipulado
            </label>
          </div>
        )}

        <label className="form-label small mb-1">Foto{abrir ? " del precinto" : " del precinto puesto"} (1 a 3, con la cámara)</label>
        <SelectorFoto fotos={fotos} onFotos={setFotos} />

        <label className="form-label small mb-1 mt-2">{novedad ? "Novedad (obligatoria)" : "Observación (opcional)"}</label>
        <textarea className={`form-control form-control-sm ${novedad ? "border-danger" : ""}`} rows={2} value={observacion} onChange={(e) => setObservacion(e.target.value)} />

        <div className="small text-secondary mt-2">Se firma con tu firma registrada y queda la fecha y hora de ahora.</div>
        {error && <div className="alert alert-danger py-2 small mt-2 mb-0">{error}</div>}
        <div className="d-flex justify-content-end gap-2 mt-3">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className={`btn btn-sm ${novedad ? "btn-danger" : "btn-primary"}`} disabled={guardando}>
            {guardando ? "Guardando…" : abrir ? (novedad ? "Registrar apertura con novedad" : "Registrar apertura") : "Registrar cierre"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
