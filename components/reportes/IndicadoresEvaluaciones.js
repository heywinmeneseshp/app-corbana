"use client";

import ProductividadSanidad from "@/components/reportes/ProductividadSanidad";
import AreasPorUsuario from "@/components/dashboard/AreasPorUsuario";
import FincasEvaluadasSemana from "@/components/reportes/FincasEvaluadasSemana";
import { useEffect, useMemo, useState } from "react";
import {
  FiTrendingUp,
  FiUsers,
  FiMap,
  FiChevronRight,
  FiArrowLeft,
  FiCheck,
  FiCloudRain,
  FiActivity,
  FiLayers,
  FiBarChart2,
  FiFilter,
  FiPackage,
  FiMapPin,
} from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import ModalShell from "@/components/ModalShell";
import SemanaAutocomplete from "@/components/SemanaAutocomplete";
import { COLORES_CINTA } from "@/components/reportes/PromedioPorSemanaChart";
import MapaEvaluacionesModal from "@/components/reportes/MapaEvaluacionesModal";
import GraficoEmbolsesCompacto from "@/components/reportes/GraficoEmbolsesCompacto";
import dynamic from "next/dynamic";


const TIPOS_COLUMNA = ["Índice de infección", "Conteo de Hojas", "Suma Bruta"];
const LABELS = {
  "Índice de infección": "Índice",
  "Conteo de Hojas": "Conteo",
  "Suma Bruta": "Suma",
};

const ESTILO_INFECCION = {
  fondo: "linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)",
  borde: "#fecdd3",
  color: "#be123c",
  iconoFondo: "#ffe4e6",
};

const ESTILO_SUMA = {
  fondo: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
  borde: "#bfdbfe",
  color: "#1d4ed8",
  iconoFondo: "#dbeafe",
};

const ESTILO_EMISION = {
  fondo: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
  borde: "#bbf7d0",
  color: "#166534",
  iconoFondo: "#dcfce7",
};

const ESTILO_LLUVIA = {
  fondo: "linear-gradient(135deg, #effdf5 0%, #d1fae5 100%)",
  borde: "#a7f3d0",
  color: "#047857",
  iconoFondo: "#d1fae5",
};

function hoyIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function MiniCard({ icono, etiqueta, valor, unidad, n, estilo, pie, title, onClick }) {
  return (
    <div
      className="rounded-4 shadow-sm h-100 p-3 d-flex flex-column"
      title={title}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => (e.key === "Enter" || e.key === " ") && onClick() : undefined}
      style={{ background: estilo.fondo, border: `1px solid ${estilo.borde}`, cursor: onClick ? "pointer" : undefined }}
    >
      <div className="d-flex align-items-center justify-content-between mb-2">
        <span
          className="text-uppercase fw-semibold"
          style={{ fontSize: 10.5, letterSpacing: "0.08em", color: estilo.color }}
        >
          {etiqueta}
        </span>
        <span
          className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
          style={{ width: 30, height: 30, background: "rgba(255,255,255,0.75)", color: estilo.color }}
        >
          {icono}
        </span>
      </div>
      <div className="d-flex align-items-end gap-1">
        <span className="fw-bold lh-1" style={{ fontSize: 26, color: "#1e293b" }}>
          {valor}
        </span>
        {unidad && (
          <span className="fw-semibold lh-1 mb-1" style={{ fontSize: 13, color: estilo.color }}>
            {unidad}
          </span>
        )}
      </div>
      <span
        className="badge rounded-pill align-self-start mt-2"
        style={{ background: "rgba(255,255,255,0.75)", color: "#475569", fontWeight: 500 }}
      >
        {pie ?? `${n} evaluación(es)`}
      </span>
    </div>
  );
}

// Panel de indicadores de la página de evaluaciones: promedios de la semana
// seleccionada (infección, suma bruta, precipitación) y conteos por finca /
// lote con navegación por niveles que también filtra todo el panel.
export default function IndicadoresEvaluaciones() {
  const [fincas, setFincas] = useState([]);
  const [semanas, setSemanas] = useState([]);
  const [fincaUuid, setFincaUuid] = useState("");
  const [usuarioUuid, setUsuarioUuid] = useState("");
  const [loteUuid, setLoteUuid] = useState("");
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [semanaUuid, setSemanaUuid] = useState("");
  // Período del tablero: una semana o un mes completo (las semanas cuyo jueves cae en el mes).
  const [periodo, setPeriodo] = useState("semana");
  const [mes, setMes] = useState(new Date().getMonth() + 1);
  const [data, setData] = useState(null);
  const [emisionModal, setEmisionModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ruta, setRuta] = useState([]);
  const [edadModal, setEdadModal] = useState(null);
  const [mapaFinca, setMapaFinca] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch("/fincas?limit=100"), apiFetch(`/semanas?anio=${anio}&limit=100`)])
      .then(([fincasData, semanasData]) => {
        setFincas(fincasData.items || []);
        const semanasAnio = (semanasData.items || []).sort((a, b) => a.numeroSemana - b.numeroSemana);
        setSemanas(semanasAnio);
        const hoy = hoyIso();
        const idxActual = semanasAnio.findIndex((s) => hoy >= s.fechaInicio && hoy <= s.fechaFin);
        // Por defecto se abre en la semana ANTERIOR a la actual — la semana
        // en curso todavía no suele tener todas las evaluaciones cargadas.
        // (Si la actual es la primera del año, se queda en ella.)
        const porDefecto =
          idxActual > 0 ? semanasAnio[idxActual - 1] : idxActual === 0 ? semanasAnio[0] : null;
        if (porDefecto) setSemanaUuid((prev) => prev || porDefecto.uuid);
      })
      .catch((err) => setError(err.message));
  }, [anio]);

  useEffect(() => {
    if (periodo === "semana" && !semanaUuid) return;
    let cancelado = false;
    setLoading(true);
    setError("");
    const params = periodo === "mes" ? new URLSearchParams({ anio: String(anio), mes: String(mes) }) : new URLSearchParams({ semanaUuid });
    if (fincaUuid) params.set("fincaUuid", fincaUuid);
    if (usuarioUuid) params.set("usuarioUuid", usuarioUuid);
    if (loteUuid) params.set("loteUuid", loteUuid);
    apiFetch(`/evaluaciones/indicadores?${params.toString()}`)
      .then((res) => {
        if (cancelado) return;
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelado) return;
        setError(err.message);
        setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [periodo, anio, mes, semanaUuid, fincaUuid, usuarioUuid, loteUuid]);

  useEffect(() => {
    setRuta([]);
    setLoteUuid("");
    setEdadModal(null);
  }, [periodo, mes, semanaUuid, usuarioUuid]);

  const fincaNombre = fincas.find((f) => f.uuid === fincaUuid)?.nombre;
  const usuarioNombre = data?.evaluadores?.find((u) => u.uuid === usuarioUuid);
  const usuarioNombreCompleto = usuarioNombre
    ? `${usuarioNombre.nombre || ""} ${usuarioNombre.apellido || ""}`.trim() || usuarioNombre.usuario
    : "";
  const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const esMes = periodo === "mes";
  // En vista mensual, la semana de referencia (gráficas «hasta la semana» y mapa) es la última semana del mes.
  const semanasDelMes = semanas.filter((s) => {
    const d = new Date(`${s.fechaInicio}T00:00:00`);
    d.setDate(d.getDate() + 3);
    return d.getFullYear() === anio && d.getMonth() + 1 === mes;
  });
  const semanaSeleccionada = esMes ? semanasDelMes[semanasDelMes.length - 1] : semanas.find((s) => s.uuid === semanaUuid);
  const semanaNombre = semanaSeleccionada?.codigo || "";
  const listo = esMes || !!semanaUuid;
  const loteActivo = (data?.porFinca || [])
    .flatMap((f) => f.lotes || [])
    .find((l) => l.uuid === loteUuid);
  const evaluadores = (data?.evaluadores || []).sort((a, b) =>
    `${a.nombre || ""} ${a.apellido || ""}`.localeCompare(`${b.nombre || ""} ${b.apellido || ""}`),
  );

  const resumen = useMemo(() => {
    if (!data) return null;
    const { promedios, porFinca, totalEvaluaciones } = data;
    const porTipo = {};
    (porFinca || []).forEach((f) => {
      Object.entries(f.tipos || {}).forEach(([tipo, n]) => {
        porTipo[tipo] = (porTipo[tipo] || 0) + n;
      });
    });
    return { promedios, totalEvaluaciones, porTipo };
  }, [data]);

  const nivel = useMemo(() => {
    if (!data?.porFinca) return { filas: [], tipo: "finca" };
    const [finca] = ruta;
    if (finca) {
      const f = data.porFinca.find((x) => x.finca === finca);
      return { filas: f?.lotes || [], tipo: "lote", finca: f };
    }
    // También las fincas sin evaluaciones en la semana (con "—" y total 0), para ver cuáles faltan. Las externas no llevan
    // seguimiento; con una finca filtrada solo se muestra esa.
    const conDatos = new Set(data.porFinca.map((f) => f.uuid));
    const sinEvaluaciones = fincas
      .filter((f) => !data.fincasConObjetivos || data.fincasConObjetivos.includes(f.uuid)) // solo fincas con objetivos de evaluación
      .filter((f) => !f.esExterna && f.estado !== false && !conDatos.has(f.uuid) && (!fincaUuid || f.uuid === fincaUuid))
      .map((f) => ({ uuid: f.uuid, finca: f.nombre, tipos: {}, total: 0, lotes: [], sinEvaluaciones: true }));
    // Primero las que tienen evaluaciones y al final las que no; cada grupo en orden alfabético.
    const porNombre = (x, y) => String(x.finca).localeCompare(String(y.finca), "es");
    const faltan = data.faltantesPorFinca || {};
    const filas = [...[...data.porFinca].sort(porNombre), ...sinEvaluaciones.sort(porNombre)].map((f) => ({ ...f, faltan: faltan[f.uuid] || {}, est: data.estacionesPorFinca?.[f.uuid], pctMes: data.cumplimientoMes ? data.cumplimientoMes[f.uuid] || {} : null }));
    return { filas, tipo: "finca" };
  }, [data, ruta, fincas, fincaUuid]);

  const tiposVisibles = useMemo(() => {
    const set = new Set();
    nivel.filas.forEach((f) => [...Object.keys(f.tipos || {}), ...Object.keys(f.faltan || {})].forEach((t) => set.add(t)));
    if (nivel.tipo === "lote" && nivel.finca) {
      Object.keys(nivel.finca.tipos || {}).forEach((t) => set.add(t));
    }
    return [...set].sort((a, b) => {
      const ia = TIPOS_COLUMNA.indexOf(a);
      const ib = TIPOS_COLUMNA.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [nivel]);

  const tituloNivel = nivel.tipo === "finca" ? "Fincas" : `Lotes de ${ruta[0]}`;

  return (
    <div className="rounded-4 border shadow-sm p-3 p-lg-4 mb-3" style={{ background: "#ffffff" }}>
      {/* Cabecera + filtros */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
        <div className="d-flex align-items-center gap-2">
          <span
            className="rounded-circle d-flex align-items-center justify-content-center text-white"
            style={{ width: 38, height: 38, background: "linear-gradient(135deg,#16a34a,#0d9488)" }}
          >
            <FiTrendingUp size={19} />
          </span>
          <div>
            <h2 className="h6 fw-bold mb-0" style={{ color: "#0f172a" }}>
              Indicadores de Evaluaciones
            </h2>
            <p className="text-secondary small mb-0">Promedios y conteos {esMes ? "del mes" : "de la semana"} seleccionad{esMes ? "o" : "a"}</p>
          </div>
        </div>
        <div className="d-flex flex-wrap gap-2 align-items-end">
          <div>
            <label className="form-label small fw-medium text-secondary mb-1">Año</label>
            <input
              type="number"
              className="form-control form-control-sm rounded-3 shadow-sm"
              style={{ width: 90, borderColor: "#e2e8f0" }}
              value={anio}
              onChange={(e) => setAnio(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="form-label small fw-medium text-secondary mb-1">Ver por</label>
            <select
              className="form-select form-select-sm rounded-3 shadow-sm"
              style={{ width: 110, borderColor: "#e2e8f0" }}
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
            >
              <option value="semana">Semana</option>
              <option value="mes">Mes</option>
            </select>
          </div>
          {esMes ? (
            <div>
              <label className="form-label small fw-medium text-secondary mb-1">Mes</label>
              <select
                className="form-select form-select-sm rounded-3 shadow-sm"
                style={{ width: 150, borderColor: "#e2e8f0" }}
                value={mes}
                onChange={(e) => setMes(Number(e.target.value))}
              >
                {MESES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="form-label small fw-medium text-secondary mb-1">Semana</label>
              <SemanaAutocomplete
                semanas={semanas}
                value={semanaUuid}
                onChange={setSemanaUuid}
                placeholder="Busca una semana"
                width={150}
                limit={50}
              />
            </div>
          )}
          {[
            {
              label: "Finca",
              value: fincaUuid,
              onChange: (v) => {
                setFincaUuid(v);
                setLoteUuid("");
                setRuta([]);
              },
              placeholder: "Todas",
              options: fincas.filter((f) => !data?.fincasConObjetivos || data.fincasConObjetivos.includes(f.uuid)).map((f) => ({ value: f.uuid, text: f.nombre })),
            },
            {
              label: "Usuario",
              value: usuarioUuid,
              onChange: setUsuarioUuid,
              placeholder: "Todos",
              options: evaluadores.map((u) => ({
                value: u.uuid,
                text: `${u.nombre || ""} ${u.apellido || ""}`.trim() || u.usuario,
              })),
            },
          ].map((sel) => (
            <div key={sel.label}>
              <label className="form-label small fw-medium text-secondary mb-1">{sel.label}</label>
              <select
                className="form-select form-select-sm rounded-3 shadow-sm"
                style={{ width: 150, borderColor: "#e2e8f0" }}
                value={sel.value}
                onChange={(e) => sel.onChange(e.target.value)}
              >
                <option value="">{sel.placeholder}</option>
                {sel.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.text}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger py-2 small rounded-3" role="alert">
          {error}
        </div>
      )}

      {loading && (
        <div className="d-flex justify-content-center align-items-center py-5 text-secondary">
          <div className="spinner-border spinner-border-sm me-2" role="status"></div>
          <span className="small">Cargando indicadores...</span>
        </div>
      )}

      {!loading && !error && !listo && (
        <p className="text-secondary small py-5 text-center mb-0">Selecciona una semana para ver los indicadores.</p>
      )}

      {!loading && !error && listo && resumen && (
        <>
          {/* Filtro activo en migas */}
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            <span className="badge rounded-pill border bg-light text-dark px-3 py-2 fw-medium">
              <FiBarChart2 className="me-1" style={{ marginTop: -2 }} />
              {esMes
                ? `${MESES[mes - 1]} ${anio}${data?.mes?.semanas?.length ? ` · ${data.mes.semanas[0]} a ${data.mes.semanas[data.mes.semanas.length - 1]}` : ""}`
                : `Semana ${semanaNombre}`}
            </span>
            {fincaNombre && (
              <span className="badge rounded-pill border bg-light text-dark px-3 py-2 fw-medium">
                <FiMap className="me-1" />
                {fincaNombre}
              </span>
            )}
            {loteActivo && (
              <span className="badge rounded-pill border bg-light text-dark px-3 py-2 fw-medium">
                Lote {loteActivo.lote}
              </span>
            )}
            {usuarioNombreCompleto && (
              <span className="badge rounded-pill border bg-light text-dark px-3 py-2 fw-medium">
                <FiUsers className="me-1" />
                {usuarioNombreCompleto}
              </span>
            )}
            <span className="badge rounded-pill text-bg-success px-3 py-2 ms-auto">
              <FiLayers className="me-1" style={{ marginTop: -2 }} />
              {resumen.totalEvaluaciones} evaluación(es)
            </span>
          </div>

          {/* Tarjetas de promedios */}
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3 col-xl">
              <MiniCard
                icono={<FiActivity size={15} />}
                etiqueta="Índice de infección promedio"
                valor={resumen.promedios.indiceInfeccion != null ? resumen.promedios.indiceInfeccion.toFixed(2) : "—"}
                unidad="%"
                n={resumen.porTipo["Índice de infección"] || 0}
                estilo={ESTILO_INFECCION}
              />
            </div>
            <div className="col-6 col-md-3 col-xl">
              <MiniCard
                icono={<FiActivity size={15} />}
                etiqueta="YLI · YLS promedio"
                valor={
                  <span className="d-flex flex-column gap-1" style={{ fontSize: 20 }}>
                    <span>
                      <span className="fw-semibold" style={{ fontSize: 12, color: "#be123c" }}>YLI </span>
                      {resumen.promedios.yli != null ? resumen.promedios.yli.toFixed(2) : "—"}
                    </span>
                    <span>
                      <span className="fw-semibold" style={{ fontSize: 12, color: "#be123c" }}>YLS </span>
                      {resumen.promedios.yls != null ? resumen.promedios.yls.toFixed(2) : "—"}
                    </span>
                  </span>
                }
                unidad=""
                n={resumen.porTipo["Índice de infección"] || 0}
                estilo={ESTILO_INFECCION}
              />
            </div>
            <div className="col-6 col-md-3 col-xl">
              <MiniCard
                icono={<FiActivity size={15} />}
                etiqueta="Hojas totales (Índice)"
                valor={resumen.promedios.hojasTotales != null ? resumen.promedios.hojasTotales.toFixed(2) : "—"}
                unidad=""
                n={resumen.porTipo["Índice de infección"] || 0}
                estilo={ESTILO_INFECCION}
              />
            </div>
            <div className="col-6 col-md-3 col-xl">
              <MiniCard
                icono={<FiBarChart2 size={15} />}
                etiqueta="Suma bruta"
                // Hoja 3 y hoja 5, igual que la gráfica «Promedio de Suma Bruta por Hoja» para esta semana.
                valor={
                  <span className="d-flex flex-column gap-1" style={{ fontSize: 20 }}>
                    <span>
                      <span className="fw-semibold" style={{ fontSize: 12, color: "#2563eb" }}>H3 </span>
                      {resumen.promedios.sumaBrutaH3 != null ? resumen.promedios.sumaBrutaH3.toFixed(2) : "—"}
                    </span>
                    <span>
                      <span className="fw-semibold" style={{ fontSize: 12, color: "#f59e0b" }}>H5 </span>
                      {resumen.promedios.sumaBrutaH5 != null ? resumen.promedios.sumaBrutaH5.toFixed(2) : "—"}
                    </span>
                  </span>
                }
                unidad=""
                n={resumen.porTipo["Suma Bruta"] || 0}
                estilo={ESTILO_SUMA}
              />
            </div>
            <div className="col-6 col-md-3 col-xl">
              <MiniCard
                icono={<FiTrendingUp size={15} />}
                etiqueta="Emisión foliar"
                valor={data.emisionFoliar?.ritmo != null ? data.emisionFoliar.ritmo.toFixed(2) : "—"}
                unidad="hojas/sem"
                pie={data.emisionFoliar?.plantas ? `${data.emisionFoliar.plantas} planta(s) · 4 sem.` : "sin seguimiento"}
                title={
                  data.emisionFoliar
                    ? `Hojas nuevas por semana de las plantas de seguimiento vigentes, del ${data.emisionFoliar.desde} al ${data.emisionFoliar.hasta}. Cada tramo entre dos evaluaciones cuenta hojas nuevas ÷ semanas transcurridas (sirve si se evalúa cada 2 semanas).${data.emisionFoliar.descartados ? ` ${data.emisionFoliar.descartados} tramo(s) descartados (hojas que bajan o más de 4 semanas).` : ""}`
                    : undefined
                }
                estilo={ESTILO_EMISION}
                onClick={data.emisionFoliar?.detalle?.length ? () => setEmisionModal(true) : undefined}
              />
            </div>
            <div className="col-6 col-md-3 col-xl">
              <MiniCard
                icono={<FiCloudRain size={15} />}
                etiqueta="Precipitación"
                valor={data.precipitacion != null ? data.precipitacion.toFixed(1) : "—"}
                unidad="mm"
                n={data.precipitacion != null ? (esMes ? "mes" : "semana") : "—"}
                estilo={ESTILO_LLUVIA}
              />
            </div>

          </div>

          {/* Detalle por finca / lote + hojas por edad */}
          <div className="row g-3">
            <div className="col-12 col-lg-7">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-2 flex-wrap">
                <h3 className="h6 fw-semibold mb-0 d-flex align-items-center gap-2" style={{ color: "#0f172a" }}>
                  <span
                    className="rounded-circle d-inline-flex align-items-center justify-content-center"
                    style={{ width: 26, height: 26, background: "#ecfdf5", color: "#059669" }}
                  >
                    <FiUsers size={14} />
                  </span>
                  {tituloNivel}
                </h3>
                {nivel.tipo !== "finca" && (
                  <button
                    type="button"
                    className="btn btn-sm btn-light rounded-pill px-3 shadow-sm fw-medium"
                    style={{ borderColor: "#e2e8f0" }}
                    onClick={() => {
                      setRuta([]);
                      setFincaUuid("");
                      setLoteUuid("");
                    }}
                  >
                    <FiArrowLeft className="me-1" /> Volver
                  </button>
                )}
              </div>
              <div className="table-responsive rounded-4 border" style={{ borderColor: "#e2e8f0" }}>
                <table className="table table-sm table-hover mb-0 align-middle tabla-niveles" style={{ fontSize: "0.82rem" }}>
                  <thead
                    style={{
                      background: "linear-gradient(135deg,#f8fafc,#f1f5f9)",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <tr>
                      <th className="small fw-semibold text-secondary py-2 ps-2">{tituloNivel}</th>
                      {tiposVisibles.map((t) => (
                        <th key={t} className="small fw-semibold text-secondary text-center py-2 text-nowrap">
                          {LABELS[t] || t}
                        </th>
                      ))}
                      <th className="small fw-semibold text-secondary text-center py-2" style={{ width: 56 }}>
                        Total
                      </th>
                      <th className="text-end py-2" style={{ width: 62 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {nivel.filas.length === 0 && (
                      <tr>
                        <td colSpan={tiposVisibles.length + 3} className="text-center text-secondary py-4">
                          Sin evaluaciones en este nivel.
                        </td>
                      </tr>
                    )}
                    {nivel.filas.map((fila) => (
                      <FilaNivel
                        key={fila.uuid}
                        fila={fila}
                        tipoNivel={nivel.tipo}
                        tipos={tiposVisibles}
                        emision={(nivel.tipo === "lote" ? data.emisionFoliar?.porLote : data.emisionFoliar?.porFinca)?.[fila.uuid]}
                        activa={fila.uuid === loteUuid}
                        onOpen={() => {
                          setFincaUuid(fila.uuid);
                          setLoteUuid("");
                          setRuta([fila.finca]);
                        }}
                        onToggleLote={() => setLoteUuid(loteUuid === fila.uuid ? "" : fila.uuid)}
                        onVerMapa={() => setMapaFinca({ uuid: fila.uuid, nombre: fila.finca })}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-secondary small mb-0 mt-2">
                {nivel.tipo === "finca"
                  ? "Haz clic en una finca para ver sus lotes."
                  : "Haz clic en un lote para filtrar todo el panel por ese lote."}
              </p>
            </div>

            <div className="col-12 col-lg-5">
              <h3 className="h6 fw-semibold mb-2 d-flex align-items-center gap-2" style={{ color: "#0f172a" }}>
                <span
                  className="rounded-circle d-inline-flex align-items-center justify-content-center"
                  style={{ width: 26, height: 26, background: "#ecfdf5", color: "#059669" }}
                >
                  <FiMap size={14} />
                </span>
                Hojas promedio por edad de la planta
              </h3>
              <div className="table-responsive rounded-4 border" style={{ borderColor: "#e2e8f0" }}>
                <table className="table table-hover mb-0 align-middle">
                  <thead
                    style={{
                      background: "linear-gradient(135deg,#f8fafc,#f1f5f9)",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <tr>
                      <th className="small fw-semibold text-secondary py-2">Edad (semanas)</th>
                      <th className="small fw-semibold text-secondary py-2">Embolse</th>
                      <th className="small fw-semibold text-secondary text-end py-2">Hojas</th>
                      <th className="small fw-semibold text-secondary text-end py-2">N°</th>
                      <th className="small fw-semibold text-secondary text-end py-2" style={{ width: 40 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.promedios.hojasPorEdad.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center text-secondary py-4">
                          Sin conteos de hojas en {esMes ? "este mes" : "esta semana"}.
                        </td>
                      </tr>
                    )}
                    {resumen.promedios.hojasPorEdad.map((e) => (
                      <FilaEdad key={e.edad} edad={e} onOpen={() => setEdadModal(e)} />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Esquina inferior derecha del panel — pedido explícito */}
              <div className="mt-3">
                <GraficoEmbolsesCompacto
                  anio={anio}
                  hastaSemana={semanaSeleccionada?.numeroSemana}
                  fincaUuid={fincaUuid}
                  fincaNombre={fincas.find((f) => f.uuid === fincaUuid)?.nombre}
                />
              </div>
            </div>
            {/* Ancho completo, debajo del detalle por finca y de las hojas por edad. */}
            <div className="col-12">
              <AreasPorUsuario fincaUuid={fincaUuid} usuarioUuid={usuarioUuid} />
            </div>
          </div>
        </>
      )}

      {edadModal && (
        <ModalEdad edad={edadModal} onClose={() => setEdadModal(null)} />
      )}

      
      {emisionModal && data?.emisionFoliar && <ModalEmisionFoliar emision={data.emisionFoliar} onClose={() => setEmisionModal(false)} />}

      {mapaFinca && (
        <MapaEvaluacionesModal
          fincaUuid={mapaFinca.uuid}
          fincaNombre={mapaFinca.nombre}
          semanaUuid={semanaSeleccionada?.uuid || semanaUuid}
          semanaCodigo={semanaNombre}
          usuarioUuid={usuarioUuid}
          loteUuid={loteUuid}
          onClose={() => setMapaFinca(null)}
        />
      )}
      <div className="row g-3">
        <div className="col-12">
          <FincasEvaluadasSemana anio={anio} hastaSemana={semanaSeleccionada?.numeroSemana} fincaUuid={fincaUuid} usuarioUuid={usuarioUuid} />
        </div>
        <div className="col-12">
          <ProductividadSanidad vista="evaluaciones" anio={anio} hastaSemana={semanaSeleccionada?.numeroSemana} mes={esMes ? mes : undefined} fincaUuid={fincaUuid} usuarioUuid={usuarioUuid} />
        </div>
      </div>
    </div>
  );
}

function FilaEdad({ edad, onOpen }) {
  return (
    <tr
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className="bg-white"
      title="Ver evaluaciones"
      style={{ cursor: "pointer" }}
    >
      <td className="py-2 fw-semibold" style={{ color: "#0f172a" }}>
        {edad.edad}
      </td>
      <td className="py-2">
        {edad.semanaEmbolseCodigo && (
          <span className="d-inline-flex align-items-center gap-2 small text-secondary">
            <span
              className="d-inline-block rounded-circle"
              style={{ width: 10, height: 10, backgroundColor: COLORES_CINTA[edad.cintaEmbolse] || "#94a3b8" }}
              title={edad.cintaEmbolse}
            />
            {edad.semanaEmbolseCodigo}
          </span>
        )}
      </td>
      <td className="text-end py-2">
        <span className="d-inline-flex align-items-center gap-2 justify-content-end w-100">
          <span className="rounded-pill" style={{ height: 6, width: 64, background: "#e2e8f0", overflow: "hidden" }}>
            <span
              className="d-block rounded-pill"
              style={{
                height: "100%",
                width: `${Math.min(100, (edad.promedio / 12) * 100)}%`,
                background: "linear-gradient(90deg,#10b981,#059669)",
              }}
            />
          </span>
          <span className="fw-semibold">{edad.promedio}</span>
        </span>
      </td>
      <td className="text-end text-secondary py-2">
        <span
          className="badge rounded-pill"
          style={{ background: "#f1f5f9", color: "#475569", fontWeight: 500 }}
        >
          {edad.n}
        </span>
      </td>
      <td className="text-end text-secondary py-2">
        <span
          className="rounded-circle d-inline-flex align-items-center justify-content-center"
          style={{ width: 26, height: 26, background: "#059669", color: "#fff" }}
        >
          <FiChevronRight size={14} />
        </span>
      </td>
    </tr>
  );
}

function ModalEdad({ edad, onClose }) {
  return (
    <ModalShell title={`Evaluaciones — Edad ${edad.edad} semanas (${edad.n} conteos)`} onClose={onClose} size="lg">
      <div className="rounded-3 border overflow-hidden" style={{ borderColor: "#e2e8f0" }}>
        <table className="table table-sm table-hover mb-0 align-middle">
          <thead style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
            <tr>
              <th className="small fw-semibold text-secondary py-2">Lote</th>
              <th className="small fw-semibold text-secondary py-2">Finca</th>
              <th className="small fw-semibold text-secondary py-2">Fecha</th>
              <th className="small fw-semibold text-secondary text-end py-2">Hojas</th>
            </tr>
          </thead>
          <tbody>
            {(edad.evaluaciones ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-secondary py-3">
                  Sin detalle de evaluaciones en esta edad.
                </td>
              </tr>
            )}
            {(edad.evaluaciones ?? []).map((ev) => (
              <tr key={ev.uuid}>
                <td className="py-2">{ev.lote || "—"}</td>
                <td className="py-2">{ev.finca || "—"}</td>
                <td className="py-2">{ev.fecha}</td>
                <td className="text-end py-2 fw-semibold">{ev.hojas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModalShell>
  );
}

function FilaNivel({ fila, tipoNivel, tipos, emision, activa, onOpen, onToggleLote, onVerMapa }) {
  const nombre = fila.finca || fila.lote;
  const primero = (
    <td className="fw-semibold" style={{ color: "#0f172a" }}>
      {nombre}
      {emision?.ritmo != null && (
        <div className="fw-normal" style={{ fontSize: "0.72em", color: "#166534" }} title={`Emisión foliar: ${emision.plantas} planta(s), ${emision.tramos} tramo(s) en las últimas 4 semanas`}>
          Emisión {emision.ritmo.toFixed(2)} hojas/sem
        </div>
      )}
    </td>
  );
  // Con estaciones: lo pendiente se muestra en estaciones; si no, en evaluaciones.
  const pendiente = (t) => {
    // Vista mensual: % de cumplimiento del objetivo en el mes (rojo si es menor de 80 %).
    if (fila.pctMes) {
      const p = fila.pctMes[t];
      return p == null ? null : { texto: `${p.toLocaleString("es-CO")} %`, title: "Cumplimiento del objetivo en las semanas del mes", ok: p >= 80 };
    }
    if (fila.est?.estaciones) {
      const n = fila.est.pendientes?.[t];
      return n > 0 ? { texto: `−${n} est.`, title: `Faltan ${n} de ${fila.est.estaciones} estaciones por completar esta semana` } : null;
    }
    return fila.faltan?.[t] > 0 ? { texto: `−${fila.faltan[t]}`, title: `Faltan ${fila.faltan[t]} para cumplir el objetivo de la semana` } : null;
  };
  const columnas = tipos.map((t) => (
    <td key={t} className="text-center text-nowrap px-1" style={{ color: "#334155", lineHeight: 1.15 }}>
      {fila.pctMes ? (
        // Vista mensual: en lugar del número de evaluaciones, el % de cumplimiento del mes.
        pendiente(t) ? (
          <span className={`${pendiente(t).ok ? "text-success" : "text-danger"} fw-semibold`} title={`${pendiente(t).title} · ${fila.tipos?.[t] ?? 0} evaluaciones`}>
            {pendiente(t).texto}
          </span>
        ) : (
          <span className="text-secondary" title={`Sin objetivo · ${fila.tipos?.[t] ?? 0} evaluaciones`}>·</span>
        )
      ) : (
        fila.tipos?.[t] ?? <span className="text-secondary">·</span>
      )}
      {/* Lo pendiente va debajo del valor para que la columna sea angosta. */}
      {!fila.pctMes && pendiente(t) && (
        <div className={`${pendiente(t).ok ? "text-success" : "text-danger"} fw-semibold`} style={{ fontSize: "0.68em" }} title={pendiente(t).title}>
          {pendiente(t).texto}
        </div>
      )}
    </td>
  ));
  const total = (
    <td className="text-center">
      <span
        className="badge rounded-pill fw-semibold"
        style={{ background: activa ? "#16a34a" : "#f1f5f9", color: activa ? "#fff" : "#334155" }}
      >
        {fila.total}
      </span>
    </td>
  );
  if (tipoNivel === "lote") {
    return (
      <tr
        role="button"
        tabIndex={0}
        onClick={onToggleLote}
        onKeyDown={(e) => e.key === "Enter" && onToggleLote()}
        className={activa ? "table-success" : "bg-white"}
        title={activa ? "Quitar filtro de lote" : "Filtrar por este lote"}
        style={{ cursor: "pointer" }}
      >
        {primero}
        {columnas}
        {total}
        <td className="text-end">
          <span
            className="rounded-circle d-inline-flex align-items-center justify-content-center"
            style={{
              width: 26,
              height: 26,
              background: activa ? "#16a34a" : "#f1f5f9",
              color: activa ? "#fff" : "#64748b",
            }}
          >
            {activa ? <FiCheck size={14} /> : <FiChevronRight size={15} />}
          </span>
        </td>
      </tr>
    );
  }
  return (
    <tr
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className="bg-white"
      title="Filtrar por esta finca"
      style={{ cursor: "pointer" }}
    >
      <td className="fw-semibold text-nowrap ps-2" style={{ color: fila.sinEvaluaciones ? "#94a3b8" : "#0f172a" }}>
        <FiPackage size={13} className={`me-2 ${fila.sinEvaluaciones ? "text-secondary" : "text-success"}`} style={{ marginTop: -2 }} />
        {nombre}
        {fila.est?.estaciones ? (
          <span
            className="badge rounded-pill fw-normal ms-1 me-1"
            style={{ background: "#eef2ff", color: "#4338ca", fontSize: "0.65rem" }}
            title="Estaciones de evaluación (1 por cada 50 ha de fumigación)"
          >
            {fila.est.estaciones} est.
          </span>
        ) : null}
        {fila.sinEvaluaciones && (
          <span className="badge rounded-pill fw-normal" style={{ background: "#fef3c7", color: "#b45309", fontSize: "0.65rem" }}>
            Sin evaluaciones
          </span>
        )}
      </td>
      {columnas}
      {total}
      <td className="text-end">
        <div className="d-inline-flex align-items-center gap-1">
          <button
            type="button"
            className="btn btn-sm rounded-circle d-inline-flex align-items-center justify-content-center p-0 border-0"
            style={{ width: 22, height: 22, background: "#eff6ff", color: "#1d4ed8" }}
            title="Ver ubicación de las evaluaciones en el mapa"
            onClick={(e) => {
              e.stopPropagation();
              onVerMapa();
            }}
          >
            <FiMapPin size={13} />
          </button>
          <span
            className="rounded-circle d-inline-flex align-items-center justify-content-center"
            style={{ width: 22, height: 22, background: "#f1f5f9", color: "#64748b" }}
          >
            <FiChevronRight size={13} />
          </span>
        </div>
      </td>
    </tr>
  );
}

// Evaluaciones que entran en el cálculo de la emisión foliar: cada fila compara dos evaluaciones seguidas de una planta.
function ModalEmisionFoliar({ emision, onClose }) {
  const filas = emision.detalle || [];
  const fecha = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
  return (
    <ModalShell title="Emisión foliar · evaluaciones del cálculo" onClose={onClose} width="64rem">
      <div className="small text-secondary mb-2">
        Del {fecha(emision.desde)} al {fecha(emision.hasta)} · {emision.plantas} planta(s) · {emision.tramos} tramo(s) · ritmo{" "}
        <strong className="text-dark">{emision.ritmo != null ? emision.ritmo.toFixed(2) : "—"} hojas/sem</strong> (suma de hojas nuevas ÷ suma de semanas).
        {emision.descartados ? ` ${emision.descartados} tramo(s) no cuentan (en gris).` : ""}
      </div>
      <div className="table-responsive" style={{ maxHeight: "65vh" }}>
        <table className="table table-sm table-hover align-middle small mb-0">
          <thead className="table-light" style={{ position: "sticky", top: 0 }}>
            <tr>
              <th>Finca</th>
              <th>Lote</th>
              <th>Planta</th>
              <th>Evaluación anterior</th>
              <th>Evaluación</th>
              <th className="text-end">Hojas nuevas</th>
              <th className="text-end">Semanas</th>
              <th className="text-end">Hojas/sem</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i} className={f.descartado ? "text-secondary" : ""} title={f.descartado || undefined} style={f.descartado ? { opacity: 0.6 } : undefined}>
                <td>{f.finca}</td>
                <td>{f.lote}</td>
                <td className="text-nowrap">{f.planta}</td>
                <td className="text-nowrap">
                  {f.semanaAnterior} · {f.hojasAnterior} hojas
                </td>
                <td className="text-nowrap">
                  {f.semana} · {f.hojas} hojas
                </td>
                <td className="text-end">{f.hojasNuevas}</td>
                <td className="text-end">{f.semanas}</td>
                <td className="text-end fw-semibold">{f.descartado ? <span className="fw-normal">No cuenta</span> : f.ritmo.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ModalShell>
  );
}
