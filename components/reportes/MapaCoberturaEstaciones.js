"use client";

// Indicadores: estaciones meteorológicas y fincas, con el radio de cobertura de cada estación.
import { useEffect, useMemo, useState } from "react";
import { Circle, CircleMarker, MapContainer, Pane, TileLayer, Tooltip, useMap } from "react-leaflet";
import { FiInfo, FiMapPin, FiMaximize2 } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";

const COLORES = ["#dc2626", "#2563eb", "#d97706", "#7c3aed", "#059669", "#db2777", "#0891b2", "#65a30d", "#ea580c", "#4f46e5"];

function distanciaKm(a, b) {
  const R = 6371;
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Cada finca la cubre la estación más cercana; todas las estaciones usan el mismo radio.
function repartir(estaciones, fincas) {
  const asignadas = fincas.map((f) => {
    let mejor = { i: -1, d: Infinity };
    // Celdas de Open-Meteo: la finca ya sabe de qué celda sale su dato.
    const propia = estaciones.findIndex((e) => e.fincaUuids?.includes(f.uuid));
    if (propia >= 0) return { ...f, i: propia, d: distanciaKm(estaciones[propia], f) };
    estaciones.forEach((e, i) => {
      const d = distanciaKm(e, f);
      if (d < mejor.d) mejor = { i, d };
    });
    return { ...f, ...mejor };
  });
  // Mismo radio para todas: el mínimo que alcanza para cubrir la finca más alejada de su estación.
  const radioKm = Math.max(0, ...asignadas.map((f) => f.d));
  return estaciones.map((e, i) => ({ ...e, color: COLORES[i % COLORES.length], fincas: asignadas.filter((f) => f.i === i), radioKm }));
}

function Ajustar({ puntos }) {
  const map = useMap();
  useEffect(() => {
    if (puntos.length > 1) map.fitBounds(puntos, { padding: [20, 20] });
  }, [map, puntos]);
  return null;
}

// `fincaUuid`: finca del filtro de Indicadores, resaltada en el mapa.
// Sin `fincaUuid` desde afuera (p. ej. en Estación meteorológica) se muestra un selector de finca propio.
export default function MapaCoberturaEstaciones({ className = "", fincaUuid: fincaExterna }) {
  const [fincaPropia, setFincaPropia] = useState("");
  const fincaUuid = fincaExterna ?? fincaPropia;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [ampliado, setAmpliado] = useState(false);
  const [fuente, setFuente] = useState("estaciones");
  useEffect(() => {
    apiFetch("/evaluaciones/mapa-estaciones")
      .then((r) => (r?.fincas ? setData(r) : setError("La API no devolvió el mapa: reinicia la API para cargar /evaluaciones/mapa-estaciones.")))
      .catch((err) => setError(err.message));
  }, []);
  const cobertura = useMemo(() => (data ? repartir(fuente === "openmeteo" ? data.celdas || [] : data.estaciones, data.fincas) : []), [data, fuente]);
  const puntos = useMemo(() => {
    if (!cobertura.length) return (data?.fincas || []).map((f) => [f.lat, f.lng]);
    // Incluye el borde de cada círculo para que se vea completo.
    return cobertura.flatMap((e) => {
      const dLat = e.radioKm / 111;
      const dLng = e.radioKm / (111 * Math.cos((e.lat * Math.PI) / 180));
      return [
        [e.lat + dLat, e.lng + dLng],
        [e.lat - dLat, e.lng - dLng],
      ];
    });
  }, [cobertura, data]);
  const colorFinca = new Map(cobertura.flatMap((e) => e.fincas.map((f) => [f.uuid, e.color])));
  const km = (n) => n.toLocaleString("es-CO", { maximumFractionDigits: 1 });

  const selectorFuente = (ms) => (
          <select className={`form-select form-select-sm ${ms}`} style={{ width: "auto" }} value={fuente} onChange={(e) => setFuente(e.target.value)}>
            <option value="estaciones">Estaciones</option>
            <option value="openmeteo">Open-Meteo</option>
          </select>
  );

  const dibujarMapa = (grande) => (
            <MapContainer center={[10.8, -74.17]} zoom={10} style={{ height: "100%", width: "100%" }} scrollWheelZoom={grande}>
              {/* Fincas encima de las estaciones para que su hover no quede tapado; los círculos no capturan el mouse. */}
              <Pane name="cobertura" style={{ zIndex: 350 }} />
              <Pane name="estaciones" style={{ zIndex: 410 }} />
              <Pane name="fincas" style={{ zIndex: 420 }} />
              <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Esri" />
              <Ajustar puntos={puntos} />
              {cobertura.map((e) => (
                <Circle key={`c-${e.uuid}`} center={[e.lat, e.lng]} radius={e.radioKm * 1000} pane="cobertura" interactive={false} pathOptions={{ color: e.color, weight: 2, fillOpacity: 0.12 }} />
              ))}
              {data.fincas.map((f) => (
                <CircleMarker key={f.uuid} pane="fincas" center={[f.lat, f.lng]} radius={f.uuid === fincaUuid ? 9 : 5} pathOptions={{ color: f.uuid === fincaUuid ? "#111827" : "#fff", weight: f.uuid === fincaUuid ? 3 : 1, fillColor: colorFinca.get(f.uuid) || "#6b7280", fillOpacity: 1 }}>
                  <Tooltip>{f.nombre}</Tooltip>
                </CircleMarker>
              ))}
              {cobertura.map((e) => (
                <CircleMarker key={`e-${e.uuid}`} pane="estaciones" center={[e.lat, e.lng]} radius={9} pathOptions={{ color: "#fff", weight: 3, fillColor: e.color, fillOpacity: 1 }}>
                  <Tooltip>
                    {e.nombre}{e.finca ? ` (${e.finca})` : ""} · {e.fincas.length} fincas · radio {km(e.radioKm)} km
                  </Tooltip>
                </CircleMarker>
              ))}
            </MapContainer>
  );

  return (
    <div className={`card border-0 shadow-sm rounded-4 p-3 p-md-4 mt-3 d-flex flex-column ${className}`}>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
        <div className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 me-1" style={{ width: 40, height: 40, background: "#ecfdf5", color: "#047857" }}>
          <FiMapPin size={20} />
        </div>
        <div className="me-1">
          <div className="fw-bold">Cobertura de {fuente === "openmeteo" ? "Open-Meteo" : "estaciones"}</div>
          <div className="small text-secondary">Qué estación (o celda del modelo) entrega el dato de clima de cada finca.</div>
        </div>
        <FiInfo
          className="text-secondary"
          style={{ cursor: "help" }}
          title="Estaciones: cada estación se ubica en su finca. Open-Meteo: cada punto es la celda de la malla del modelo de la que sale el dato de clima de cada finca (la finca se asigna a su celda real). Cada finca la cubre su estación más cercana. Las tres estaciones tienen el mismo radio: el mínimo que alcanza para cubrir todas las fincas."
        />
        {cobertura.length > 0 && (
          <span className="text-secondary small text-nowrap" title={cobertura.map((e) => `${e.nombre}: ${e.fincas.length} fincas`).join("\n")}>
            Radio {km(cobertura[0].radioKm)} km {fuente === "openmeteo" ? "por celda" : "por estación"}
          </span>
        )}
        {data && fincaExterna === undefined && (
          <select className="form-select form-select-sm ms-auto" style={{ width: "auto" }} value={fincaPropia} onChange={(e) => setFincaPropia(e.target.value)}>
            <option value="">Resaltar finca</option>
            {[...data.fincas].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((f) => (
              <option key={f.uuid} value={f.uuid}>
                {f.nombre}
              </option>
            ))}
          </select>
        )}
        {data && selectorFuente(fincaExterna === undefined ? "" : "ms-auto")}
        {data && (
          <button type="button" className="btn btn-sm btn-link text-secondary p-0" title="Ampliar mapa" onClick={() => setAmpliado(true)}>
            <FiMaximize2 />
          </button>
        )}
      </div>
      {ampliado && (
        <ModalShell title={fuente === "openmeteo" ? "Cobertura de Open-Meteo" : "Cobertura de estaciones"} onClose={() => setAmpliado(false)} fullscreen acciones={selectorFuente("")}>
          <div style={{ height: "calc(100vh - 46px)" }}>{dibujarMapa(true)}</div>
        </ModalShell>
      )}
      {error && <div className="small text-danger">{error}</div>}
      {!data && !error && <div className="small text-secondary">Cargando mapa...</div>}
      {data && (
        <>
          <div style={{ height: 420, borderRadius: 12, overflow: "hidden" }}>
            {dibujarMapa(false)}
          </div>
          <div className="d-flex flex-wrap gap-4 mt-3">
            {cobertura.map((e) => (
              <div key={`l-${e.uuid}`} className="d-flex align-items-center gap-2 small">
                <span className="rounded-circle" style={{ width: 10, height: 10, background: e.color }} />
                <span className="fw-semibold">{e.nombre}</span>
                <span className="text-secondary">{e.fincas.length} fincas</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
