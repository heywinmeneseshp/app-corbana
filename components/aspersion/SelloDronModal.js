"use client";

// Aspersión con dron: preparar y sellar la mezcla (salen los insumos y entra la mezcla al inventario; la ejecución la saca), verificar el sello antes de asperjar y resolver novedades.
// modo: "preparar" | "verificar" | "resolver" | "revertir".
// Quien verifica ve serial, fecha, hora y las fotos que tomó quien preparó, para comparar con el sello como está ahora.
import { useEffect, useMemo, useRef, useState } from "react";
import { FiCamera, FiPaperclip, FiX } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import StockInsuficienteModal from "@/components/StockInsuficienteModal";
import { apiFetch, apiFetchFormData, apiFetchBlob } from "@/lib/api";
import { hasPermission } from "@/lib/auth";

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ahora = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const nombre = (u) => (u ? [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario : "—");
const fechaHora = (v) => (v ? new Date(v).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "—");

const TITULOS = {
  preparar: "Preparar y sellar la mezcla",
  verificar: "Verificar el sello",
  resolver: "Resolver novedad del sello",
  revertir: "Revertir la preparación",
  resellar: "Volver a sellar la mezcla",
};

// Foto protegida del sello o de una verificación (la ven quienes verifican/ejecutan y quienes resuelven novedades).
// `ruta`: otra ruta protegida (p. ej. fotos y firmas de los precintos de almacén) en vez de la del sello.
export function FotoSello({ uuid, titulo, indice = 0, ruta }) {
  const [url, setUrl] = useState(null);
  const [ampliada, setAmpliada] = useState(false);
  useEffect(() => {
    if (!ampliada) return;
    const onKey = (e) => e.key === "Escape" && setAmpliada(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ampliada]);
  useEffect(() => {
    let objUrl = null;
    apiFetchBlob(ruta || `/aspersiones/sellos/fotos/${uuid}${indice ? `?i=${indice}` : ""}`)
      .then((b) => {
        objUrl = URL.createObjectURL(b);
        setUrl(objUrl);
      })
      .catch(() => setUrl(""));
    return () => objUrl && URL.revokeObjectURL(objUrl);
  }, [uuid, indice, ruta]);
  return (
    <div className="text-center">
      <div className="small text-secondary mb-1">{titulo}</div>
      {url === null ? (
        <div className="small text-secondary">Cargando foto…</div>
      ) : url ? (
        <>
          <img src={url} alt={titulo} className="rounded-3 border" role="button" title="Ver en grande" onClick={() => setAmpliada(true)} style={{ maxWidth: "100%", maxHeight: 220, objectFit: "contain", cursor: "zoom-in" }} />
          {ampliada && (
            <div
              className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
              style={{ backgroundColor: "rgba(0,0,0,0.85)", zIndex: 2000 }}
              onClick={() => setAmpliada(false)}
            >
              <button
                type="button"
                className="btn btn-light rounded-circle position-absolute d-flex align-items-center justify-content-center p-0"
                style={{ top: 16, right: 16, width: 40, height: 40 }}
                onClick={() => setAmpliada(false)}
              >
                <FiX size={20} />
              </button>
              <img src={url} alt={titulo} style={{ maxWidth: "90%", maxHeight: "85vh", objectFit: "contain" }} onClick={(e) => e.stopPropagation()} />
            </div>
          )}
        </>
      ) : (
        <div className="small text-danger">No se pudo cargar la foto</div>
      )}
    </div>
  );
}

export const MAX_FOTOS_SELLO = 3;

// Ubicación del equipo al tomar la foto (la API la estampa dentro de la imagen con la fecha y la hora). Sin permiso: null.
function ubicacionActual() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, precision: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  });
}

// Fotos del sello (1 obligatoria, hasta 3) con la cámara del equipo. Cada foto lleva la ubicación, la fecha y la hora en que se
// tomó, y la API las estampa dentro de la imagen. `fotos`: [{ file, meta }].
// `permitirAdjuntar`: también deja subir imágenes guardadas; van marcadas como adjuntas (meta.adjunta) y la API lo escribe en la
// foto en vez de una ubicación y hora de captura que no son reales.
export function SelectorFoto({ fotos, onFotos, permitirAdjuntar = false }) {
  const onFoto = async (file) => {
    const capturadaEn = new Date().toISOString();
    const ubic = await ubicacionActual();
    onFotos((prev) => [...prev, { file, meta: { ...(ubic || {}), capturadaEn } }].slice(0, MAX_FOTOS_SELLO));
  };
  const onAdjuntar = (archivos) => {
    const nuevas = Array.from(archivos || [])
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ file, meta: { adjunta: true, nombre: file.name } }));
    onFotos((prev) => [...prev, ...nuevas].slice(0, MAX_FOTOS_SELLO));
  };
  const inputAdjRef = useRef(null);
  const lleno = fotos.length >= MAX_FOTOS_SELLO;
  const [camara, setCamara] = useState(false);
  const [errorCam, setErrorCam] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const inputCamRef = useRef(null);
  const previews = useMemo(() => fotos.map((f) => URL.createObjectURL(f.file)), [fotos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const detener = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamara(false);
  };
  useEffect(() => detener, []);

  // El stream se conecta cuando el <video> ya está en la página (antes se hacía con un setTimeout y a veces quedaba en negro).
  const conectarVideo = (el) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {});
    }
  };

  async function abrirCamara() {
    setErrorCam("");
    // Sin cámara accesible por el navegador (p. ej. sin HTTPS): el selector de archivo con captura abre la cámara en el celular.
    if (!navigator.mediaDevices?.getUserMedia) return inputCamRef.current?.click();
    try {
      // `ideal`: en un computador (sin cámara trasera) usa la que haya, sin fallar.
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      setCamara(true);
    } catch {
      setErrorCam("No se pudo abrir la cámara. Revisa que el navegador tenga permiso para usarla.");
    }
  }

  function capturar() {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d").drawImage(v, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) onFoto(new File([blob], `sello_${Date.now()}.jpg`, { type: "image/jpeg" }));
        detener();
      },
      "image/jpeg",
      0.85,
    );
  }

  return (
    <div>
      {camara ? (
        <div className="text-center">
          <video ref={conectarVideo} autoPlay playsInline muted className="rounded-3 border w-100" style={{ maxHeight: 260, background: "#000" }} />
          <div className="d-flex justify-content-center gap-2 mt-2">
            <button type="button" className="btn btn-sm btn-outline-secondary rounded-3" onClick={detener}>
              Cancelar
            </button>
            <button type="button" className="btn btn-sm btn-brand rounded-3 d-flex align-items-center gap-1" onClick={capturar}>
              <FiCamera /> Capturar
            </button>
          </div>
        </div>
      ) : (
        <>
          {previews.length > 0 && (
            <div className="d-flex flex-wrap gap-2 mb-2">
              {previews.map((u, i) => (
                <div key={u} className="position-relative">
                  <img src={u} alt={`Foto ${i + 1} del sello`} className="rounded-3 border" style={{ width: 110, height: 110, objectFit: "cover" }} />
                  <button
                    type="button"
                    className="btn btn-sm btn-light border rounded-circle position-absolute top-0 end-0 p-0 d-flex align-items-center justify-content-center"
                    style={{ width: 22, height: 22, margin: 3 }}
                    title="Quitar foto"
                    onClick={() => onFotos((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <FiX size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          {lleno ? (
            <div className="small text-secondary">Máximo {MAX_FOTOS_SELLO} fotos.</div>
          ) : (
            <div className="d-flex gap-2 align-items-center">
              <button type="button" className="btn btn-sm btn-outline-success rounded-3 btn-compacto-movil d-flex align-items-center gap-1" onClick={abrirCamara}>
                <FiCamera /> {fotos.length ? "Tomar otra" : "Tomar foto"}
              </button>
              {permitirAdjuntar && (
                <button type="button" className="btn btn-sm btn-outline-secondary rounded-3 btn-compacto-movil d-flex align-items-center gap-1" onClick={() => inputAdjRef.current?.click()}>
                  <FiPaperclip /> Adjuntar
                </button>
              )}
              <span className="small text-secondary">
                {fotos.length}/{MAX_FOTOS_SELLO}
              </span>
            </div>
          )}
        </>
      )}
      <input ref={inputCamRef} type="file" accept="image/*" capture="environment" className="d-none" onChange={(e) => { if (e.target.files?.[0]) onFoto(e.target.files[0]); e.target.value = ""; }} />
      {permitirAdjuntar && (
        <input ref={inputAdjRef} type="file" accept="image/*" multiple className="d-none" onChange={(e) => { onAdjuntar(e.target.files); e.target.value = ""; }} />
      )}
      <div className="form-text small">
        {permitirAdjuntar
          ? "Con la cámara, la ubicación, la fecha y la hora quedan escritas dentro de la foto. Las adjuntadas quedan marcadas como «Foto adjuntada»."
          : "Solo con la cámara. La ubicación, la fecha y la hora quedan escritas dentro de la foto."}
      </div>
      {errorCam && <div className="small text-danger mt-1">{errorCam}</div>}
    </div>
  );
}

/** Resumen del sello para el detalle de la aspersión. */
export function ResumenSello({ sello, bloqueada }) {
  if (!sello) return null;
  const verFotos = ["resolver_novedad", "verificar_sello", "ejecutar"].some((p) => hasPermission(`sanidad_vegetal.aspersiones.${p}`));
  return (
    <div className="rounded-3 p-2 small" style={{ backgroundColor: bloqueada ? "#fef2f2" : "#f0fdf4" }}>
      <div className="fw-semibold mb-1" style={{ color: bloqueada ? "#b91c1c" : "#166534" }}>
        Sello de la mezcla{bloqueada ? " · bloqueada por novedad" : sello.verificada ? " · verificado" : " · pendiente de verificar"}
      </div>
      <div>
        Serial <strong>{sello.serial}</strong> · {String(sello.fechaSello).slice(0, 10)} {sello.horaSello} · sellado por {nombre(sello.selladoPor)}
      </div>
      {sello.verificaciones?.length > 0 && (
        <ul className="mb-0 mt-1 ps-3">
          {sello.verificaciones.map((v) => (
            <li key={v.uuid}>
              {v.resultado === "NORMAL" ? "Normal" : <span className="text-danger fw-semibold">Con novedad</span>} · {nombre(v.verificadoPor)} · {fechaHora(v.verificadoEn)}
              {v.observacion ? ` · ${v.observacion}` : ""}
              {v.resueltaEn ? ` · resuelta: ${v.resolucion}` : ""}
            </li>
          ))}
        </ul>
      )}
      {verFotos && (
        <div className="d-flex flex-wrap gap-3 mt-2">
          {Array.from({ length: sello.fotos || 1 }, (_, i) => (
            <div key={`s${i}`} style={{ width: 160 }}>
              <FotoSello uuid={sello.fotoUuid} indice={i} titulo={`Al sellar${sello.fotos > 1 ? ` (${i + 1})` : ""}`} />
            </div>
          ))}
          {sello.verificaciones?.slice(0, 3).flatMap((v) =>
            Array.from({ length: v.fotos || 1 }, (_, i) => (
              <div key={`${v.uuid}-${i}`} style={{ width: 160 }}>
                <FotoSello uuid={v.uuid} indice={i} titulo={`Verificación ${fechaHora(v.verificadoEn)}${v.fotos > 1 ? ` (${i + 1})` : ""}`} />
              </div>
            )),
          )}
        </div>
      )}
    </div>
  );
}

export default function SelloDronModal({ modo, aspersion: a, onClose, onListo }) {
  const [serial, setSerial] = useState("");
  const [fecha, setFecha] = useState(hoy());
  const [hora, setHora] = useState(ahora());
  const [fotos, setFotos] = useState([]);
  const [resultado, setResultado] = useState("NORMAL");
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [advertencias, setAdvertencias] = useState(null);
  const sello = a?.sello;

  async function enviar(forzar = false) {
    setError("");
    if ((modo === "preparar" || modo === "resellar" || modo === "verificar") && !fotos.length) return setError("Toma o adjunta al menos una foto del sello.");
    if ((modo === "preparar" || modo === "resellar") && !serial.trim()) return setError("Escribe el serial del sello.");
    if (modo === "verificar" && resultado === "NOVEDAD" && !texto.trim()) return setError("Describe la novedad del sello.");
    if ((modo === "resolver" || modo === "revertir") && texto.trim().length < 3) return setError("Escribe el motivo.");
    setGuardando(true);
    try {
      let r;
      if (modo === "resellar") {
        const fd = new FormData();
        fd.append("serial", serial.trim());
        fd.append("fechaSello", fecha);
        fd.append("horaSello", hora);
        fotos.forEach((f) => fd.append("foto", f.file));
        fd.append("metaFotos", JSON.stringify(fotos.map((f) => f.meta)));
        r = await apiFetchFormData(`/aspersiones/${a.uuid}/resellar`, fd);
      } else if (modo === "preparar") {
        const fd = new FormData();
        fd.append("serial", serial.trim());
        fd.append("fechaSello", fecha);
        fd.append("horaSello", hora);
        fd.append("forzarSaldoNegativo", forzar ? "true" : "false");
        fotos.forEach((f) => fd.append("foto", f.file));
        fd.append("metaFotos", JSON.stringify(fotos.map((f) => f.meta)));
        r = await apiFetchFormData(`/aspersiones/${a.uuid}/preparar`, fd);
        if (r?.requiereConfirmacion) {
          setAdvertencias(r.advertencias || []);
          return;
        }
      } else if (modo === "verificar") {
        const fd = new FormData();
        fd.append("resultado", resultado);
        if (texto.trim()) fd.append("observacion", texto.trim());
        fotos.forEach((f) => fd.append("foto", f.file));
        fd.append("metaFotos", JSON.stringify(fotos.map((f) => f.meta)));
        r = await apiFetchFormData(`/aspersiones/${a.uuid}/verificar-sello`, fd);
      } else if (modo === "resolver") {
        r = await apiFetch(`/aspersiones/${a.uuid}/resolver-novedad`, { method: "POST", body: JSON.stringify({ resolucion: texto.trim() }) });
      } else {
        r = await apiFetch(`/aspersiones/${a.uuid}/revertir-preparacion`, { method: "POST", body: JSON.stringify({ motivo: texto.trim() }) });
      }
      onListo?.(r?.aspersion || r);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  if (advertencias) {
    return (
      <StockInsuficienteModal
        advertencias={advertencias}
        onCancelar={() => setAdvertencias(null)}
        onContinuar={() => {
          setAdvertencias(null);
          enviar(true);
        }}
        textoContinuar="Preparar de todas formas"
      />
    );
  }

  return (
    <ModalShell title={modo === "preparar" && a.insumosDescontados ? "Sellar de nuevo el tanque" : TITULOS[modo]} onClose={onClose} width="34rem" height="auto">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar(false);
        }}
      >
        <div className="rounded-3 p-2 mb-3 small" style={{ backgroundColor: "#f0fdf4" }}>
          <strong>{a.numero}</strong> · {a.finca?.nombre} · {Number(a.hectareas)} ha · Dron
        </div>

        {(modo === "preparar" || modo === "resellar") && (
          <>
            {modo === "resellar" ? (
            <p className="small text-secondary">
              Se cambia el sello de la mezcla por uno nuevo (sello actual: <strong>{sello?.serial}</strong>). <strong>No se mueve inventario.</strong> Antes de ejecutar hay que verificar el sello nuevo.
            </p>
            ) : a.insumosDescontados ? (
            <p className="small text-secondary">
              Parte restante de una aspersión parcial: <strong>la mezcla ya salió del inventario</strong>, no se descuenta otra vez. Sella de nuevo el tanque con lo que quedó y registra el sello nuevo; antes de ejecutar se verifica.
            </p>
            ) : (
            <p className="small text-secondary">
              Al preparar (preejecución) <strong>salen del inventario los insumos y entra al inventario la mezcla preparada</strong>; la mezcla sale al ejecutar. Ponle el sello y registra sus datos y una foto.
            </p>
            )}
            <div className="mb-2">
              <label className="form-label small fw-medium mb-1">Serial del sello *</label>
              <input className="form-control form-control-sm rounded-3" value={serial} maxLength={100} onChange={(e) => setSerial(e.target.value)} autoFocus />
            </div>
            <div className="row g-2 mb-2">
              <div className="col-6">
                <label className="form-label small fw-medium mb-1">Fecha *</label>
                <input type="date" className="form-control form-control-sm rounded-3" value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </div>
              <div className="col-6">
                <label className="form-label small fw-medium mb-1">Hora *</label>
                <input type="time" className="form-control form-control-sm rounded-3" value={hora} onChange={(e) => setHora(e.target.value)} />
              </div>
            </div>
          </>
        )}

        {(modo === "verificar" || modo === "resolver") && sello && (
          <div className="rounded-3 border p-2 mb-3 small">
            <div className="text-secondary">Datos del sello registrados al preparar</div>
            <div>
              Serial <strong>{sello.serial}</strong> · {String(sello.fechaSello).slice(0, 10)} · {sello.horaSello}
            </div>
          </div>
        )}

        {modo === "verificar" && (
          <>
            <p className="small text-secondary">Revisa que el serial coincida y que el sello no esté roto ni adulterado. Toma una foto del sello como está ahora.</p>
            <div className="mb-2">
              <div className="form-check form-check-inline">
                <input className="form-check-input" type="radio" id="sello-normal" checked={resultado === "NORMAL"} onChange={() => setResultado("NORMAL")} />
                <label className="form-check-label small" htmlFor="sello-normal">
                  Está normal
                </label>
              </div>
              <div className="form-check form-check-inline">
                <input className="form-check-input" type="radio" id="sello-novedad" checked={resultado === "NOVEDAD"} onChange={() => setResultado("NOVEDAD")} />
                <label className="form-check-label small text-danger" htmlFor="sello-novedad">
                  Tiene novedad
                </label>
              </div>
            </div>
            {resultado === "NOVEDAD" && (
              <div className="mb-2">
                <label className="form-label small fw-medium mb-1">¿Qué novedad tiene? *</label>
                <textarea className="form-control form-control-sm rounded-3" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} />
                <div className="form-text small">La aspersión quedará bloqueada hasta que un supervisor la resuelva.</div>
              </div>
            )}
          </>
        )}

        {(modo === "preparar" || modo === "resellar" || modo === "verificar") && (
          <div className="mb-2">
            <label className="form-label small fw-medium mb-1">Fotos del sello * <span className="fw-normal text-secondary">(1 obligatoria, hasta 3)</span></label>
            <SelectorFoto fotos={fotos} onFotos={setFotos} permitirAdjuntar={modo === "preparar" || modo === "resellar"} />
          </div>
        )}

        {modo === "resolver" && (
          <>
            {sello && <ResumenSello sello={sello} bloqueada />}
            <div className="my-2">
              <label className="form-label small fw-medium mb-1">Resolución *</label>
              <textarea className="form-control form-control-sm rounded-3" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} />
              <div className="form-text small">
                Se desbloquea y habrá que volver a verificar el sello. Si el sello fue adulterado, mejor revierte la preparación.
              </div>
            </div>
          </>
        )}

        {modo === "revertir" && (
          <div className="mb-2">
            <p className="small text-secondary">La mezcla vuelve al inventario y se quita el sello. La aspersión queda programada para prepararla de nuevo.</p>
            <label className="form-label small fw-medium mb-1">Motivo *</label>
            <textarea className="form-control form-control-sm rounded-3" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} />
          </div>
        )}

        {error && <div className="alert alert-danger py-2 small mb-2">{error}</div>}
        <div className="d-flex justify-content-end gap-2 mt-3">
          <button type="button" className="btn btn-sm btn-outline-secondary rounded-3 btn-compacto-movil" onClick={onClose} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className={`btn btn-sm rounded-3 btn-compacto-movil ${modo === "revertir" ? "btn-danger" : "btn-brand"}`} disabled={guardando}>
            {guardando
              ? "Guardando..."
              : modo === "resellar"
                ? "Guardar sello nuevo"
                : modo === "preparar"
                ? "Preparar y sellar"
                : modo === "verificar"
                  ? "Confirmar verificación"
                  : modo === "resolver"
                    ? "Resolver novedad"
                    : "Revertir preparación"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
