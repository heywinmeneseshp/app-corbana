"use client";

// Campana del banner superior: las mismas notificaciones que llegan a la app móvil (bandeja del usuario en el API).
import { avisarAbrir } from "@/lib/abrirDesdeNotificacion";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FiBell, FiBookOpen } from "react-icons/fi";
import { apiFetch, API_URL } from "@/lib/api";
import { io } from "socket.io-client";

// A dónde lleva cada tipo de aviso al pulsarlo.
const DESTINO = {
  COMPROBANTE_ASPERSION: "/sanidad-vegetal/comprobantes-aspersion",
  COMPROBANTE_ASPERSION_KML: "/sanidad-vegetal/comprobantes-aspersion",
  ASPERSION_SELLO_NOVEDAD: "/sanidad-vegetal/aspersiones",
  CONTEO_POR_APROBAR: "/inventarios/conteos",
  ALMACEN_PRECINTO_NOVEDAD: "/inventarios/precintos",
  ESTIMACION_POR_APROBAR: "/estimaciones?vista=pendientes",
  ESTIMACION_APROBADA: "/estimaciones?vista=pendientes",
  ESTIMACION_RECHAZADA: "/estimaciones?vista=pendientes",
  PQR: "/pqr",
  INCIDENTE: "/incidentes",
};
// Con la conexión en tiempo real (Socket.IO) la campana se actualiza al instante; esta revisión periódica es solo el respaldo.
const CADA_MS = 5 * 60000;
const ORIGEN_API = API_URL.replace(/\/api\/v\d+\/?$/, "");

function hace(fecha) {
  const d = new Date(String(fecha).replace(" ", "T"));
  const min = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (Number.isNaN(min)) return "";
  if (min < 1) return "Ahora";
  if (min < 60) return `Hace ${min} min`;
  if (min < 1440) return `Hace ${Math.floor(min / 60)} h`;
  return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function CampanaNotificaciones() {
  const router = useRouter();
  const [datos, setDatos] = useState({ items: [], noLeidas: 0 });
  // Invitaciones a capacitaciones sin responder: quedan fijas arriba hasta aceptar, rechazar o que se cierre la capacitación.
  const [invitaciones, setInvitaciones] = useState([]);
  const [respondiendo, setRespondiendo] = useState("");
  const [abierta, setAbierta] = useState(false);
  const caja = useRef(null);

  const cargar = useCallback(() => {
    apiFetch("/notificaciones")
      .then((d) => d && setDatos(d))
      .catch(() => {});
    apiFetch("/capacitaciones/invitaciones-pendientes")
      .then((d) => Array.isArray(d) && setInvitaciones(d))
      .catch(() => {});
  }, []);

  const responder = (uuid, respuesta) => {
    setRespondiendo(uuid);
    apiFetch(`/capacitaciones/${uuid}/responder`, { method: "POST", body: JSON.stringify({ respuesta }) })
      .then((d) => Array.isArray(d) && setInvitaciones(d))
      .catch(() => {})
      .finally(() => setRespondiendo(""));
  };
  const pendientes = datos.noLeidas + invitaciones.length;

  // Tiempo real: el servidor avisa cuando cambia algo de la campana de este usuario y aquí se recarga.
  useEffect(() => {
    const socket = io(ORIGEN_API, {
      path: "/socket.io",
      transports: ["websocket", "polling"],
      // Se lee en cada (re)conexión: si el token se renovó, usa el nuevo.
      auth: (cb) => cb({ token: localStorage.getItem("corbana_access_token") || "" }),
    });
    socket.on("campana", () => cargar());
    socket.on("connect", () => cargar());
    // Token vencido o rechazado: se reintenta en 30 s (para entonces la revisión o cualquier llamada al API ya lo renovó).
    let reintento = null;
    socket.on("connect_error", () => {
      if (socket.active) return;
      clearTimeout(reintento);
      reintento = setTimeout(() => socket.connect(), 30000);
    });
    return () => {
      clearTimeout(reintento);
      socket.disconnect();
    };
  }, [cargar]);

  useEffect(() => {
    const primera = setTimeout(cargar, 0);
    const id = setInterval(cargar, CADA_MS);
    return () => {
      clearTimeout(primera);
      clearInterval(id);
    };
  }, [cargar]);

  useEffect(() => {
    if (!abierta) return undefined;
    const fuera = (e) => caja.current && !caja.current.contains(e.target) && setAbierta(false);
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierta]);

  const leer = (uuids) =>
    apiFetch("/notificaciones/leer", { method: "POST", body: JSON.stringify(uuids ? { uuids } : {}) })
      .then((d) => d && setDatos(d))
      .catch(() => {});

  const abrir = (n) => {
    if (!n.leida) leer([n.uuid]);
    setAbierta(false);
    const d = n.data || {};
    const destino = DESTINO[d.tipo];
    if (!destino) return;
    // Conteo: tiene su propia página. El resto abre el elemento dentro del listado (?abrir=uuid).
    if (d.tipo === "CONTEO_POR_APROBAR" && d.conteoUuid) return router.push(`${destino}/${d.conteoUuid}`);
    if (String(d.tipo).startsWith("ESTIMACION_")) {
      router.push(destino);
      window.dispatchEvent(new CustomEvent("banarica:estimaciones-pendientes"));
      return;
    }
    const uuid = d.comprobanteUuid || d.aspersionUuid || d.almacenUuid || d.pqrUuid || d.incidenteUuid || null;
    router.push(uuid ? `${destino}?abrir=${encodeURIComponent(uuid)}` : destino);
    avisarAbrir(uuid);
  };

  return (
    <div className="position-relative d-flex align-items-center" ref={caja}>
      <button
        type="button"
        className="d-inline-flex align-items-center p-0 bg-transparent border-0 text-white opacity-75 icono-barra position-relative"
        title="Notificaciones"
        aria-label={`Notificaciones${pendientes ? ` (${pendientes} pendientes)` : ""}`}
        onClick={() => {
          if (!abierta) cargar();
          setAbierta(!abierta);
        }}
      >
        <FiBell size={19} />
        {pendientes > 0 && (
          <span
            className="position-absolute badge rounded-pill bg-danger"
            style={{ top: -7, right: -9, fontSize: "0.6rem", padding: "2px 5px" }}
          >
            {pendientes > 99 ? "99+" : pendientes}
          </span>
        )}
      </button>
      {abierta && (
        <div
          className="position-absolute end-0 bg-white text-body rounded-3 shadow border"
          style={{ top: "calc(100% + 12px)", width: "min(440px, 94vw)", maxHeight: 480, zIndex: 1050, display: "flex", flexDirection: "column" }}
        >
          <div className="d-flex align-items-center justify-content-between px-3 py-2 border-bottom">
            <span className="fw-semibold small">Notificaciones</span>
            {datos.noLeidas > 0 && (
              <button type="button" className="btn btn-sm btn-link p-0 text-decoration-none small" onClick={() => leer(null)}>
                Marcar todas como leídas
              </button>
            )}
          </div>
          <div style={{ overflowY: "auto" }}>
            {invitaciones.map((c) => (
              <div key={`cap-${c.uuid}`} className="d-flex gap-2 border-bottom px-3 py-2" style={{ background: "#eff6ff" }}>
                <span className="rounded-circle flex-shrink-0 d-flex align-items-center justify-content-center mt-1" style={{ width: 26, height: 26, background: "#dbeafe", color: "#1d4ed8" }}>
                  <FiBookOpen size={14} />
                </span>
                <span className="flex-grow-1" style={{ minWidth: 0 }}>
                  <span className="d-block small fw-semibold" style={{ lineHeight: 1.3 }}>Te invitaron a una capacitación</span>
                  <span className="d-block mt-1" style={{ fontSize: "0.8rem", lineHeight: 1.35, overflowWrap: "anywhere" }}>{c.tema}</span>
                  <span className="d-block text-secondary mt-1" style={{ fontSize: "0.75rem" }}>
                    {String(c.fecha).slice(0, 10).split("-").reverse().join("/")}
                    {c.hora ? ` · ${String(c.hora).slice(0, 5)}` : ""}
                    {c.lugar ? ` · ${c.lugar}` : ""}
                  </span>
                  <span className="d-flex gap-2 mt-2">
                    <button type="button" className="btn btn-sm btn-success rounded-1" disabled={respondiendo === c.uuid} onClick={() => responder(c.uuid, "ACEPTADA")}>
                      Aceptar
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-secondary rounded-1" disabled={respondiendo === c.uuid} onClick={() => responder(c.uuid, "RECHAZADA")}>
                      Rechazar
                    </button>
                  </span>
                </span>
              </div>
            ))}
            {datos.items.length === 0 && invitaciones.length === 0 ? (
              <p className="text-secondary small text-center my-4">No tienes notificaciones.</p>
            ) : (
              datos.items.map((n) => (
                <button
                  key={n.uuid}
                  type="button"
                  onClick={() => abrir(n)}
                  className="d-flex gap-2 w-100 text-start border-0 border-bottom px-3 py-2"
                  style={{ background: n.leida ? "#fff" : "#f0fdf4" }}
                >
                  <span
                    className="rounded-circle flex-shrink-0 mt-1"
                    style={{ width: 8, height: 8, background: n.leida ? "transparent" : "#16a34a" }}
                  />
                  <span className="flex-grow-1" style={{ minWidth: 0 }}>
                    <span className={`d-block small ${n.leida ? "" : "fw-semibold"}`} style={{ lineHeight: 1.3 }}>{n.titulo}</span>
                    {n.cuerpo && (
                      <span className="d-block text-secondary mt-1" style={{ fontSize: "0.8rem", lineHeight: 1.35, overflowWrap: "anywhere" }}>{n.cuerpo}</span>
                    )}
                    <span className="d-block text-secondary mt-1" style={{ fontSize: "0.7rem" }}>{hace(n.createdAt)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
