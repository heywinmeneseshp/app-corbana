"use client";

// Indicadores: estaciones meteorológicas y fincas, con el radio de cobertura de cada estación.
// Las fincas se reparten equitativamente: cada estación cubre como máximo ceil(fincas / estaciones),
// asignando primero los pares estación–finca más cercanos. El radio llega a la finca asignada más lejana.
import { useEffect, useMemo, useState } from "react";
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import { FiInfo, FiMapPin, FiMaximize2 } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";

const COLORES = ["#dc2626", "#2563eb", "#d97706", "#7c3aed", "#059669"];

function distanciaKm(a, b) {
  const R = 6371;
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function repartir(estaciones, fincas) {
  const cupo = Math.ceil(fincas.length / Math.max(1, estaciones.length));
  const pares = [];
  estaciones.forEach((e, i) => fincas.forEach((f, j) => pares.push({ i, j, d: distanciaKm(e, f) })));
  pares.sort((a, b) => a.d - b.d);
  const asignada = new Map();
  const cuenta = estaciones.map(() => 0);
  for (const p of pares) {
    if (asignada.has(p.j) || cuenta[p.i] >= cupo) continue;
    asignada.set(p.j, p);
    cuenta[p.i]++;
  }
  return estaciones.map((e, i) => {
    const propias = fincas.map((f, j) => ({ ...f, d: asignada.get(j)?.d, i: asignada.get(j)?.i })).filter((f) => f.i === i);
    return { ...e, color: COLORES[i % COLORES.length], fincas: propias, radioKm: Math.max(0, ...propias.map((f) => f.d)) };
  });
}

function Ajustar({ puntos }) {
  const map = useMap();
  useEffect(() => {
    if (puntos.length > 1) map.fitBounds(puntos, { padding: [20, 20] });
  }, [map, puntos]);
  return null;
}

export default function MapaCoberturaEstaciones() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [ampliado, setAmpliado] = useState(false);
  useEffect(() => {
    apiFetch("/evaluaciones/mapa-estaciones")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);
  const cobertura = useMemo(() => (data ? repartir(data.estaciones, data.fincas) : []), [data]);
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

  const dibujarMapa = (grande) => (
            <MapContainer center={[10.8, -74.17]} zoom={10} style={{ height: "100%", width: "100%" }} scrollWheelZoom={grande}>
              <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Esri" />
              <Ajustar puntos={puntos} />
              {cobertura.map((e) => (
                <Circle key={`c-${e.uuid}`} center={[e.lat, e.lng]} radius={e.radioKm * 1000} pathOptions={{ color: e.color, weight: 2, fillOpacity: 0.12 }} />
              ))}
              {data.fincas.map((f) => (
                <CircleMarker key={f.uuid} center={[f.lat, f.lng]} radius={5} pathOptions={{ color: "#fff", weight: 1, fillColor: colorFinca.get(f.uuid) || "#6b7280", fillOpacity: 1 }}>
                  <Tooltip>{f.nombre}</Tooltip>
                </CircleMarker>
              ))}
              {cobertura.map((e) => (
                <CircleMarker key={`e-${e.uuid}`} center={[e.lat, e.lng]} radius={9} pathOptions={{ color: "#fff", weight: 3, fillColor: e.color, fillOpacity: 1 }}>
                  <Tooltip>
                    {e.nombre} ({e.finca}) · {e.fincas.length} fincas · radio {km(e.radioKm)} km
                  </Tooltip>
                </CircleMarker>
              ))}
            </MapContainer>
  );

  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex align-items-center gap-2 mb-2">
        <FiMapPin className="text-danger" />
        <span className="fw-semibold">Cobertura de estaciones</span>
        <FiInfo
          className="text-secondary"
          style={{ cursor: "help" }}
          title="Cada estación se ubica en su finca. Las fincas se reparten por igual entre las estaciones (la más cercana primero, sin pasar del cupo) y el radio de cada estación llega hasta su finca asignada más lejana."
        />
        {data && (
          <button type="button" className="btn btn-sm btn-link text-secondary p-0 ms-auto" title="Ampliar mapa" onClick={() => setAmpliado(true)}>
            <FiMaximize2 />
          </button>
        )}
      </div>
      {ampliado && (
        <ModalShell title="Cobertura de estaciones" onClose={() => setAmpliado(false)} fullscreen>
          <div style={{ height: "calc(100vh - 140px)" }}>{dibujarMapa(true)}</div>
        </ModalShell>
      )}
      {error && <div className="small text-danger">{error}</div>}
      {data && (
        <>
          <div style={{ height: 320, borderRadius: 12, overflow: "hidden" }}>
            {dibujarMapa(false)}
          </div>
          <div className="d-flex flex-wrap gap-3 mt-2 small">
            {cobertura.map((e) => (
              <span key={e.uuid} title={e.fincas.map((f, i) => `${i + 1}. ${f.nombre} (${km(f.d)} km)`).join("\n")} style={{ cursor: "help" }}>
                <span className="d-inline-block rounded-circle me-1" style={{ width: 10, height: 10, background: e.color }} />
                {e.nombre}: {e.fincas.length} fincas · {km(e.radioKm)} km
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
