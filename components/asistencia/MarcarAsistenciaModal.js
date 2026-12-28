"use client";

import { useEffect, useRef, useState } from "react";
import { FiCamera } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";
import { descriptorDeElemento } from "@/lib/faceDescriptor";
import { useCamaraRostro, VistaCamara } from "./useCamaraRostro";
import { SelectorUbicacion, aParametros } from "./ubicaciones";

// Último sitio elegido: "f:<uuid>" o "l:<uuid>" (las versiones anteriores guardaban solo el uuid de la finca).
const FINCA_KEY = "asistencia.fincaSeleccionada";

const leerFinca = () => {
  try {
    const v = localStorage.getItem(FINCA_KEY) || "";
    return v && !v.includes(":") ? `f:${v}` : v;
  } catch {
    return "";
  }
};

// Marcar entrada/salida con el rostro desde el navegador (lo mismo que la app de campo). Solo se envía el vector
// facial (128 números, no la foto); el servidor identifica a la persona. La cámara queda abierta para marcar a varios.
export default function MarcarAsistenciaModal({ onClose, onCambio }) {
  const { videoRef, listo, errorCamara } = useCamaraRostro();
  const [fincas, setFincas] = useState([]);
  const [lugares, setLugares] = useState([]);
  const [sitio, setSitio] = useState(""); // finca u oficina donde se marca
  const [procesando, setProcesando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [recientes, setRecientes] = useState([]);
  const [gps, setGps] = useState(() => (typeof navigator !== "undefined" && navigator.geolocation ? "buscando" : "sin"));
  const [intentosGps, setIntentosGps] = useState(0);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [gpsDenegado, setGpsDenegado] = useState(false);
  const sinGpsPermitido = gps !== "ok" && !gpsDenegado && intentosGps >= 3; // 3 intentos fallidos: se puede marcar sin GPS
  const ubicacion = useRef(null);

  useEffect(() => {
    apiFetch("/asistencia/rostros-estado")
      .then(({ fincas: lista = [], lugares: otros = [] }) => {
        setFincas(lista);
        setLugares(otros);
        const opciones = [...lista.map((f) => `f:${f.uuid}`), ...otros.map((l) => `l:${l.uuid}`)];
        const guardada = leerFinca();
        if (guardada && opciones.includes(guardada)) setSitio(guardada);
        else if (opciones.length === 1) setSitio(opciones[0]);
      })
      .catch((err) => setMensaje({ texto: err.message, ok: false }));

    if (!navigator.geolocation) {
      return undefined;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        ubicacion.current = { lat: p.coords.latitude, lng: p.coords.longitude };
        setGps("ok");
      },
      (e) => {
        setGps("sin");
        if (e.code === e.PERMISSION_DENIED) setGpsDenegado(true);
      },
      { enableHighAccuracy: true, maximumAge: 10000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  function reintentarGps() {
    if (!navigator.geolocation) {
      setIntentosGps((n) => n + 1);
      return;
    }
    setBuscandoGps(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        ubicacion.current = { lat: p.coords.latitude, lng: p.coords.longitude };
        setGps("ok");
        setBuscandoGps(false);
      },
      (e) => {
        if (e.code === e.PERMISSION_DENIED) setGpsDenegado(true);
        else setIntentosGps((n) => n + 1);
        setBuscandoGps(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  // El servidor decide si es entrada o salida según la última marcación de la persona (tipo AUTO).
  const etiquetaDe = (t) => (t === "SALIDA" ? "Salida" : "Entrada");
  const agregarReciente = (texto, ok) => setRecientes((r) => [{ id: `${Date.now()}`, texto, ok }, ...r].slice(0, 8));

  async function marcar() {
    if (!sitio || !videoRef.current) return;
    setMensaje(null);
    setProcesando(true);
    try {
      const { descriptor } = await descriptorDeElemento(videoRef.current);
      const marcacion = {
        uuid: crypto.randomUUID(),
        ...aParametros(sitio),
        tipo: "AUTO",
        fechaHora: new Date().toISOString(),
        lat: ubicacion.current?.lat ?? null,
        lng: ubicacion.current?.lng ?? null,
        descriptor,
      };
      const enviar = async (m) => {
        const { resultados = [] } = await apiFetch("/asistencia/marcaciones", { method: "POST", body: JSON.stringify({ marcaciones: [m] }) });
        return resultados.find((x) => x.uuid === m.uuid) || resultados[0];
      };
      let r = await enviar(marcacion);
      try {
        localStorage.setItem(FINCA_KEY, sitio);
      } catch {
        /* sin almacenamiento local: solo no se recuerda la finca */
      }
      if (r?.estado === "CREADA" && r.colaborador) {
        setMensaje({ texto: `${etiquetaDe(r.tipo)} registrada: ${r.colaborador.nombre}`, ok: true });
        agregarReciente(`${etiquetaDe(r.tipo)} · ${r.colaborador.nombre}`, true);
        onCambio?.();
        if (r.fueraDelPerimetro) window.alert(`${r.colaborador.nombre}, esta marcación quedó registrada fuera del perímetro del sitio.`);
      } else if (r?.estado === "DUPLICADA") {
        setMensaje({ texto: `${r.colaborador?.nombre ?? "Esta persona"} ya marcó hace un momento.`, ok: true });
      } else {
        const texto =
          r?.estado === "NO_RECONOCIDA"
            ? "No se reconoció el rostro. Intenta de nuevo con más luz."
            : r?.estado === "AMBIGUA"
              ? "El rostro se parece a más de una persona. Intenta de nuevo."
              : r?.mensaje || "No se pudo registrar.";
        setMensaje({ texto, ok: false });
        agregarReciente("Marcación no registrada", false);
      }
    } catch (err) {
      setMensaje({ texto: err.message || "No se pudo procesar el rostro.", ok: false });
    } finally {
      setProcesando(false);
    }
  }

  return (
    <ModalShell title="Marcar asistencia" onClose={onClose} width="34rem" height="auto">
      <div className="d-flex flex-wrap gap-2 mb-3 small">
        <span className="badge rounded-pill" style={listo ? { backgroundColor: "#d1fae5", color: "#047857" } : { backgroundColor: "#fef3c7", color: "#b45309" }}>
          {listo ? "Reconocimiento listo" : "Preparando reconocimiento..."}
        </span>
        <span className="badge rounded-pill" style={gps === "ok" ? { backgroundColor: "#d1fae5", color: "#047857" } : { backgroundColor: "#fef3c7", color: "#b45309" }}>
          {gps === "ok" ? "GPS" : gps === "buscando" ? "Buscando GPS..." : "Sin ubicación"}
        </span>
      </div>

      <div className="row g-2 mb-3">
        <div className="col-12">
          <label className="form-label small fw-medium">Dónde</label>
          <SelectorUbicacion fincas={fincas} lugares={lugares} value={sitio} onChange={setSitio} vacio="Selecciona finca u oficina" />
        </div>
      </div>

      <div className="small text-secondary mb-2">La entrada o la salida se registra sola según la última marcación de la persona.</div>
      <VistaCamara videoRef={videoRef} listo={listo} errorCamara={errorCamara} />
      <div className="fw-medium mb-2">Mira de frente a la cámara</div>

      {errorCamara && <div className="alert alert-danger py-2 small">{errorCamara}</div>}
      {mensaje && <div className={`alert py-2 small ${mensaje.ok ? "alert-success" : "alert-danger"}`}>{mensaje.texto}</div>}

      <div className="d-flex justify-content-end gap-2">
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={onClose}>
          Cerrar
        </button>
        {gps !== "ok" && !gpsDenegado && !sinGpsPermitido && (
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" disabled={buscandoGps} onClick={reintentarGps}>
            {buscandoGps ? "Buscando GPS..." : `Reintentar GPS (${intentosGps} de 3)`}
          </button>
        )}
        <button type="button" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-2" disabled={!listo || !sitio || procesando || (gps !== "ok" && !sinGpsPermitido)} title={gps !== "ok" && !sinGpsPermitido ? "Activa la ubicación del navegador para marcar" : undefined} onClick={marcar}>
          <FiCamera /> {procesando ? "Verificando..." : "Marcar"}
        </button>
      </div>
      {!sitio && fincas.length + lugares.length > 0 && <p className="small text-secondary text-end mb-0 mt-2">Elige dónde se marca para empezar.</p>}

      {recientes.length > 0 && (
        <div className="border-top mt-3 pt-2">
          <div className="small fw-medium mb-1">Últimas marcaciones</div>
          {recientes.map((r) => (
            <div key={r.id} className="small" style={{ color: r.ok ? undefined : "#dc2626" }}>
              {r.texto}
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}
