"use client";

// Gráficas correlacionadas: superpone en un mismo gráfico las métricas semanales de los reportes (embolses, repiques, cortados, cajas, ratio,
// hectáreas, por hectárea, aprovechamiento) para una finca (o todas) y un año, y calcula la correlación (Pearson) entre cada par elegido.
// Como las métricas tienen escalas muy distintas, por defecto cada una va en su propio eje Y (con sus valores reales y su color).
import { useEffect, useMemo, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { FiShuffle } from "react-icons/fi";
import { apiFetch, apiFetchTodos } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import { getCurrentUser } from "@/lib/auth";
import useLeyendaSolo from "@/lib/useLeyendaSolo";

const METRICAS = [
  { id: "embolse", label: "Embolses", color: "#16a34a" },
  { id: "repique", label: "Repiques", color: "#dc2626" },
  { id: "racimosCortados", label: "Racimos cortados", color: "#7c3aed" },
  { id: "cajas", label: "Cajas producidas", color: "#2563eb" },
  { id: "cajasExternas", label: "Cajas fincas externas", color: "#ea580c" },
  { id: "ratio", label: "Ratio", color: "#0891b2", dec: 2 },
  { id: "hectareas", label: "Hectáreas en producción", color: "#65a30d", dec: 2 },
  { id: "embolsesPorHa", label: "Embolses por hectárea", color: "#15803d", dec: 2 },
  { id: "cajasPorHa", label: "Cajas por hectárea", color: "#1d4ed8", dec: 2 },
  { id: "aprovechamiento", label: "Aprovechamiento (%)", color: "#be185d", dec: 2 },
  // Clima de la estación elegida, agregado por semana (días de la semana entre fecha_inicio y fecha_fin).
  { id: "uc", label: "Unidades calóricas", conEdad: true, color: "#b45309", dec: 1, clima: true },
  { id: "lluvia", label: "Lluvia (mm)", color: "#0284c7", dec: 1, clima: true },
  { id: "tMedia", label: "Temperatura media", color: "#f97316", dec: 1, clima: true },
  { id: "tMax", label: "Temperatura máxima", color: "#e11d48", dec: 1, clima: true },
  { id: "tMin", label: "Temperatura mínima", color: "#6366f1", dec: 1, clima: true },
  { id: "humedad", label: "Humedad relativa (%)", color: "#0d9488", dec: 1, clima: true },
  { id: "viento", label: "Viento (km/h)", color: "#64748b", dec: 1, clima: true },
];
const POR_ID = Object.fromEntries(METRICAS.map((m) => [m.id, m]));

// Coeficiente de correlación de Pearson con las semanas donde ambas métricas tienen dato.
function pearson(filas, a, b) {
  const pares = filas.filter((f) => f[a] != null && f[b] != null).map((f) => [Number(f[a]), Number(f[b])]);
  const n = pares.length;
  if (n < 3) return { r: null, n };
  const ma = pares.reduce((t, p) => t + p[0], 0) / n;
  const mb = pares.reduce((t, p) => t + p[1], 0) / n;
  let num = 0, da = 0, db = 0;
  for (const [x, y] of pares) {
    num += (x - ma) * (y - mb);
    da += (x - ma) ** 2;
    db += (y - mb) ** 2;
  }
  return { r: da && db ? num / Math.sqrt(da * db) : null, n };
}

const fmt = (v, dec = 0) => (v == null ? "—" : Number(v).toLocaleString("es-CO", { minimumFractionDigits: dec, maximumFractionDigits: dec }));

function colorR(r) {
  if (r == null) return { background: "#f8fafc", color: "#94a3b8" };
  const a = Math.min(Math.abs(r), 1);
  return r >= 0 ? { background: `rgba(22,163,74,${0.12 + a * 0.6})`, color: a > 0.6 ? "#fff" : "#14532d" } : { background: `rgba(220,38,38,${0.12 + a * 0.6})`, color: a > 0.6 ? "#fff" : "#7f1d1d" };
}

function fuerza(r) {
  if (r == null) return "sin datos suficientes";
  const a = Math.abs(r);
  const f = a >= 0.7 ? "fuerte" : a >= 0.4 ? "moderada" : a >= 0.2 ? "débil" : "casi nula";
  return `${f} ${r >= 0 ? "positiva" : "negativa"}`;
}

export default function CorrelacionPage() {
  const anioActual = new Date().getFullYear();
  const [fincas, setFincas] = useState([]);
  const [fincaUuid, setFincaUuid] = useState("");
  const [anio, setAnio] = useState(anioActual);
  const [sel, setSel] = useState(["embolse", "cajas", "ratio"]);
  const [indice, setIndice] = useState(true);
  // Desfase en semanas por métrica: +N corre la línea N semanas a la derecha (el valor de la semana S se dibuja en S+N), −N a la izquierda.
  const [desfase, setDesfase] = useState({});
  // UC acumuladas a una edad: el valor de la semana S es la suma de UC de las N semanas que terminan en S (las que acumula un racimo
  // embolsado en S−N+1 al llegar a edad N). Edad 1 = UC de la semana.
  const [edadUc, setEdadUc] = useState("1");
  // Vista: "separadas" (una gráfica pequeña por métrica, alineadas por semana y con el cursor sincronizado) o "superpuestas".
  const [vista, setVista] = useState("separadas");
  const [foco, setFoco] = useState(null); // métrica resaltada al pasar por la leyenda (superpuestas)
  const ley = useLeyendaSolo();
  const [filasBase, setFilasBase] = useState([]);
  const [estaciones, setEstaciones] = useState([]);
  const [estacion, setEstacion] = useState(null);
  // Fuente del clima: "estacion" (estación elegida) u "openmeteo" (promedio de la finca elegida o de todas; lluvia registrada por las fincas primero).
  const [fuenteClima, setFuenteClima] = useState("estacion");
  const [ucBase, setUcBase] = useState(14);
  const [semanasAnio, setSemanasAnio] = useState([]);
  const [clima, setClima] = useState(new Map());
  // UC semanales del año anterior (en orden), para que las UC acumuladas de las primeras semanas del año no queden vacías.
  const [ucPrevio, setUcPrevio] = useState([]);
  const [semanasPrev, setSemanasPrev] = useState([]);

  // Configuración guardada por usuario en este navegador (finca, estación, métricas, escala y desfases).
  const claveConfig = `correlacion-config:${getCurrentUser()?.uuid || getCurrentUser()?.id || "anon"}`;
  const [configCargada, setConfigCargada] = useState(false);
  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(claveConfig) || "null");
      if (c) {
        if (typeof c.fincaUuid === "string") setFincaUuid(c.fincaUuid);
        if (Array.isArray(c.sel)) setSel(c.sel.filter((k) => POR_ID[k]));
        if (typeof c.indice === "boolean") setIndice(c.indice);
        if (c.desfase && typeof c.desfase === "object") setDesfase(c.desfase);
        if (c.estacion != null) setEstacion(c.estacion);
        if (c.vista === "separadas" || c.vista === "superpuestas") setVista(c.vista);
        if (c.edadUc != null) setEdadUc(String(c.edadUc));
        if (c.fuenteClima === "estacion" || c.fuenteClima === "openmeteo") setFuenteClima(c.fuenteClima);
      }
    } catch {
      // configuración dañada: se ignora
    }
    setConfigCargada(true);
  }, [claveConfig]);
  useEffect(() => {
    if (!configCargada) return;
    localStorage.setItem(claveConfig, JSON.stringify({ fincaUuid, sel, indice, desfase, estacion, fuenteClima, edadUc, vista }));
  }, [configCargada, claveConfig, fincaUuid, sel, indice, desfase, estacion, fuenteClima, edadUc, vista]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/fincas?limit=100")
      .then((r) => setFincas((r.items || []).filter((f) => !f.esExterna)))
      .catch((e) => setError(e.message));
    // Estaciones activas y base de UC (si no hay permiso de estación, las métricas de clima quedan sin datos).
    apiFetch("/estacion-meteorologica/estaciones")
      .then((l) => {
        const act = (l || []).filter((e) => e.estado);
        setEstaciones(act);
        if (act.length) setEstacion((e) => (act.some((x) => x.id === e) ? e : act[0].id));
      })
      .catch(() => {});
    apiFetch("/estacion-meteorologica/uc-bases")
      .then((b) => Array.isArray(b) && b.length && setUcBase(Number(b[0])))
      .catch(() => {});
  }, []);

  // Al elegir una finca se selecciona sola la estación más cercana: la que la tiene asignada o, si ninguna, la de la finca asignada
  // más cercana por coordenadas (las estaciones no guardan ubicación propia).
  useEffect(() => {
    if (!fincaUuid || !estaciones.length || !fincas.length) return;
    const f = fincas.find((x) => x.uuid === fincaUuid);
    if (!f) return;
    const directa = estaciones.find((e) => (e.fincas || []).some((a) => a.uuid === fincaUuid));
    let elegida = directa;
    if (!elegida && f.latitud != null && f.longitud != null) {
      const coord = new Map(fincas.filter((x) => x.latitud != null && x.longitud != null).map((x) => [x.uuid, [Number(x.latitud), Number(x.longitud)]]));
      const dist = ([a, b]) => {
        const r = Math.PI / 180;
        const dLat = (a - Number(f.latitud)) * r;
        const dLon = (b - Number(f.longitud)) * r;
        const h = Math.sin(dLat / 2) ** 2 + Math.cos(a * r) * Math.cos(Number(f.latitud) * r) * Math.sin(dLon / 2) ** 2;
        return 2 * 6371 * Math.asin(Math.sqrt(h));
      };
      let mejor = Infinity;
      for (const e of estaciones) {
        for (const a of e.fincas || []) {
          const c = coord.get(a.uuid);
          if (c && dist(c) < mejor) {
            mejor = dist(c);
            elegida = e;
          }
        }
      }
    }
    if (elegida) setEstacion(elegida.id);
  }, [fincaUuid, estaciones, fincas]);

  useEffect(() => {
    apiFetchTodos(`/semanas?limit=100&anio=${anio}`)
      .then((l) => setSemanasAnio((l?.items || []).filter((x) => Number(x.anio) === Number(anio))))
      .catch(() => setSemanasAnio([]));
    apiFetchTodos(`/semanas?limit=100&anio=${anio - 1}`)
      .then((l) => setSemanasPrev((l?.items || []).filter((x) => Number(x.anio) === Number(anio) - 1).sort((a, b) => a.numeroSemana - b.numeroSemana)))
      .catch(() => setSemanasPrev([]));
  }, [anio]);

  // Clima diario de la estación → por número de semana: UC y lluvia suman; temperaturas, humedad y viento promedian.
  useEffect(() => {
    if (fuenteClima !== "openmeteo") return;
    let vivo = true;
    const q = new URLSearchParams({ anio: String(anio), base: String(ucBase) });
    if (fincaUuid) q.set("fincaUuids", fincaUuid);
    const qp = new URLSearchParams(q);
    qp.set("anio", String(anio - 1));
    apiFetch(`/estacion-meteorologica/open-meteo/semanal?${qp}`)
      .then((l) => vivo && setUcPrevio((l || []).sort((a, b) => a.numeroSemana - b.numeroSemana).map((x) => x.uc ?? null)))
      .catch(() => vivo && setUcPrevio([]));
    apiFetch(`/estacion-meteorologica/open-meteo/semanal?${q}`)
      .then((l) => {
        if (!vivo) return;
        const out = new Map();
        (l || []).forEach(({ numeroSemana, codigo, ...v }) => {
          if (Object.keys(v).length) out.set(numeroSemana, v);
        });
        setClima(out);
      })
      .catch(() => vivo && setClima(new Map()));
    return () => {
      vivo = false;
    };
  }, [fuenteClima, anio, fincaUuid, ucBase]);

  useEffect(() => {
    if (fuenteClima !== "estacion") return;
    if (!estacion || !semanasAnio.length) return setClima(new Map());
    const desde = [...semanasPrev, ...semanasAnio].reduce((m, x) => (x.fechaInicio < m ? x.fechaInicio : m), semanasAnio[0].fechaInicio);
    const hasta = semanasAnio.reduce((m, x) => (x.fechaFin > m ? x.fechaFin : m), semanasAnio[0].fechaFin);
    let vivo = true;
    apiFetch(`/estacion-meteorologica/historico?estacion=${estacion}&fechaDesde=${desde}&fechaHasta=${hasta}`)
      .then((res) => {
        if (!vivo) return;
        const dias = res?.items || res || [];
        const ucDe = (sem) => {
          const v = dias
            .filter((x) => x.fecha >= sem.fechaInicio && x.fecha <= sem.fechaFin && x.temperaturaMaxima != null && x.temperaturaMinima != null)
            .map((x) => (Number(x.temperaturaMaxima) + Number(x.temperaturaMinima)) / 2 - ucBase);
          return v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 10) / 10 : null;
        };
        setUcPrevio(semanasPrev.map(ucDe));
        const out = new Map();
        for (const sem of semanasAnio) {
          const d = dias.filter((x) => x.fecha >= sem.fechaInicio && x.fecha <= sem.fechaFin);
          if (!d.length) continue;
          const prom = (k) => {
            const v = d.map((x) => x[k]).filter((x) => x != null).map(Number);
            return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
          };
          const suma = (f) => {
            const v = d.map(f).filter((x) => x != null && !Number.isNaN(x));
            return v.length ? Math.round(v.reduce((a, b) => a + b, 0) * 10) / 10 : null;
          };
          out.set(sem.numeroSemana, {
            uc: suma((x) => (x.temperaturaMaxima == null || x.temperaturaMinima == null ? null : (Number(x.temperaturaMaxima) + Number(x.temperaturaMinima)) / 2 - ucBase)),
            lluvia: suma((x) => (x.mm == null ? null : Number(x.mm))),
            tMedia: prom("temperatura"),
            tMax: prom("temperaturaMaxima"),
            tMin: prom("temperaturaMinima"),
            humedad: prom("humedadRelativa"),
            viento: prom("vientoVelocidad"),
          });
        }
        setClima(out);
      })
      .catch(() => vivo && setClima(new Map()));
    return () => {
      vivo = false;
    };
  }, [fuenteClima, estacion, semanasAnio, semanasPrev, ucBase]);

  useEffect(() => {
    const finca = fincas.find((f) => f.uuid === fincaUuid);
    if (fincaUuid && !finca) {
      // Finca guardada que ya no está en la lista: vuelve a "Todas".
      if (fincas.length) setFincaUuid("");
      return;
    }
    let vivo = true;
    setLoading(true);
    setError("");
    const pd = new URLSearchParams({ anio: String(anio) });
    if (finca) pd.set("fincas", String(finca.id));
    const pr = new URLSearchParams({ anios: String(anio), tipo: "REPIQUE" });
    if (finca) pr.set("fincaUuids", finca.uuid);
    Promise.all([apiFetch(`/dashboard/resumen?${pd}`), apiFetch(`/racimo-movimientos/reporte-embolses?${pr}`).catch(() => null)])
      .then(([res, rep]) => {
        if (!vivo) return;
        const porSemana = new Map();
        const fila = (n, codigo) => {
          if (!porSemana.has(n)) porSemana.set(n, { numeroSemana: n, codigo: codigo || `S${n}` });
          return porSemana.get(n);
        };
        const volcar = (arr, claves) =>
          (arr || []).forEach((p) => {
            const f = fila(p.numeroSemana, p.semanaCodigo);
            claves.forEach((k) => (f[k] = p[k] ?? null));
          });
        volcar(res.ratioAnual, ["cajas", "cajasExternas", "racimosCortados", "ratio"]);
        volcar(res.embolseAnual, ["embolse"]);
        volcar(res.hectareasAnual, ["hectareas", "embolsesPorHa", "cajasPorHa"]);
        volcar(res.aprovechamientoAnual, ["aprovechamiento"]);
        const anioRep = rep?.anios?.find((a) => a.anio === anio) || rep?.anios?.[0];
        (anioRep?.puntos || []).forEach((p) => (fila(p.numeroSemana, p.codigo).repique = p.totalEmbolsado ?? null));
        setFilasBase([...porSemana.values()].sort((a, b) => a.numeroSemana - b.numeroSemana));
      })
      .catch((e) => vivo && setError(e.message))
      .finally(() => vivo && setLoading(false));
    return () => {
      vivo = false;
    };
  }, [fincaUuid, anio, fincas]);

  // Filas con el desfase aplicado a cada métrica (lo usan la gráfica, el tooltip y la correlación).
  const filas = useMemo(() => {
    // Une producción y clima por número de semana.
    const unidas = new Map(filasBase.map((f) => [f.numeroSemana, { ...f, ...(clima.get(f.numeroSemana) || {}) }]));
    for (const [n, c] of clima) if (!unidas.has(n)) unidas.set(n, { numeroSemana: n, codigo: `S${n}`, ...c });
    const base = [...unidas.values()].sort((a, b) => a.numeroSemana - b.numeroSemana);
    const porNum = new Map(base.map((f) => [f.numeroSemana, f]));
    const edad = Math.max(1, Math.min(30, Math.trunc(Number(edadUc)) || 1));
    if (edad > 1) {
      // Se calcula sobre las UC semanales originales; sin las N semanas completas queda vacío.
      // Secuencia continua: semanas del año anterior + semanas del año, para acumular cruzando el cambio de año.
      const ucSemana = new Map(base.map((f) => [f.numeroSemana, f.uc]));
      const maxN = base.length ? base[base.length - 1].numeroSemana : 0;
      const seq = [...ucPrevio, ...Array.from({ length: maxN }, (_, i) => ucSemana.get(i + 1) ?? null)];
      for (const f of base) {
        let suma = 0;
        let completo = true;
        const g = ucPrevio.length + f.numeroSemana - 1;
        for (let i = 0; i < edad; i++) {
          const v = seq[g - i];
          if (v == null) {
            completo = false;
            break;
          }
          suma += Number(v);
        }
        f.uc = completo ? Math.round(suma * 10) / 10 : null;
      }
    }
    return base.map((f) => {
      const o = { ...f };
      METRICAS.forEach(({ id }) => {
        const d = Number(desfase[id]) || 0;
        if (d) o[id] = porNum.get(f.numeroSemana - d)?.[id] ?? null;
      });
      return o;
    });
  }, [filasBase, clima, desfase, edadUc, ucPrevio]);


  const pares = useMemo(() => {
    const out = [];
    for (let i = 0; i < sel.length; i++) for (let j = i + 1; j < sel.length; j++) out.push({ a: sel[i], b: sel[j], ...pearson(filas, sel[i], sel[j]) });
    return out.sort((x, y) => Math.abs(y.r ?? 0) - Math.abs(x.r ?? 0));
  }, [filas, sel]);

  const etiqueta = (k) => `${POR_ID[k].label}${k === "uc" && Number(edadUc) > 1 ? ` acum. edad ${edadUc}` : ""}${Number(desfase[k]) ? ` (${Number(desfase[k]) > 0 ? "+" : ""}${desfase[k]} sem.)` : ""}`;
  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const anios = [];
  for (let i = anioActual - 5; i <= anioActual; i++) anios.push(i);

  const TooltipReal = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const f = payload[0].payload;
    return (
      <div className="bg-white border rounded-3 shadow-sm p-2 small">
        <div className="fw-semibold mb-1">{f.codigo || `Semana ${label}`}</div>
        {sel.map((k) => (
          <div key={k} className="d-flex align-items-center gap-2">
            <span style={{ color: POR_ID[k].color }}>●</span>
            <span>
              {POR_ID[k].label}
              {Number(desfase[k]) ? ` (${Number(desfase[k]) > 0 ? "+" : ""}${desfase[k]} sem.)` : ""}:
            </span>
            <span className="fw-bold">{fmt(f[k], POR_ID[k].dec)}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <RequirePermission code="menu.reportes">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-3">
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <FiShuffle /> Gráficas correlacionadas
          </h1>
          <p className="text-secondary mb-0">Superpone las métricas de los reportes por semana y mide qué tanto se mueven juntas.</p>
        </div>

        <div className="card border-0 shadow-sm rounded-4 mb-3">
          <div className="card-body p-3">
            {/* Filtros */}
            <div className="row g-2 align-items-end pb-3 mb-3 border-bottom">
              <div className="col-12 col-md-4">
                <label className="form-label small fw-medium mb-1">Finca (producción)</label>
                <select className="form-select form-select-sm" value={fincaUuid} onChange={(e) => setFincaUuid(e.target.value)}>
                  <option value="">Todas las fincas</option>
                  {fincas.map((f) => (
                    <option key={f.uuid} value={f.uuid}>
                      {f.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-4 col-md-2">
                <label className="form-label small fw-medium mb-1">Año</label>
                <select className="form-select form-select-sm" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
                  {anios.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-8 col-md-4">
                <label className="form-label small fw-medium mb-1">Clima y UC</label>
                <select
                  className="form-select form-select-sm"
                  value={fuenteClima === "openmeteo" ? "openmeteo" : `e${estacion ?? ""}`}
                  onChange={(e) => {
                    if (e.target.value === "openmeteo") return setFuenteClima("openmeteo");
                    setFuenteClima("estacion");
                    setEstacion(Number(e.target.value.slice(1)));
                  }}
                >
                  {estaciones.length > 0 && (
                    <optgroup label="Estaciones">
                      {estaciones.map((e) => (
                        <option key={e.id} value={`e${e.id}`}>
                          {e.nombre}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Open-Meteo">
                    <option value="openmeteo">Open-Meteo {fincaUuid ? "(finca elegida)" : "(todas las fincas)"}</option>
                  </optgroup>
                </select>
              </div>
              <div className="col-12 col-md-2">
                <label className="form-label small fw-medium mb-1">Vista</label>
                <select className="form-select form-select-sm" value={vista} onChange={(e) => setVista(e.target.value)}>
                  <option value="separadas">Separadas</option>
                  <option value="superpuestas">Superpuestas</option>
                </select>
              </div>
            </div>

            {/* Métricas: producción y clima lado a lado. Una métrica elegida muestra su desfase (semanas) dentro del mismo chip. */}
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="small text-secondary">
                Elige las métricas a comparar. En cada una elegida puedes poner un <strong>desfase</strong> en semanas (+N la corre a la derecha, −N a la izquierda).
              </span>
              {sel.some((k) => Number(desfase[k])) && (
                <button type="button" className="btn btn-link btn-sm text-decoration-none p-0 ms-2 text-nowrap" onClick={() => setDesfase({})}>
                  Quitar desfases
                </button>
              )}
            </div>
            <div className="row g-3">
              {[
                ["Producción", METRICAS.filter((m) => !m.clima), "col-12 col-xl-7"],
                [fuenteClima === "openmeteo" ? `Clima Open-Meteo · UC base ${ucBase} °C` : `Clima de la estación · UC base ${ucBase} °C`, METRICAS.filter((m) => m.clima), "col-12 col-xl-5"],
              ].map(([grupo, lista, col]) => (
                <div key={grupo} className={col}>
                  <div className="border rounded-3 p-2 h-100" style={{ background: "#fafcfb" }}>
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                      <div className="text-uppercase fw-semibold text-secondary" style={{ fontSize: "0.68rem", letterSpacing: "0.04em" }}>
                        {grupo}
                      </div>
                      {lista.some((m) => m.conEdad) && (
                        <div className="d-flex align-items-center gap-1" title="UC acumuladas en las N semanas que terminan en cada semana (edad 1 = UC de la semana)">
                          <span className="small text-secondary" style={{ fontSize: "0.72rem" }}>UC acumuladas a edad</span>
                          <input
                            type="number"
                            min={1}
                            max={30}
                            className="form-control form-control-sm text-center py-0"
                            style={{ width: 52, fontSize: "0.75rem" }}
                            value={edadUc}
                            onChange={(e) => setEdadUc(e.target.value)}
                            onBlur={(e) => setEdadUc(String(Math.max(1, Math.min(30, Math.trunc(Number(e.target.value)) || 1))))}
                          />
                        </div>
                      )}
                    </div>
                    {/* Todas las métricas del mismo ancho (cuadrícula de columnas iguales). */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))", gap: 4 }}>
                      {lista.map((m) => {
                        const on = sel.includes(m.id);
                        return (
                          <div
                            key={m.id}
                            className="d-flex align-items-center rounded-pill"
                            style={{ border: `1px solid ${on ? m.color : "#d1d5db"}`, background: on ? `${m.color}14` : "#fff", overflow: "hidden" }}
                          >
                            <button
                              type="button"
                              className="btn btn-sm border-0 d-flex align-items-center gap-1 flex-grow-1 text-start text-truncate"
                              style={{ minWidth: 0, fontSize: "0.75rem", padding: "2px 9px", color: on ? m.color : "#64748b", fontWeight: on ? 600 : 400, background: "transparent" }}
                              onClick={() => toggle(m.id)}
                            >
                              <span style={{ width: 7, height: 7, borderRadius: "50%", background: on ? m.color : "#cbd5e1" }} />
                              {m.label}
                            </button>
                            {on && (
                              <input
                                type="number"
                                min={-26}
                                max={26}
                                step={1}
                                title="Desfase en semanas"
                                placeholder="±0"
                                className="border-0 text-center"
                                style={{ width: 42, fontSize: "0.72rem", padding: "2px 2px", background: "#fff", borderLeft: `1px solid ${m.color}55`, outline: "none", color: m.color }}
                                value={desfase[m.id] ?? ""}
                                onChange={(e) => setDesfase((d) => ({ ...d, [m.id]: e.target.value }))}
                                onBlur={(e) => {
                                  const n = Math.trunc(Number(e.target.value));
                                  setDesfase((d) => ({ ...d, [m.id]: Number.isFinite(n) && n !== 0 ? String(Math.max(-26, Math.min(26, n))) : "" }));
                                }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger small py-2">{error}</div>}

        <div className="card border-0 shadow-sm rounded-4 mb-3">
          <div className="card-body p-3">
            {sel.length === 0 ? (
              <div className="text-secondary small text-center py-5">Elige al menos una métrica.</div>
            ) : loading ? (
              <div className="text-secondary small text-center py-5">Cargando…</div>
            ) : (
              vista === "separadas" ? (
                // Una gráfica por métrica, una debajo de otra, con el mismo eje de semanas y el cursor sincronizado (syncId).
                <div className="d-flex flex-column gap-1">
                  {sel.map((k, i) => (
                    <div key={k}>
                      <div className="d-flex align-items-center gap-2 small fw-semibold" style={{ color: POR_ID[k].color, fontSize: "0.75rem", paddingLeft: 58 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: POR_ID[k].color }} />
                        {etiqueta(k)}
                      </div>
                      <ResponsiveContainer width="100%" height={i === sel.length - 1 ? 140 : 118}>
                        <LineChart data={filas} syncId="correlacion" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#eef2f0" />
                          <XAxis dataKey="numeroSemana" tick={{ fontSize: 10 }} hide={i !== sel.length - 1} />
                          <YAxis
                            width={58}
                            tick={{ fontSize: 10, fill: POR_ID[k].color }}
                            axisLine={{ stroke: POR_ID[k].color }}
                            tickLine={false}
                            domain={["auto", "auto"]}
                            tickCount={4}
                            tickFormatter={(v) => fmt(v, POR_ID[k].dec && Math.abs(v) < 100 ? 1 : 0)}
                          />
                          <Tooltip content={<TooltipReal />} />
                          <Line type="monotone" dataKey={k} stroke={POR_ID[k].color} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ))}
                </div>
              ) : (
              <>
              <div className="d-flex justify-content-end mb-1">
                <div className="form-check form-switch mb-0">
                  <input className="form-check-input" type="checkbox" role="switch" id="corrIndice" checked={indice} onChange={(e) => setIndice(e.target.checked)} />
                  <label className="form-check-label small" htmlFor="corrIndice">
                    Un eje Y por métrica
                  </label>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={380}>
                <LineChart data={filas} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="numeroSemana" tick={{ fontSize: 11 }} />
                  {/* Un eje por métrica (con su color); con una métrica resaltada, solo se ve su eje. */}
                  {indice ? (
                    sel.map((k, i) => (
                      <YAxis
                        key={k}
                        yAxisId={k}
                        orientation={i % 2 ? "right" : "left"}
                        width={52}
                        hide={(!!foco && foco !== k) || ley.oculta("g", k)}
                        tick={{ fontSize: 10, fill: POR_ID[k].color }}
                        axisLine={{ stroke: POR_ID[k].color }}
                        tickLine={{ stroke: POR_ID[k].color }}
                        domain={["auto", "auto"]}
                        tickFormatter={(v) => fmt(v, POR_ID[k].dec && Math.abs(v) < 100 ? 1 : 0)}
                      />
                    ))
                  ) : (
                    <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} tickFormatter={(v) => fmt(v)} />
                  )}
                  <Tooltip content={<TooltipReal />} />
                  <Legend
                    wrapperStyle={{ fontSize: 12, cursor: "pointer" }}
                    onMouseEnter={(o) => setFoco(o?.dataKey ?? null)}
                    onMouseLeave={() => setFoco(null)}
                    onClick={(o, i, e) => ley.click("g", o, e)}
                  />
                  {sel.map((k) => (
                    <Line
                      key={k}
                      yAxisId={indice ? k : undefined}
                      type="monotone"
                      dataKey={k}
                      name={etiqueta(k)}
                      stroke={POR_ID[k].color}
                      strokeWidth={foco === k ? 3 : 2}
                      strokeOpacity={foco && foco !== k ? 0.12 : 1}
                      hide={ley.oculta("g", k)}
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
              <div className="form-text text-center mt-0">Pasa el mouse por la leyenda para resaltar una línea; clic para ver solo esa (Ctrl + clic suma otras).</div>
              </>
              )
            )}
          </div>
        </div>

        {sel.length >= 2 && !loading && (
          <div className="row g-3">
            <div className="col-12 col-xl-7">
              <div className="card border-0 shadow-sm rounded-4 h-100">
                <div className="card-body p-3">
                  <div className="fw-semibold small mb-2">Matriz de correlación</div>
                  <div className="table-responsive">
                    <table className="table table-sm table-bordered small mb-0 text-center align-middle">
                      <thead>
                        <tr>
                          <th />
                          {sel.map((k) => (
                            <th key={k} className="fw-semibold" style={{ fontSize: "0.72rem" }}>
                              {POR_ID[k].label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sel.map((a) => (
                          <tr key={a}>
                            <th className="text-start fw-semibold" style={{ fontSize: "0.72rem" }}>
                              {POR_ID[a].label}
                            </th>
                            {sel.map((b) => {
                              const r = a === b ? 1 : pearson(filas, a, b).r;
                              return (
                                <td key={b} style={colorR(r)} title={fuerza(r)}>
                                  {r == null ? "—" : r.toFixed(2)}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="form-text">1 = se mueven igual · 0 = sin relación · −1 = cuando una sube la otra baja. Correlación no implica causa.</div>
                </div>
              </div>
            </div>
            <div className="col-12 col-xl-5">
              <div className="card border-0 shadow-sm rounded-4 h-100">
                <div className="card-body p-3">
                  <div className="fw-semibold small mb-2">Pares más relacionados</div>
                  <ul className="list-unstyled small mb-0">
                    {pares.map((p) => (
                      <li key={`${p.a}-${p.b}`} className="d-flex align-items-center justify-content-between gap-2 py-1 border-bottom">
                        <span>
                          {POR_ID[p.a].label} ↔ {POR_ID[p.b].label}
                          <span className="text-secondary"> · {fuerza(p.r)} ({p.n} sem.)</span>
                        </span>
                        <span className="badge rounded-pill" style={colorR(p.r)}>
                          {p.r == null ? "—" : p.r.toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </RequirePermission>
  );
}
