"use client";

// Mapa de calor de temperatura (Estación meteorológica → Cobertura): interpola la temperatura entre fincas (Open-Meteo) o
// estaciones, por semana o por rango de fechas, en promedio, máximas o mínimas. Arriba, la línea de tiempo del mismo periodo
// coloreada con la misma escala, con el día más caliente y el más frío.
import { useEffect, useMemo, useState } from "react";
import { CircleMarker, ImageOverlay, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import { FiThermometer, FiTrendingDown, FiTrendingUp } from "react-icons/fi";
import { apiFetch } from "@/lib/api";

const METRICAS = { prom: "Promedio", max: "Máxima", min: "Mínima", amplitud: "Amplitud", desv: "Variabilidad" };
// Texto de cada vista en el selector y en los títulos.
const ETIQUETAS = {
  prom: "Temperatura promedio",
  max: "Temperatura máxima",
  min: "Temperatura mínima",
  amplitud: "Amplitud térmica (máx − mín del día)",
  desv: "Variabilidad (desviación de la media diaria)",
};
const VOLATIL = new Set(["amplitud", "desv"]);
const COLUMNAS_TABLA = [
  ["prom", "Promedio"],
  ["max", "Máxima"],
  ["min", "Mínima"],
  ["amplitud", "Amplitud"],
  ["desv", "Variabilidad"],
  ["maxAbs", "Máx. absoluta"],
  ["minAbs", "Mín. absoluta"],
];
const PALETAS = {
  termica: ["#1e3a8a", "#2563eb", "#06b6d4", "#22c55e", "#facc15", "#f97316", "#dc2626", "#7f1d1d"],
  suave: ["#3b82f6", "#93c5fd", "#fef9c3", "#fdba74", "#ef4444"],
  verde: ["#14532d", "#16a34a", "#bef264", "#fde047", "#ea580c"],
};
const hoy = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
const restar = (f, n) => new Date(new Date(`${f}T12:00:00Z`).getTime() - n * 86400000).toISOString().slice(0, 10);
const fmt = (v) => (v === null || v === undefined ? "" : `${Number(v).toLocaleString("es-CO", { maximumFractionDigits: 1 })} °C`);
const fechaCorta = (f) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-CO", { day: "2-digit", month: "short", timeZone: "UTC" });

function hexARgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
// Color de un valor en la escala [lo, hi] de la paleta.
function colorDe(v, lo, hi, paleta) {
  const t = hi > lo ? Math.min(1, Math.max(0, (v - lo) / (hi - lo))) : 0.5;
  const x = t * (paleta.length - 1);
  const i = Math.min(paleta.length - 2, Math.floor(x));
  const a = hexARgb(paleta[i]);
  const b = hexARgb(paleta[i + 1]);
  const f = x - i;
  return a.map((c, k) => Math.round(c + (b[k] - c) * f));
}
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// Interpolación por distancia inversa (IDW) en una malla, dibujada en un canvas para superponer en el mapa.
function pintarCalor(puntos, metrica, lo, hi, paleta, limites) {
  const [[s, w], [n, e]] = limites;
  const ancho = 220;
  const alto = Math.max(60, Math.round((ancho * (n - s)) / ((e - w) * Math.cos((((n + s) / 2) * Math.PI) / 180))));
  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(ancho, alto);
  const validos = puntos.filter((p) => p[metrica] !== null);
  for (let y = 0; y < alto; y += 1) {
    const lat = n - ((n - s) * (y + 0.5)) / alto;
    for (let x = 0; x < ancho; x += 1) {
      const lng = w + ((e - w) * (x + 0.5)) / ancho;
      let sw = 0;
      let sv = 0;
      let cerca = Infinity;
      for (const p of validos) {
        const d2 = (p.lat - lat) ** 2 + ((p.lng - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
        cerca = Math.min(cerca, d2);
        const wgt = 1 / Math.max(d2, 1e-10) ** 1.5;
        sw += wgt;
        sv += wgt * p[metrica];
      }
      const c = colorDe(sv / sw, lo, hi, paleta);
      const k = (y * ancho + x) * 4;
      // Se desvanece lejos de los puntos (más de ~4 km del más cercano).
      const km = Math.sqrt(cerca) * 111;
      img.data[k] = c[0];
      img.data[k + 1] = c[1];
      img.data[k + 2] = c[2];
      img.data[k + 3] = Math.round(255 * Math.max(0, Math.min(1, 1 - (km - 4) / 6)));
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

function Ajustar({ limites }) {
  const map = useMap();
  useEffect(() => {
    if (limites) map.fitBounds(limites, { padding: [10, 10] });
  }, [map, limites]);
  return null;
}

// Curva suave (Catmull-Rom → Bézier) por los puntos.
function curva(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const t = 0.18;
    d += ` C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

// Ancho real del contenedor, para dibujar sin deformar textos ni puntos.
function useAncho() {
  const [nodo, setNodo] = useState(null);
  const [ancho, setAncho] = useState(900);
  useEffect(() => {
    if (!nodo) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(nodo);
    return () => ro.disconnect();
  }, [nodo]);
  return [setNodo, ancho];
}

// Línea de tiempo: curva coloreada con la escala del mapa, franja entre mínima y máxima del día (cuando se ve el promedio)
// y marcas del día más alto y más bajo.
function LineaTiempo({ serie, metrica, lo, hi, paleta }) {
  const [ref, W] = useAncho();
  const [hover, setHover] = useState(null);
  const datos = serie.filter((d) => d[metrica] !== null && d[metrica] !== undefined);
  if (datos.length < 2) return <div ref={ref} className="small text-secondary py-3 text-center">No hay suficientes días con datos para la línea de tiempo.</div>;
  const H = 220;
  const m = { l: 38, r: 16, t: 26, b: 28 };
  const conBanda = metrica === "prom" && datos.some((d) => d.max != null && d.min != null);
  const vals = datos.flatMap((d) => (conBanda ? [d[metrica], d.max ?? d[metrica], d.min ?? d[metrica]] : [d[metrica]]));
  const yMin = Math.floor(Math.min(...vals) - 0.5);
  const yMax = Math.ceil(Math.max(...vals) + 0.5);
  const X = (i) => m.l + ((W - m.l - m.r) * i) / (datos.length - 1);
  const Y = (v) => m.t + ((H - m.t - m.b) * (yMax - v)) / (yMax - yMin || 1);
  const alto = datos.reduce((a, d, i) => (d[metrica] > datos[a][metrica] ? i : a), 0);
  const bajo = datos.reduce((a, d, i) => (d[metrica] < datos[a][metrica] ? i : a), 0);
  const pts = datos.map((d, i) => [X(i), Y(d[metrica])]);
  const linea = curva(pts);
  const area = `${linea} L${X(datos.length - 1)},${H - m.b} L${X(0)},${H - m.b} Z`;
  const banda = conBanda
    ? `${curva(datos.map((d, i) => [X(i), Y(d.max ?? d[metrica])]))} L${X(datos.length - 1)},${Y(datos[datos.length - 1].min ?? datos[datos.length - 1][metrica])} ${curva(
        datos.map((d, i) => [X(i), Y(d.min ?? d[metrica])]).reverse(),
      ).replace(/^M/, "L")} Z`
    : null;
  const stops = [];
  // Con la franja (de la mínima a la máxima) la gama cubre todo el alto del gráfico, para que se vea completa (azul → verde → rojo).
  const gLo = conBanda ? yMin : lo;
  const gHi = conBanda ? yMax : hi;
  for (let k = 0; k <= 10; k += 1) stops.push({ o: k * 10, c: rgb(colorDe(yMax - ((yMax - yMin) * k) / 10, gLo, gHi, paleta)) });
  const paso = Math.max(1, Math.round((yMax - yMin) / 4));
  const ticks = [];
  for (let v = yMin; v <= yMax; v += paso) ticks.push(v);
  const cadaX = Math.max(1, Math.ceil(datos.length / Math.max(2, Math.floor(W / 90))));
  const pastilla = (i, color, arriba) => {
    const txt = `${fechaCorta(datos[i].fecha)} · ${fmt(datos[i][metrica])}`;
    const w = txt.length * 6.2 + 16;
    const x = Math.min(W - m.r - w, Math.max(m.l, X(i) - w / 2));
    const y = arriba ? Y(datos[i][metrica]) - 26 : Y(datos[i][metrica]) + 9;
    return (
      <g pointerEvents="none">
        <circle cx={X(i)} cy={Y(datos[i][metrica])} r={5.5} fill={color} stroke="#fff" strokeWidth={2.5} />
        <rect x={x} y={Math.max(2, Math.min(H - m.b - 18, y))} width={w} height={18} rx={9} fill={color} />
        <text x={x + w / 2} y={Math.max(2, Math.min(H - m.b - 18, y)) + 12.5} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#fff">
          {txt}
        </text>
      </g>
    );
  };
  const id = `g${Math.round(lo * 10)}${Math.round(hi * 10)}${metrica}`;
  return (
    <div ref={ref} className="position-relative" onMouseLeave={() => setHover(null)}>
      <svg width={W} height={H} style={{ display: "block" }}>
        <defs>
          <linearGradient id={`l${id}`} gradientUnits="userSpaceOnUse" x1="0" y1={Y(yMax)} x2="0" y2={Y(yMin)}>
            {stops.map((s) => (
              <stop key={s.o} offset={`${s.o}%`} stopColor={s.c} />
            ))}
          </linearGradient>
          <linearGradient id={`b${id}`} gradientUnits="userSpaceOnUse" x1="0" y1={Y(yMax)} x2="0" y2={Y(yMin)}>
            {stops.map((s) => (
              <stop key={s.o} offset={`${s.o}%`} stopColor={s.c} stopOpacity={0.28} />
            ))}
          </linearGradient>
          <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.16} />
            <stop offset="100%" stopColor="#94a3b8" stopOpacity={0} />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} stroke="#f1f5f9" />
            <text x={m.l - 8} y={Y(v) + 3.5} textAnchor="end" fontSize="10.5" fill="#94a3b8">
              {v}°
            </text>
          </g>
        ))}
        {datos.map((d, i) =>
          i % cadaX === 0 || i === datos.length - 1 ? (
            <text key={d.fecha} x={X(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === datos.length - 1 ? "end" : "middle"} fontSize="10.5" fill="#94a3b8">
              {fechaCorta(d.fecha)}
            </text>
          ) : null,
        )}
        {banda && <path d={banda} fill={`url(#b${id})`} />}
        {conBanda && <path d={curva(datos.map((d, i) => [X(i), Y(d.max ?? d[metrica])]))} fill="none" stroke={`url(#l${id})`} strokeWidth={1.6} strokeDasharray="5 4" />}
        {conBanda && <path d={curva(datos.map((d, i) => [X(i), Y(d.min ?? d[metrica])]))} fill="none" stroke={`url(#l${id})`} strokeWidth={1.6} strokeDasharray="5 4" />}
        <path d={area} fill={`url(#a${id})`} />
        <path d={linea} fill="none" stroke={`url(#l${id})`} strokeWidth={3.5} strokeLinecap="round" />
        {hover !== null && <line x1={X(hover)} x2={X(hover)} y1={m.t - 6} y2={H - m.b} stroke="#cbd5e1" />}
        {pastilla(alto, "#dc2626", true)}
        {pastilla(bajo, "#2563eb", false)}
        {hover !== null && <circle cx={X(hover)} cy={Y(datos[hover][metrica])} r={5} fill={rgb(colorDe(datos[hover][metrica], gLo, gHi, paleta))} stroke="#fff" strokeWidth={2.5} />}
        {datos.map((d, i) => (
          <rect key={d.fecha} x={X(i) - (W - m.l - m.r) / (datos.length - 1) / 2} y={0} width={(W - m.l - m.r) / (datos.length - 1)} height={H - m.b} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && (
        <div
          className="position-absolute bg-white rounded-3 shadow px-3 py-2 small"
          style={{ top: 4, left: Math.min(W - 300, Math.max(0, X(hover) + 12)), pointerEvents: "none", whiteSpace: "nowrap", border: "1px solid #eef2f7" }}
        >
          <div className="fw-semibold mb-1">{fechaCorta(datos[hover].fecha)}</div>
          <div className="d-flex gap-3">
            <span>
              <span className="text-secondary">Prom</span> <b>{fmt(datos[hover].prom)}</b>
            </span>
            <span>
              <span className="text-secondary">Máx</span> <b style={{ color: "#dc2626" }}>{fmt(datos[hover].max)}</b>
            </span>
            <span>
              <span className="text-secondary">Mín</span> <b style={{ color: "#2563eb" }}>{fmt(datos[hover].min)}</b>
            </span>
            {datos[hover].amplitud != null && (
              <span>
                <span className="text-secondary">Amplitud</span> <b style={{ fontWeight: metrica === "amplitud" ? 800 : 700 }}>{fmt(datos[hover].amplitud)}</b>
              </span>
            )}
          </div>
        </div>
      )}
      {conBanda && (
        <div className="d-flex gap-3 small text-secondary mt-1" style={{ fontSize: "0.72rem" }}>
          <span className="d-flex align-items-center gap-1">
            <span style={{ width: 18, height: 3, borderRadius: 2, background: `linear-gradient(90deg, ${paleta.join(",")})` }} /> Promedio
          </span>
          <span className="d-flex align-items-center gap-1">
            <span style={{ width: 18, borderTop: "2px dashed #64748b" }} /> Máxima
          </span>
          <span className="d-flex align-items-center gap-1">
            <span style={{ width: 18, borderTop: "2px dashed #64748b" }} /> Mínima
          </span>
          <span className="d-flex align-items-center gap-1">
            <span style={{ width: 14, height: 10, borderRadius: 2, background: `linear-gradient(0deg, ${paleta.join(",")})`, opacity: 0.6 }} /> Rango del día
          </span>
        </div>
      )}
    </div>
  );
}

function Etq({ children }) {
  return (
    <div className="text-secondary text-uppercase fw-semibold mb-1" style={{ fontSize: "0.62rem", letterSpacing: ".05em" }}>
      {children}
    </div>
  );
}

// Control de filtro con su etiqueta encima.
function Campo({ etiqueta, children }) {
  return (
    <div>
      <Etq>{etiqueta}</Etq>
      {children}
    </div>
  );
}

export default function MapaCalorClima() {
  const [fuente, setFuente] = useState("openmeteo");
  const [modo, setModo] = useState("semana"); // semana | fechas
  const [anio, setAnio] = useState(Number(hoy().slice(0, 4)));
  const [semanas, setSemanas] = useState([]);
  const [semanaUuid, setSemanaUuid] = useState("");
  const [semanaHasta, setSemanaHasta] = useState(""); // vacío = solo la semana elegida
  const [rango, setRango] = useState({ desde: restar(hoy(), 29), hasta: restar(hoy(), 1) });
  const [metrica, setMetrica] = useState("prom");
  const [paleta, setPaleta] = useState("termica");
  const [opacidad, setOpacidad] = useState(0.7);
  const [verPuntos, setVerPuntos] = useState(true);
  const [fondo, setFondo] = useState("satelite");
  const [punto, setPunto] = useState("");
  const [ordenTabla, setOrdenTabla] = useState({ k: "prom", asc: false }); // finca o estación para ver solo su línea de tiempo
  const [escala, setEscala] = useState("periodo"); // periodo: escala del dato mostrado; fija: 22–38 °C
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch(`/semanas?anio=${anio}&limit=100`)
      .then((r) => {
        const lista = (r.items || []).sort((a, b) => a.numeroSemana - b.numeroSemana);
        setSemanas(lista);
        const h = hoy();
        const i = lista.findIndex((s) => h >= s.fechaInicio && h <= s.fechaFin);
        const def = i > 0 ? lista[i - 1] : lista[lista.length - 1];
        if (def) setSemanaUuid((prev) => (prev && lista.some((s) => s.uuid === prev) ? prev : def.uuid));
        setSemanaHasta((prev) => (prev && lista.some((s) => s.uuid === prev) ? prev : ""));
      })
      .catch(() => setSemanas([]));
  }, [anio]);

  const periodo = useMemo(() => {
    if (modo === "semana") {
      const s = semanas.find((x) => x.uuid === semanaUuid);
      const h = semanas.find((x) => x.uuid === semanaHasta) || s;
      if (!s) return null;
      const [a, b] = h.numeroSemana < s.numeroSemana ? [h, s] : [s, h];
      return { desde: String(a.fechaInicio).slice(0, 10), hasta: String(b.fechaFin).slice(0, 10) };
    }
    return rango.desde && rango.hasta && rango.desde <= rango.hasta ? rango : null;
  }, [modo, semanas, semanaUuid, semanaHasta, rango]);

  useEffect(() => {
    if (!periodo) return;
    let activo = true;
    const p = new URLSearchParams({ ...periodo, fuente, ...(punto ? { punto } : {}) });
    Promise.resolve()
      .then(() => activo && (setCargando(true), setError("")))
      .then(() => apiFetch(`/estacion-meteorologica/mapa-calor?${p}`))
      .then((r) => activo && setData(r))
      .catch((e) => activo && setError(e.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [periodo, fuente, punto]);

  const puntos = useMemo(() => (data?.puntos || []).filter((p) => p[metrica] !== null && Number.isFinite(p.lat) && Number.isFinite(p.lng)), [data, metrica]);
  // La variabilidad no tiene valor por día: la línea de tiempo muestra la temperatura promedio.
  const metricaSerie = metrica === "desv" ? "prom" : metrica;
  const valores = puntos.map((p) => p[metrica]).concat(metrica === "desv" ? [] : (data?.serie || []).map((d) => d[metrica]).filter((v) => v != null));
  const fija = escala === "fija" && !VOLATIL.has(metrica);
  const lo = fija ? 22 : valores.length ? Math.min(...valores) : 0;
  const hi = fija ? 38 : valores.length ? Math.max(...valores) : 1;
  const valSerie = (data?.serie || []).map((d) => d[metricaSerie]).filter((v) => v != null);
  const loSerie = metrica === "desv" ? Math.min(...valSerie) : lo;
  const hiSerie = metrica === "desv" ? Math.max(...valSerie) : hi;
  const colores = PALETAS[paleta];

  const limites = useMemo(() => {
    if (puntos.length === 0) return null;
    const lats = puntos.map((p) => p.lat);
    const lngs = puntos.map((p) => p.lng);
    const pad = 0.04;
    return [
      [Math.min(...lats) - pad, Math.min(...lngs) - pad],
      [Math.max(...lats) + pad, Math.max(...lngs) + pad],
    ];
  }, [puntos]);
  const imagen = useMemo(() => (limites && puntos.length ? pintarCalor(puntos, metrica, lo, hi, colores, limites) : null), [puntos, metrica, lo, hi, colores, limites]);
  const ordenados = [...puntos].sort((a, b) => b[metrica] - a[metrica]);

  const sel = (x) => String(x.id) === String(punto);
  // Escala de color de las temperaturas de la tabla (de la mínima absoluta a la máxima absoluta).
  const tempsTabla = puntos.flatMap((p) => [p.minAbs, p.maxAbs, p.min, p.max]).filter((v) => v != null);
  const rangoTabla = { lo: tempsTabla.length ? Math.min(...tempsTabla) : 0, hi: tempsTabla.length ? Math.max(...tempsTabla) : 1 };
  const nombrePunto = punto ? (data?.puntos || []).find((x) => String(x.id) === String(punto))?.nombre || "" : "";
  const volatil = VOLATIL.has(metrica);
  const serieVal = (data?.serie || []).filter((d) => d[metricaSerie] != null);
  const diaAlto = serieVal.reduce((x, d) => (!x || d[metricaSerie] > x[metricaSerie] ? d : x), null);
  const diaBajo = serieVal.reduce((x, d) => (!x || d[metricaSerie] < x[metricaSerie] ? d : x), null);
  const mediaPeriodo = serieVal.length ? serieVal.reduce((x, d) => x + d[metricaSerie], 0) / serieVal.length : null;
  const cifras = [
    { t: `${ETIQUETAS[metricaSerie]} del periodo`, v: fmt(mediaPeriodo), d: nombrePunto || `${puntos.length} ${fuente === "openmeteo" ? "fincas" : "estaciones"}`, c: "#0f172a" },
    { t: "Día más alto", v: diaAlto ? fmt(diaAlto[metricaSerie]) : "", d: diaAlto ? fechaCorta(diaAlto.fecha) : "", c: "#b91c1c", i: FiTrendingUp },
    { t: "Día más bajo", v: diaBajo ? fmt(diaBajo[metricaSerie]) : "", d: diaBajo ? fechaCorta(diaBajo.fecha) : "", c: "#1d4ed8", i: FiTrendingDown },
    { t: volatil ? "Más variable" : "Sector más caliente", v: ordenados[0] ? fmt(ordenados[0][metrica]) : "", d: ordenados[0]?.nombre || "", c: "#b91c1c" },
    { t: volatil ? "Más estable" : "Sector más frío", v: ordenados.length ? fmt(ordenados[ordenados.length - 1][metrica]) : "", d: ordenados[ordenados.length - 1]?.nombre || "", c: "#1d4ed8" },
  ];

  return (
    <div className="card border-0 shadow-sm rounded-4 mt-3">
      <div className="card-body p-3 p-md-4">
        <div className="d-flex align-items-center gap-3 mb-3">
          <div className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 40, height: 40, background: "#fff1f2", color: "#e11d48" }}>
            <FiThermometer size={20} />
          </div>
          <div>
            <h6 className="fw-bold mb-0">Mapa de calor de temperatura</h6>
            <div className="small text-secondary">Compara la temperatura entre fincas y en el tiempo. Toca un punto del mapa para ver solo esa finca.</div>
          </div>
        </div>

        {/* Filtros: una sola fila, cada control con su etiqueta encima y el mismo alto */}
        <div className="d-flex flex-wrap align-items-end gap-3 mb-3 filtros-calor">
          <Campo etiqueta="Fuente">
            <select className="form-select form-select-sm" value={fuente} onChange={(e) => (setPunto(""), setFuente(e.target.value))}>
              <option value="openmeteo">Open-Meteo (por finca)</option>
              <option value="estaciones">Estaciones</option>
            </select>
          </Campo>
          <Campo etiqueta={fuente === "openmeteo" ? "Finca" : "Estación"}>
            <select className="form-select form-select-sm" style={{ maxWidth: 200 }} value={punto} onChange={(e) => setPunto(e.target.value)}>
              <option value="">{fuente === "openmeteo" ? "Todas las fincas" : "Todas las estaciones"}</option>
              {[...(data?.puntos || [])]
                .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nombre}
                  </option>
                ))}
            </select>
          </Campo>
          <Campo etiqueta="Mostrar">
            <select className="form-select form-select-sm" value={metrica} onChange={(e) => setMetrica(e.target.value)}>
              {Object.entries(ETIQUETAS).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Periodo">
            <select className="form-select form-select-sm" value={modo} onChange={(e) => setModo(e.target.value)}>
              <option value="semana">Por semana</option>
              <option value="fechas">Por fechas</option>
            </select>
          </Campo>
          {modo === "semana" ? (
            <>
              <Campo etiqueta="Año">
                <select className="form-select form-select-sm" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
                  {[0, 1, 2, 3].map((k) => {
                    const a = Number(hoy().slice(0, 4)) - k;
                    return (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    );
                  })}
                </select>
              </Campo>
              <Campo etiqueta="Desde semana">
                <select className="form-select form-select-sm" value={semanaUuid} onChange={(e) => setSemanaUuid(e.target.value)}>
                  {semanas.map((s) => (
                    <option key={s.uuid} value={s.uuid}>
                      S{String(s.numeroSemana).padStart(2, "0")} · {fechaCorta(String(s.fechaInicio).slice(0, 10))}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Hasta semana">
                <select className="form-select form-select-sm" value={semanaHasta} onChange={(e) => setSemanaHasta(e.target.value)}>
                  <option value="">Solo esa semana</option>
                  {semanas.map((s) => (
                    <option key={s.uuid} value={s.uuid}>
                      S{String(s.numeroSemana).padStart(2, "0")} · {fechaCorta(String(s.fechaFin).slice(0, 10))}
                    </option>
                  ))}
                </select>
              </Campo>
            </>
          ) : (
            <>
              <Campo etiqueta="Desde">
                <input type="date" className="form-control form-control-sm" value={rango.desde} max={rango.hasta} onChange={(e) => setRango((r) => ({ ...r, desde: e.target.value }))} />
              </Campo>
              <Campo etiqueta="Hasta">
                <input type="date" className="form-control form-control-sm" value={rango.hasta} min={rango.desde} max={hoy()} onChange={(e) => setRango((r) => ({ ...r, hasta: e.target.value }))} />
              </Campo>
              <Campo etiqueta="Rango rápido">
                <select className="form-select form-select-sm" value="" onChange={(e) => e.target.value && setRango({ desde: restar(hoy(), Number(e.target.value)), hasta: restar(hoy(), 1) })}>
                  <option value="">Elegir…</option>
                  <option value="7">Últimos 7 días</option>
                  <option value="30">Últimos 30 días</option>
                  <option value="90">Últimos 90 días</option>
                  <option value="365">Último año</option>
                </select>
              </Campo>
            </>
          )}
          <Campo etiqueta="Fondo">
            <select className="form-select form-select-sm" value={fondo} onChange={(e) => setFondo(e.target.value)}>
              <option value="satelite">Satélite</option>
              <option value="mapa">Mapa</option>
            </select>
          </Campo>
          <Campo etiqueta="Colores">
            <select className="form-select form-select-sm" value={paleta} onChange={(e) => setPaleta(e.target.value)}>
              <option value="termica">Térmica</option>
              <option value="suave">Suave</option>
              <option value="verde">Verde a rojo</option>
            </select>
          </Campo>
          <Campo etiqueta="Escala">
            <select className="form-select form-select-sm" value={escala} onChange={(e) => setEscala(e.target.value)} disabled={volatil}>
              <option value="periodo">Del periodo</option>
              <option value="fija">Fija 22–38 °C</option>
            </select>
          </Campo>
          <Campo etiqueta="Opacidad">
            <div className="d-flex align-items-center" style={{ height: 31 }}>
              <input type="range" className="form-range" min={0.2} max={1} step={0.1} value={opacidad} onChange={(e) => setOpacidad(Number(e.target.value))} style={{ width: 90 }} />
            </div>
          </Campo>
          <Campo etiqueta="Puntos">
            <div className="form-check form-switch d-flex align-items-center mb-0" style={{ height: 31 }}>
              <input className="form-check-input m-0" type="checkbox" checked={verPuntos} onChange={(e) => setVerPuntos(e.target.checked)} />
            </div>
          </Campo>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {cargando && !data && <div className="small text-secondary mb-2">Cargando…</div>}

        {data && (
          <div style={{ opacity: cargando ? 0.6 : 1, transition: "opacity .2s" }}>
            {/* Cifras clave: franja sin tarjetas, separadas por líneas finas */}
            <div className="d-flex flex-wrap mb-3 pb-3" style={{ borderBottom: "1px solid #eef2f7" }}>
              {cifras.map((x, k) => (
                <div key={x.t} className="flex-fill px-3 py-1" style={{ minWidth: 150, borderLeft: k ? "1px solid #eef2f7" : "none", paddingLeft: k ? undefined : 0 }}>
                  <div className="d-flex align-items-center gap-2 fw-bold" style={{ fontSize: "1.6rem", lineHeight: 1.1, color: x.c }}>
                    {x.i && <x.i size={18} />}
                    {x.v}
                  </div>
                  <div className="text-secondary text-uppercase fw-semibold mt-1" style={{ fontSize: "0.62rem", letterSpacing: ".05em" }}>
                    {x.t}
                  </div>
                  <div className="small text-secondary text-truncate">{x.d}</div>
                </div>
              ))}
            </div>

            {/* Línea de tiempo */}
            <div className="mb-3">
              <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                <span className="fw-semibold small">Línea de tiempo</span>
                <span className="small text-secondary">
                  {ETIQUETAS[metricaSerie]} · {nombrePunto || (fuente === "openmeteo" ? "promedio de las fincas" : "promedio de las estaciones")}
                </span>
                {punto && (
                  <button type="button" className="btn btn-sm btn-link p-0 ms-auto small" onClick={() => setPunto("")}>
                    Ver todas
                  </button>
                )}
              </div>
              <LineaTiempo serie={data.serie} metrica={metricaSerie} lo={loSerie} hi={hiSerie} paleta={colores} />
            </div>

            <div className="row g-3">
              <div className="col-lg-9">
                <div className="position-relative rounded-3 overflow-hidden border" style={{ height: 480 }}>
                  {puntos.length === 0 ? (
                    <div className="h-100 d-flex align-items-center justify-content-center text-secondary small">No hay datos de temperatura en este periodo.</div>
                  ) : (
                    <MapContainer center={[puntos[0].lat, puntos[0].lng]} zoom={11} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
                      {fondo === "satelite" ? (
                        <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Esri" />
                      ) : (
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
                      )}
                      {imagen && <ImageOverlay url={imagen} bounds={limites} opacity={opacidad} />}
                      <Ajustar limites={limites} />
                      {verPuntos &&
                        puntos.map((p) => (
                          <CircleMarker
                            key={`${p.nombre}-${p.lat}`}
                            center={[p.lat, p.lng]}
                            radius={sel(p) ? 10 : 6}
                            pathOptions={{ color: sel(p) ? "#0f172a" : "#fff", weight: sel(p) ? 3 : 2, fillColor: rgb(colorDe(p[metrica], lo, hi, colores)), fillOpacity: 1 }}
                            eventHandlers={{ click: () => setPunto((x) => (String(x) === String(p.id) ? "" : String(p.id))) }}
                          >
                            <Tooltip direction="top">
                              <b>{p.nombre}</b>
                              <br />
                              Prom {fmt(p.prom)} · Máx {fmt(p.max)} · Mín {fmt(p.min)}
                              <br />
                              Amplitud {fmt(p.amplitud)} · Variabilidad ±{fmt(p.desv)}
                              <br />
                              Extremos: {fmt(p.maxAbs)} / {fmt(p.minAbs)} · {p.dias} días
                            </Tooltip>
                          </CircleMarker>
                        ))}
                    </MapContainer>
                  )}
                  <div className="position-absolute bg-white rounded-3 shadow-sm px-3 py-2 small" style={{ right: 12, bottom: 12, zIndex: 500 }}>
                    <div className="fw-semibold mb-1" style={{ fontSize: "0.7rem" }}>
                      {ETIQUETAS[metrica]} (°C)
                    </div>
                    <div style={{ width: 180, height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${colores.join(",")})` }} />
                    <div className="d-flex justify-content-between mt-1" style={{ fontSize: "0.68rem" }}>
                      <span>{fmt(lo)}</span>
                      <span>{fmt(hi)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-lg-3 d-flex flex-column" style={{ maxHeight: 480 }}>
                <div className="small fw-semibold d-flex align-items-center gap-1 mb-1">
                  <FiTrendingUp style={{ color: "#b91c1c" }} /> {volatil ? "De la más variable a la más estable" : "De la más caliente a la más fría"}
                </div>
                <div className="overflow-auto flex-grow-1 pe-1">
                  {ordenados.map((p) => {
                    return (
                      <div
                        key={`r-${p.id}`}
                        role="button"
                        onClick={() => setPunto((x) => (String(x) === String(p.id) ? "" : String(p.id)))}
                        className="d-flex justify-content-between align-items-center rounded-2 px-2 py-1 mb-1 small"
                        style={{ background: `rgba(${colorDe(p[metrica], lo, hi, colores).join(",")},0.14)`, outline: sel(p) ? "2px solid #0f172a" : "none" }}
                      >
                        <span className="text-truncate me-2">{p.nombre}</span>
                        <b style={{ color: rgb(colorDe(p[metrica], lo, hi, colores)) }}>{fmt(p[metrica])}</b>
                      </div>
                    );
                  })}
                </div>
                {ordenados.length > 1 && (
                  <div className="small text-secondary mt-3">
                    {volatil ? "Diferencia entre el más variable y el más estable:" : "Diferencia entre el sector más caliente y el más frío:"} <b>{fmt(ordenados[0][metrica] - ordenados[ordenados.length - 1][metrica])}</b>
                  </div>
                )}
              </div>
            </div>
            {/* Tabla con todos los datos, de la más caliente a la más fría (o por la columna elegida) */}
            <div className="mt-4">
              <div className="fw-semibold small mb-2">Detalle por {fuente === "openmeteo" ? "finca" : "estación"}</div>
              <div className="table-responsive">
                <table className="table table-sm table-hover align-middle mb-0 small">
                  <thead>
                    <tr className="text-secondary">
                      <th style={{ width: 36 }}>#</th>
                      <th>{fuente === "openmeteo" ? "Finca" : "Estación"}</th>
                      {COLUMNAS_TABLA.map(([k, t]) => (
                        <th key={k} className="text-end text-nowrap" role="button" onClick={() => setOrdenTabla((o) => (o.k === k ? { k, asc: !o.asc } : { k, asc: false }))}>
                          {t} {ordenTabla.k === k ? (ordenTabla.asc ? "▲" : "▼") : ""}
                        </th>
                      ))}
                      <th className="text-end">Días</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...puntos]
                      .sort((a, b) => ((a[ordenTabla.k] ?? -999) - (b[ordenTabla.k] ?? -999)) * (ordenTabla.asc ? 1 : -1))
                      .map((p, n) => (
                        <tr key={`t-${p.id}`} role="button" className={sel(p) ? "table-active" : ""} onClick={() => setPunto((x) => (String(x) === String(p.id) ? "" : String(p.id)))}>
                          <td className="text-secondary">{n + 1}</td>
                          <td className="fw-semibold">{p.nombre}</td>
                          {COLUMNAS_TABLA.map(([k]) => (
                            <td key={k} className="text-end text-nowrap" style={["prom", "max", "min", "maxAbs", "minAbs"].includes(k) && p[k] != null ? { background: `rgba(${colorDe(p[k], rangoTabla.lo, rangoTabla.hi, colores).join(",")},0.16)`, color: rgb(colorDe(p[k], rangoTabla.lo, rangoTabla.hi, colores)), fontWeight: ordenTabla.k === k ? 700 : 600 } : { fontWeight: ordenTabla.k === k ? 700 : 500 }}>
                              {k === "desv" ? (p[k] != null ? `±${fmt(p[k])}` : "") : fmt(p[k])}
                            </td>
                          ))}
                          <td className="text-end text-secondary">{p.dias}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
