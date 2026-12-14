"use client";

// Página de reporte genérica para una sola métrica anual del dashboard
// (Cajas Producidas / Ratio / Aprovechamiento) — mismo endpoint y forma de
// datos que ya usa el Dashboard (`/dashboard/resumen`), pero como página
// dedicada dentro de Reportes con su propio filtro de finca/año, en vez de
// mezclada con el resto de tarjetas del Inicio.
//
// Cada "canasta" (ver SelectorCanastas) es un grupo de fincas/grupos que se
// suman entre sí — una canasta sola es la selección de siempre (agregada);
// 2+ canastas comparan sus agregados entre sí, cada una como su propia
// línea, multiplicado además por cada año marcado.
//
// Dos modos:
// - Selección simple (1 sola canasta Y 0 o 1 año, el caso normal): una
//   sola línea, con ranking de fincas y variación semanal (igual que antes).
// - Comparación (2+ canastas y/o 2+ años marcados): una línea por cada
//   combinación canasta × año — se pierden el ranking y la variación
//   semanal (no tienen un único punto de referencia con qué armarse), a
//   cambio de superponer las series elegidas en el mismo gráfico.
import { useEffect, useMemo, useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { FiTrendingUp, FiTrendingDown, FiDownload } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import ReportesTabs from "@/components/ReportesTabs";
import SelectorCanastas from "@/components/reportes/SelectorCanastas";
import { ejeAjustado } from "@/lib/dominioY";
import CollapsibleCard from "@/components/reportes/CollapsibleCard";
import SortableTh, { ordenarFilas } from "@/components/reportes/SortableTh";
import RangoSemanasSlider, { filtrarSemanas, recortarUltimasSemanas } from "@/components/reportes/RangoSemanasSlider";
import SemanaAutocomplete from "@/components/SemanaAutocomplete";
import useLeyendaSolo from "@/lib/useLeyendaSolo";

const SERIE_COLORS = ["#16a34a", "#2563eb", "#d97706", "#dc2626", "#7c3aed", "#0891b2", "#be185d", "#65a30d"];

function ChartTooltip({ active, payload, label, decimal, semanaCodigoPorNumero }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white border rounded-3 shadow-sm p-2 small">
      <div className="fw-semibold mb-1">{semanaCodigoPorNumero?.get(label) || `Semana ${label}`}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="d-flex align-items-center gap-2">
          <span style={{ color: entry.color }}>●</span>
          <span>{entry.name}:</span>
          <span className="fw-bold">
            {entry.value == null ? "—" : decimal ? entry.value : Number(entry.value).toLocaleString("es")}
          </span>
        </div>
      ))}
    </div>
  );
}

function VariacionBadge({ pct }) {
  if (pct === null || pct === undefined) return <span className="text-secondary">—</span>;
  const positiva = pct > 0;
  const neutra = pct === 0;
  const color = neutra ? "#64748b" : positiva ? "#16a34a" : "#dc2626";
  return (
    <span className="d-inline-flex align-items-center gap-1 fw-semibold" style={{ color }}>
      {!neutra && (positiva ? <FiTrendingUp size={13} /> : <FiTrendingDown size={13} />)}
      {positiva ? "+" : ""}
      {pct}%
    </span>
  );
}

export default function MetricaAnualChart({
  permCode,
  icon: Icon,
  titulo: tituloProp,
  subtitulo: subtituloProp,
  arrayField: arrayFieldProp,
  metricKey: metricKeyProp,
  color: colorProp,
  decimal: decimalProp = false,
  prefix: prefixProp,
  // Opcional: varias métricas en la misma página (se elige con botones arriba, sin perder los filtros). Cada una:
  // { id, label, titulo, subtitulo, arrayField, metricKey, color, decimal, prefix }. Todas salen de la misma consulta.
  metricas,
  yDomain,
  yUnit,
  referenceLineAt,
  rankingArrayField,
  tablaHectareas = false,
  // Muestra un check "Con fincas externas": al quitarlo se ocultan las líneas, el dato anual y las filas de las externas.
  checkExternas = false,
  // Columnas de cajas por semestre en el ranking (1.º = semanas 1–26, 2.º = 27 en adelante).
  rankingSemestres = false,
  rankingMetricKey,
  rankingUnit,
  rankingMostrarParticipacion = false,
  // Columna extra «por hectárea del año» (ej. cajasPorHaAnio): total del año ÷ promedio de hectáreas en producción.
  rankingPorHectareaKey = null,
  rankingSemanalKey,
  // Opcional: check «Ver también … por hectárea» que agrega debajo un segundo gráfico (como en Gráfico de embolses).
  // { etiqueta, arrayField, metricKey }
  graficoPorHa = null,
}) {
  const [verPorHa, setVerPorHa] = useState(false);
  const ley = useLeyendaSolo();
  // Rango visible del eje X (barra inferior de la gráfica): null = todo el año.
  // Con el año completo se mantienen los ticks fijos 1, 10, 20...; al acotar el
  // rango, el eje se adapta solo.
  const [rangoSemanas, setRangoSemanas] = useState(null);
  // Últimas semanas con registros del año en curso que se dejan fuera de la gráfica.
  const [excluirUltimas, setExcluirUltimas] = useState("");
  const nExcluir = parseInt(excluirUltimas, 10) || 0;
  const [metricaId, setMetricaId] = useState(metricas?.[0]?.id ?? null);
  const metricaSel = metricas?.find((m) => m.id === metricaId) ?? metricas?.[0] ?? null;
  const titulo = metricaSel?.titulo ?? tituloProp;
  const subtitulo = metricaSel?.subtitulo ?? subtituloProp;
  const arrayField = metricaSel?.arrayField ?? arrayFieldProp;
  const metricKey = metricaSel?.metricKey ?? metricKeyProp;
  const color = metricaSel?.color ?? colorProp;
  const decimal = metricaSel?.decimal ?? decimalProp;
  const prefix = metricaSel?.prefix ?? prefixProp;
  const ejeSemanas = rangoSemanas ? { interval: "preserveStartEnd" } : { domain: [1, 53], ticks: [1, 10, 20, 30, 40, 50] };
  const [fincas, setFincas] = useState([]);
  const [canastas, setCanastas] = useState([{ id: "c0", nombre: "", objetivos: [], anios: [] }]);
  const [semanas, setSemanas] = useState([]);
  const [semanaUuid, setSemanaUuid] = useState("");
  const [data, setData] = useState(null); // modo simple
  const [seriesData, setSeriesData] = useState(null); // modo comparación
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const anioActual = new Date().getFullYear();
  const anioOpciones = [];
  for (let i = anioActual - 5; i <= anioActual; i++) anioOpciones.push(i);

  useEffect(() => {
    apiFetch("/fincas?limit=100")
      .then((res) => setFincas(res.items))
      .catch((err) => setError(err.message));
    (async () => {
      try {
        let page = 1;
        let todas = [];
        while (true) {
          const res = await apiFetch(`/semanas?limit=100&page=${page}`);
          todas = todas.concat(res.items || []);
          if (page >= (res.meta?.totalPages || 1)) break;
          page += 1;
        }
        setSemanas(todas);
      } catch {
        // no bloquea el resto de la pantalla
      }
    })();
  }, []);

  // Cada canasta se agrega internamente (unión de fincaIds de todo lo que
  // tenga adentro) y se convierte en un solo "objetivo" — igual que ya hacía
  // un Grupo de Finca (varias fincas bajo un solo id de serie), solo que
  // armado al vuelo con lo que el usuario haya puesto en esa canasta. El
  // año (o años) ahora vive DENTRO de cada canasta, no en un selector
  // global — así se puede comparar "Zona Norte 2024" contra "Zona Norte
  // 2026" sin que la otra canasta herede años que no le tocan.
  const objetivosEfectivos = useMemo(() => {
    return canastas.map((c, i) => {
      const fincaIds = [...new Set(c.objetivos.flatMap((o) => o.fincaIds || []))];
      const nombreAuto =
        c.objetivos.length === 0
          ? "Todas las fincas"
          : c.objetivos.length === 1
            ? c.objetivos[0].nombre
            : c.objetivos.length <= 3
              ? c.objetivos.map((o) => o.nombre).join(" + ")
              : `${c.objetivos.length} seleccionados`;
      return {
        tipo: "canasta",
        uuid: c.id,
        nombre: c.nombre?.trim() || (canastas.length > 1 ? `Selección ${i + 1}` : nombreAuto),
        fincaIds,
        anios: c.anios.length > 0 ? c.anios : [anioActual],
      };
    });
  }, [canastas, anioActual]);

  // Serie efectiva: cada combinación canasta × su(s) propio(s) año(s).
  // Sin nada marcado, es una sola serie ("todas las fincas", año actual) —
  // el comportamiento de siempre.
  const seriesList = useMemo(() => {
    const aniosDistintos = new Set(objetivosEfectivos.flatMap((o) => o.anios));
    const out = [];
    for (const obj of objetivosEfectivos) {
      for (const anio of obj.anios) {
        out.push({
          key: `${obj.tipo}-${obj.uuid}-${anio}`,
          obj,
          anio,
          label: aniosDistintos.size > 1 || objetivosEfectivos.length > 1
            ? `${obj.nombre}${aniosDistintos.size > 1 ? ` ${anio}` : ""}`
            : obj.nombre,
        });
      }
    }
    return out;
  }, [objetivosEfectivos]);

  const modoComparacion = seriesList.length > 1;

  // En las páginas con varias métricas la semana elegida se resalta con una línea vertical (no hay ranking que variar).
  // Con ranking visible la semana sirve para la variación del ranking (como en las páginas de una sola métrica).
  const conRanking = !!rankingArrayField && !metricaSel?.ocultarRanking;
  const semanaResaltada = metricas && !conRanking ? semanas.find((x) => x.uuid === semanaUuid) : null;
  const marcaSemana =
    semanaResaltada && seriesList.some((x) => x.anio === semanaResaltada.anio) ? (
      <ReferenceLine x={semanaResaltada.numeroSemana} stroke="#64748b" strokeDasharray="4 3" label={{ value: semanaResaltada.codigo, position: "top", fontSize: 10, fill: "#64748b" }} />
    ) : null;

  useEffect(() => {
    setLoading(true);
    setError("");

    if (!modoComparacion) {
      const serie = seriesList[0];
      const params = new URLSearchParams();
      if (serie.obj.fincaIds?.length > 0) params.set("fincas", serie.obj.fincaIds.join(","));
      params.set("anio", String(serie.anio));
      if (semanaUuid) params.set("semanaUuid", semanaUuid);
      apiFetch(`/dashboard/resumen?${params.toString()}`)
        .then((res) => {
          setData(res);
          setSeriesData(null);
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
      return;
    }

    Promise.all(
      seriesList.map((serie) => {
        const params = new URLSearchParams();
        if (serie.obj.fincaIds?.length > 0) params.set("fincas", serie.obj.fincaIds.join(","));
        params.set("anio", String(serie.anio));
        return apiFetch(`/dashboard/resumen?${params.toString()}`).then((res) => ({ serie, res }));
      }),
    )
      .then((resultados) => {
        setSeriesData(resultados);
        setData(null);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [seriesList, semanaUuid, modoComparacion]);

  // --- Modo simple: igual que antes ---
  const puntosBase = useMemo(() => data?.[arrayField] || [], [data, arrayField]);
  const puntos = useMemo(
    () => (seriesList[0]?.anio === anioActual ? recortarUltimasSemanas(puntosBase, nExcluir, (p) => p[metricKey]) : puntosBase),
    [puntosBase, seriesList, anioActual, nExcluir, metricKey],
  );
  // Promedio de las semanas que muestra el gráfico (rango del deslizador), para las métricas con `mostrarPromedio`.
  const promedioVisible = useMemo(() => {
    if (!metricaSel?.mostrarPromedio) return null;
    const vals = filtrarSemanas(puntos, rangoSemanas).map((p) => p[metricKey]).filter((v) => v != null && !Number.isNaN(Number(v)));
    return vals.length ? vals.reduce((a, v) => a + Number(v), 0) / vals.length : null;
  }, [metricaSel, puntos, rangoSemanas, metricKey]);
  const hayDatosSimple = useMemo(() => puntos.some((p) => p[metricKey] !== null && p[metricKey] !== undefined), [puntos, metricKey]);

  const [conExternas, setConExternas] = useState(true);
  const verExternas = !checkExternas || conExternas;
  const rankingSinOrdenar = useMemo(() => {
    const filas = data?.[rankingArrayField] || [];
    return filas.filter((f) => f[rankingMetricKey] !== null && f[rankingMetricKey] !== undefined && (verExternas || !f.externa));
  }, [data, rankingArrayField, rankingMetricKey, verExternas]);

  const totalRanking = useMemo(
    () => (rankingMostrarParticipacion ? rankingSinOrdenar.reduce((acc, f) => acc + (f[rankingMetricKey] || 0), 0) : 0),
    [rankingSinOrdenar, rankingMetricKey, rankingMostrarParticipacion],
  );

  const variacionSemanalPorFinca = useMemo(() => {
    const map = new Map();
    for (const f of data?.rankingSemanal?.fincas || []) map.set(f.fincaId, f[rankingSemanalKey]);
    return map;
  }, [data, rankingSemanalKey]);

  // Fila de totales del ranking (métricas que se suman, p. ej. cajas): total, por hectárea global y semanas.
  // Por ha global = total ÷ suma de las hectáreas promedio de cada finca (cada una sale de su total ÷ su valor por ha).
  const totalesRanking = useMemo(() => {
    // Ratio: no se suma; el global es total de cajas ÷ total de racimos cortados (cortados de cada finca = cajas ÷ ratio).
    if (rankingMetricKey === "ratio" && rankingSinOrdenar.length) {
      let cajas = 0;
      let cortados = 0;
      for (const f of rankingSinOrdenar) {
        const c = f.cajasRatio ?? f.cajas; // cajas de las semanas con racimos cortados (base del ratio)
        if (f.ratio > 0 && c > 0) {
          cajas += c;
          cortados += c / f.ratio;
        }
      }
      return { soloGlobal: true, total: cortados > 0 ? Math.round((cajas / cortados) * 100) / 100 : null };
    }
    // Aprovechamiento: global = Σ racimos aprovechados ÷ Σ embolsados de las fincas (no el promedio de porcentajes).
    if (rankingMetricKey === "aprovechamiento" && rankingSinOrdenar.length && rankingSinOrdenar.some((f) => f.embolsados != null)) {
      let emb = 0;
      let sal = 0;
      for (const f of rankingSinOrdenar) {
        emb += Number(f.embolsados) || 0;
        sal += Number(f.salidas) || 0;
      }
      return { soloGlobal: true, total: emb > 0 ? Math.round((sal / emb) * 10000) / 100 : null };
    }
    if (!rankingMostrarParticipacion || !rankingSinOrdenar.length) return null;
    let num = 0;
    let ha = 0;
    for (const f of rankingSinOrdenar) {
      const ph = rankingPorHectareaKey ? Number(f[rankingPorHectareaKey]) : 0;
      if (ph > 0 && f[rankingMetricKey] > 0) {
        num += f[rankingMetricKey];
        ha += f[rankingMetricKey] / ph;
      }
    }
    let actual = null;
    let anterior = null;
    for (const f of rankingSinOrdenar) {
      const m = variacionSemanalPorFinca.get(f.fincaId);
      if (m?.actual != null) actual = (actual || 0) + Number(m.actual);
      if (m?.anterior != null) anterior = (anterior || 0) + Number(m.anterior);
    }
    // Por ha global = total del año ÷ hectáreas del año (promedio semanal de hectáreas en producción, el mismo "Promedio" del
    // reporte de Hectáreas). Si no viene esa serie, se usa la suma de las hectáreas de cada finca.
    const haSemanas = (data?.hectareasAnual || []).map((x) => x.hectareas).filter((v) => v != null && v > 0);
    const haAnio = haSemanas.length ? haSemanas.reduce((t, v) => t + Number(v), 0) / haSemanas.length : ha;
    return {
      total: totalRanking,
      // Solo fincas propias (las externas no tienen área): cajas propias de la tabla ÷ promedio de hectáreas del año. Da lo
      // mismo con o sin el check de externas.
      porHa: !rankingPorHectareaKey
        ? null
        : haAnio > 0
            ? rankingSinOrdenar.filter((f) => !f.externa).reduce((t, f) => t + (f[rankingMetricKey] || 0), 0) / haAnio
            : null,
      actual,
      anterior,
      variacionPct: actual != null && anterior ? Math.round(((actual - anterior) / anterior) * 10000) / 100 : null,
    };
  }, [rankingMostrarParticipacion, rankingSinOrdenar, rankingPorHectareaKey, rankingMetricKey, variacionSemanalPorFinca, totalRanking, data]);

  const [sortRanking, setSortRanking] = useState({ field: "metrica", dir: "desc" });
  // Líneas extra de externas (key con "Externas"/"Total") se ocultan sin el check.
  const filtrarExtra = (lista) => (verExternas ? lista : lista.filter((l) => !/externas|total/i.test(l.key)));
  function handleSortRanking(field) {
    setSortRanking((prev) => (prev.field === field ? { field, dir: prev.dir === "asc" ? "desc" : "asc" } : { field, dir: "desc" }));
  }

  const ranking = useMemo(() => {
    const accesores = {
      nombre: (f) => f.nombre,
      metrica: (f) => f[rankingMetricKey],
      participacion: (f) => (totalRanking > 0 ? f[rankingMetricKey] / totalRanking : null),
      porHectarea: (f) => (rankingPorHectareaKey ? f[rankingPorHectareaKey] ?? null : null),
      semestre1: (f) => f.cajasSemestre1 ?? null,
      semestre2: (f) => f.cajasSemestre2 ?? null,
      actual: (f) => variacionSemanalPorFinca.get(f.fincaId)?.actual ?? null,
      anterior: (f) => variacionSemanalPorFinca.get(f.fincaId)?.anterior ?? null,
      variacion: (f) => variacionSemanalPorFinca.get(f.fincaId)?.variacionPct ?? null,
    };
    const getValue = accesores[sortRanking.field] || accesores.metrica;
    return ordenarFilas(rankingSinOrdenar, sortRanking, getValue);
  }, [rankingSinOrdenar, sortRanking, totalRanking, variacionSemanalPorFinca, rankingMetricKey, rankingPorHectareaKey]);

  // --- Modo comparación: mezcla las series por numeroSemana ---
  const { chartDataComparacion, semanaCodigoPorNumero } = useMemo(() => {
    if (!seriesData) return { chartDataComparacion: [], semanaCodigoPorNumero: new Map() };
    const porSemana = new Map();
    const codigos = new Map();
    for (const { serie, res } of seriesData) {
      const puntosSerie = res[arrayField] || [];
      for (const p of serie.anio === anioActual ? recortarUltimasSemanas(puntosSerie, nExcluir, (q) => q[metricKey]) : puntosSerie) {
        if (!porSemana.has(p.numeroSemana)) porSemana.set(p.numeroSemana, { numeroSemana: p.numeroSemana });
        porSemana.get(p.numeroSemana)[serie.key] = p[metricKey];
        if (!codigos.has(p.numeroSemana)) codigos.set(p.numeroSemana, p.semanaCodigo);
      }
    }
    return {
      chartDataComparacion: [...porSemana.values()].sort((a, b) => a.numeroSemana - b.numeroSemana),
      semanaCodigoPorNumero: codigos,
    };
  }, [seriesData, arrayField, metricKey, anioActual, nExcluir]);

  // Segundo gráfico «por hectárea»: una línea por serie (año / selección), mismas semanas visibles.
  const porHaData = useMemo(() => {
    if (!graficoPorHa || !verPorHa) return [];
    const fuentes = seriesData ? seriesData : data ? [{ serie: seriesList[0], res: data }] : [];
    const porSemana = new Map();
    for (const { serie, res } of fuentes) {
      if (!serie) continue;
      for (const p of res[graficoPorHa.arrayField] || []) {
        if (!porSemana.has(p.numeroSemana)) porSemana.set(p.numeroSemana, { numeroSemana: p.numeroSemana, semanaCodigo: p.semanaCodigo });
        porSemana.get(p.numeroSemana)[serie.key] = p[graficoPorHa.metricKey];
      }
    }
    return [...porSemana.values()].sort((a, b) => a.numeroSemana - b.numeroSemana);
  }, [graficoPorHa, verPorHa, seriesData, data, seriesList]);

  // Excel con lo que muestra el gráfico: mismas semanas (rango del deslizador y semanas excluidas) y mismas series. Con una sola serie
  // agrega cajas y racimos cuando el punto los trae (Ratio), para poder rehacer el cálculo.
  async function exportarExcel() {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(titulo.slice(0, 30), { views: [{ state: "frozen", ySplit: 1 }] });
    let cabecera;
    let filas;
    if (modoComparacion) {
      const datos = filtrarSemanas(chartDataComparacion, rangoSemanas);
      cabecera = ["Semana", ...seriesList.map((x) => x.label)];
      filas = datos.map((f) => [f.numeroSemana, ...seriesList.map((x) => (f[x.key] ?? null))]);
    } else {
      const datos = filtrarSemanas(puntos, rangoSemanas);
      const extras = [
        ...filtrarExtra(metricaSel?.lineasExtra || []).map((l) => [l.key, l.name]),
        ["cajas", "Cajas"],
        ["racimosCortados", "Racimos cosechados"],
      ].filter(([k], i, arr) => k !== metricKey && arr.findIndex(([x]) => x === k) === i && datos.some((p) => p[k] != null));
      cabecera = ["Semana", "Código", `${prefix || titulo}${seriesList[0] ? ` — ${seriesList[0].label} ${seriesList[0].anio}` : ""}`, ...extras.map(([, l]) => l)];
      filas = datos.map((p) => [p.numeroSemana, p.semanaCodigo || "", p[metricKey] ?? null, ...extras.map(([k]) => p[k] ?? null)]);
    }
    ws.addRow(cabecera);
    filas.forEach((f) => ws.addRow(f));
    ws.getRow(1).eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF14532D" } };
      c.alignment = { horizontal: "center", wrapText: true };
    });
    ws.columns.forEach((col, i) => {
      col.width = i === 0 ? 10 : 18;
      if (i >= (modoComparacion ? 1 : 2)) col.numFmt = decimal ? "0.000" : "#,##0";
    });
    const buffer = await wb.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${titulo.toLowerCase().replace(/\s+/g, "-")}-${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Solo Aprovechamiento ajusta el eje Y del punto más bajo al más alto de lo
  // visible (con marcas parejas); el resto (Cajas, Ratio) conserva su eje.
  const ajustarEje = arrayField === "aprovechamientoAnual" || !!metricaSel?.ajustarEje;
  // Líneas adicionales de la métrica (ej. cajas de fincas externas y total), en el mismo gráfico. Las de `ejeDerecho` van en
  // un eje propio a la derecha (valores mucho más chicos que la métrica, que si no aplastarían la escala).
  const lineasExtra = filtrarExtra(metricaSel?.lineasExtra || []);
  // `soloTooltip`: no se dibuja ni ajusta el eje; solo aparece su valor al pasar el mouse.
  const lineasIzq = lineasExtra.filter((l) => !l.ejeDerecho && !l.soloTooltip);
  const lineasDer = lineasExtra.filter((l) => l.ejeDerecho);
  const ejeSimple = ajustarEje
    ? ejeAjustado(filtrarSemanas(puntos, rangoSemanas).flatMap((p) => [p[metricKey], ...lineasIzq.map((l) => p[l.key])]))
    : null;
  const ejeDer = lineasDer.length ? ejeAjustado(filtrarSemanas(puntos, rangoSemanas).flatMap((p) => lineasDer.map((l) => p[l.key]))) : null;
  const ejeComparacion = ajustarEje
    ? ejeAjustado(filtrarSemanas(chartDataComparacion, rangoSemanas).flatMap((f) => seriesList.map((s) => f[s.key])))
    : null;
  const hayDatosComparacion = chartDataComparacion.some((fila) => seriesList.some((s) => fila[s.key] != null));

  return (
    <RequirePermission code={permCode}>
      <div className="px-2 px-md-3 py-2">
        <ReportesTabs />
        <div className="mb-3">
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <Icon /> {titulo}
          </h1>
          <p className="text-secondary mb-0">{subtitulo}</p>
        </div>

        {metricas && metricas.length > 1 && (
          <ul className="nav nav-pills gap-1 mb-3">
            {metricas.map((m) => (
              <li key={m.id} className="nav-item">
                <button type="button" className={`nav-link btn-sm py-1 px-3 ${metricaSel?.id === m.id ? "active" : ""}`} onClick={() => setMetricaId(m.id)}>
                  {m.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mb-4 d-flex flex-wrap align-items-end gap-2">
          <SelectorCanastas fincas={fincas} anioOpciones={anioOpciones} canastas={canastas} onChange={setCanastas} />
          {!modoComparacion && (
            <div>
              <label className="form-label small fw-medium mb-1">{metricas && !conRanking ? "Semana (resaltar)" : "Semana (para variación)"}</label>
              <SemanaAutocomplete
                semanas={semanas}
                value={semanaUuid}
                onChange={setSemanaUuid}
                placeholder="Más reciente"
                width="9rem"
                limit={50}
              />
            </div>
          )}
          {checkExternas && !modoComparacion && (
            <div className="form-check mb-2 ms-2">
              <input type="checkbox" className="form-check-input" id="chkConExternas" checked={conExternas} onChange={(e) => setConExternas(e.target.checked)} />
              <label className="form-check-label small" htmlFor="chkConExternas">
                Con fincas externas
              </label>
            </div>
          )}
          {graficoPorHa && (
            <div className="form-check mb-2 ms-2">
              <input type="checkbox" className="form-check-input" id="ver-por-ha" checked={verPorHa} onChange={(e) => setVerPorHa(e.target.checked)} />
              <label className="form-check-label small" htmlFor="ver-por-ha">
                Ver también {graficoPorHa.etiqueta.toLowerCase()} por hectárea
              </label>
            </div>
          )}
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {modoComparacion && (
          <p className="text-secondary small mb-2">
            Comparando {seriesList.length} series — el ranking y la variación semanal solo se muestran con una sola
            selección.
          </p>
        )}

        <CollapsibleCard
          titulo={titulo}
          subtitulo={modoComparacion ? "Comparación entre selecciones" : undefined}
          expandible
          acciones={
            (modoComparacion ? hayDatosComparacion : hayDatosSimple) ? (
              <span className="d-flex align-items-center gap-3">
                {!modoComparacion && promedioVisible != null && (
                  <span className="small text-secondary text-nowrap" title="Promedio de las semanas que muestra el gráfico">
                    Promedio: <strong className="text-dark">{promedioVisible.toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                    {metricaSel?.unidadPromedio ? ` ${metricaSel.unidadPromedio}` : ""}
                  </span>
                )}
                {verExternas && !modoComparacion && metricaSel?.promedioExtra && data?.[metricaSel.promedioExtra.campo] != null && (
                  <span className="small text-secondary text-nowrap" title="Total de cajas de las externas en el año ÷ cajas por hectárea global de las fincas propias">
                    {metricaSel.promedioExtra.etiqueta}:{" "}
                    <strong style={{ color: "#ea580c" }}>
                      {Number(data[metricaSel.promedioExtra.campo]).toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                    {metricaSel?.unidadPromedio ? ` ${metricaSel.unidadPromedio}` : ""}
                  </span>
                )}
                <button type="button" className="btn btn-sm btn-link p-0 text-success d-flex" onClick={exportarExcel} title="Descargar en Excel lo que muestra el gráfico" aria-label="Descargar Excel">
                  <FiDownload />
                </button>
              </span>
            ) : null
          }
        >
        <div className="grafico-alto" style={{ height: modoComparacion ? "460px" : "420px" }}>
          {loading && !data && !seriesData && <p className="text-secondary text-center py-5">Cargando...</p>}

          {!modoComparacion && !loading && !hayDatosSimple && (
            <p className="text-secondary text-center py-5">
              No hay datos de {titulo.toLowerCase()} para el año {seriesList[0]?.anio}.
            </p>
          )}
          {!modoComparacion && hayDatosSimple && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filtrarSemanas(puntos, rangoSemanas)} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="numeroSemana" tick={{ fontSize: 11 }} {...ejeSemanas} />
                <YAxis tick={{ fontSize: 11 }} width={45} domain={ejeSimple ? ejeSimple.domain : yDomain || ["auto", "auto"]} ticks={ejeSimple?.ticks} unit={yUnit || ""} />
                {/* Eje oculto para las líneas que solo van en el tooltip: así no estiran la escala del eje principal. */}
                {lineasExtra.some((l) => l.soloTooltip) && <YAxis yAxisId="tt" hide />}
                {ejeDer && (
                  <YAxis yAxisId="der" orientation="right" width={45} tick={{ fontSize: 11, fill: lineasDer[0].color }} axisLine={{ stroke: lineasDer[0].color }} domain={ejeDer.domain} ticks={ejeDer.ticks} />
                )}
                <Tooltip
                  content={
                    <ChartTooltip
                      decimal={decimal}
                      semanaCodigoPorNumero={new Map(puntos.map((p) => [p.numeroSemana, p.semanaCodigo]))}
                    />
                  }
                />
                {referenceLineAt != null && <ReferenceLine y={referenceLineAt} stroke="#b45309" strokeDasharray="3 3" />}
                {marcaSemana}
                {lineasExtra.length > 0 && <Legend wrapperStyle={{ fontSize: "0.75rem" }} />}
                {lineasExtra.map((l) => (
                  <Line
                    key={l.key}
                    yAxisId={l.soloTooltip ? "tt" : l.ejeDerecho ? "der" : 0}
                    {...(l.soloTooltip ? { legendType: "none", activeDot: false } : {})}
                    type="monotone"
                    dataKey={l.key}
                    name={l.name}
                    stroke={l.soloTooltip ? "transparent" : l.color}
                    strokeWidth={2}
                    strokeDasharray={l.dash ? "5 4" : undefined}
                    dot={(p) => (!l.soloTooltip && p.payload?.[l.key] != null ? <circle key={`${l.key}-${p.index}`} cx={p.cx} cy={p.cy} r={2.5} fill={l.color} /> : null)}
                    connectNulls={false}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey={metricKey}
                  name={metricaSel?.nombreLinea || prefix}
                  stroke={color}
                  strokeWidth={2}
                  dot={(p) =>
                    p.payload?.[metricKey] != null ? (
                      <circle cx={p.cx} cy={p.cy} r={3} fill={color} stroke="#374151" strokeWidth={1} />
                    ) : null
                  }
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}

          {modoComparacion && !loading && !hayDatosComparacion && (
            <p className="text-secondary text-center py-5">No hay datos para las series seleccionadas.</p>
          )}
          {modoComparacion && hayDatosComparacion && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={filtrarSemanas(chartDataComparacion, rangoSemanas)} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="numeroSemana" tick={{ fontSize: 11 }} {...ejeSemanas} />
                <YAxis tick={{ fontSize: 11 }} width={45} domain={ejeComparacion ? ejeComparacion.domain : yDomain || ["auto", "auto"]} ticks={ejeComparacion?.ticks} unit={yUnit || ""} />
                <Tooltip content={<ChartTooltip decimal={decimal} semanaCodigoPorNumero={semanaCodigoPorNumero} />} />
                <Legend onClick={(o, _i, e) => ley.click("g0", o, e)} wrapperStyle={{ fontSize: "0.75rem" }} />
                {referenceLineAt != null && <ReferenceLine y={referenceLineAt} stroke="#b45309" strokeDasharray="3 3" />}
                {marcaSemana}
                {seriesList.map((serie, i) => (
                  <Line hide={ley.oculta("g0", serie.key)}
                    key={serie.key}
                    type="monotone"
                    dataKey={serie.key}
                    name={serie.label}
                    stroke={SERIE_COLORS[i % SERIE_COLORS.length]}
                    strokeWidth={2}
                    dot={{ r: 2 }}
                    connectNulls={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
        {(modoComparacion ? hayDatosComparacion : hayDatosSimple) && (
          <RangoSemanasSlider value={rangoSemanas} onChange={setRangoSemanas} excluirUltimas={excluirUltimas} onExcluirChange={setExcluirUltimas} anioExcluir={anioActual} />
        )}
        </CollapsibleCard>

        {graficoPorHa && verPorHa && porHaData.length > 0 && (
          <CollapsibleCard titulo={`${graficoPorHa.etiqueta} por hectárea`} subtitulo="Por semana, con los mismos filtros (fincas propias)" expandible className="mt-3">
            <div style={{ height: 380 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={filtrarSemanas(porHaData, rangoSemanas)} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="numeroSemana" tick={{ fontSize: 11 }} {...ejeSemanas} />
                  <YAxis tick={{ fontSize: 11 }} width={50} domain={["auto", "auto"]} />
                  <Tooltip
                    formatter={(v, nombre) => [v == null ? "—" : `${Number(v).toLocaleString("es", { maximumFractionDigits: 2 })} / ha`, nombre]}
                    labelFormatter={(l) => `Semana ${l}`}
                  />
                  <Legend wrapperStyle={{ fontSize: "0.75rem" }} />
                  {seriesList.map((serie, i) => (
                    <Line
                      key={serie.key}
                      type="monotone"
                      dataKey={serie.key}
                      name={modoComparacion ? serie.label : `${graficoPorHa.etiqueta} / ha ${serie.anio}`}
                      stroke={modoComparacion ? SERIE_COLORS[i % SERIE_COLORS.length] : color}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CollapsibleCard>
        )}

        {!modoComparacion && conRanking && ranking.length > 0 && (
          <CollapsibleCard
            titulo={`Ranking de fincas — ${seriesList[0]?.anio}`}
            subtitulo={
              data.rankingSemanal
                ? `Variación: ${data.rankingSemanal.semana.codigo}${data.rankingSemanal.semanaAnterior ? ` vs. ${data.rankingSemanal.semanaAnterior.codigo}` : ""}`
                : undefined
            }
            className="mt-3"
          >
            <div className="table-responsive">
              <table className="table table-sm table-borderless mb-0" style={{ fontSize: "0.8125rem" }}>
                <thead>
                  <tr className="text-secondary" style={{ fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                    <th style={{ width: "3rem" }}>#</th>
                    <SortableTh label="Finca" field="nombre" sort={sortRanking} onSort={handleSortRanking} align="start" />
                    <SortableTh label={`${titulo} (${seriesList[0]?.anio})`} field="metrica" sort={sortRanking} onSort={handleSortRanking} />
                    {rankingMostrarParticipacion && <SortableTh label="Participación" field="participacion" sort={sortRanking} onSort={handleSortRanking} />}
                    {rankingSemestres && (
                      <>
                        <SortableTh label="1.er semestre" field="semestre1" sort={sortRanking} onSort={handleSortRanking} />
                        <SortableTh label="2.º semestre" field="semestre2" sort={sortRanking} onSort={handleSortRanking} />
                      </>
                    )}
                    {rankingPorHectareaKey && <SortableTh label={`${titulo} por ha (${seriesList[0]?.anio})`} field="porHectarea" sort={sortRanking} onSort={handleSortRanking} />}
                    {data.rankingSemanal && (
                      <>
                        <SortableTh label="Semana actual" field="actual" sort={sortRanking} onSort={handleSortRanking} />
                        <SortableTh label="Semana anterior" field="anterior" sort={sortRanking} onSort={handleSortRanking} />
                        <SortableTh label="Variación" field="variacion" sort={sortRanking} onSort={handleSortRanking} />
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((f, i) => {
                    const m = variacionSemanalPorFinca.get(f.fincaId);
                    return (
                      <tr key={f.fincaId} style={{ borderTop: "1px solid #e2e8f0" }}>
                        <td className="text-secondary fw-medium">{i + 1}</td>
                        <td>
                          <span className="fw-medium">{f.nombre}</span>
                          {f.externa && (
                            <span className="badge rounded-pill ms-2" style={{ background: "#ffedd5", color: "#c2410c", fontSize: "0.65rem" }} title="Finca externa: sin área registrada (no tiene cajas por hectárea)">
                              Externa
                            </span>
                          )}
                        </td>
                        <td className="text-end fw-bold" style={{ color }}>
                          {decimal ? f[rankingMetricKey] : f[rankingMetricKey].toLocaleString("es")}
                          {rankingUnit || ""}
                        </td>
                        {rankingMostrarParticipacion && (
                          <td className="text-end text-secondary">
                            {totalRanking > 0 ? `${((f[rankingMetricKey] / totalRanking) * 100).toFixed(1)}%` : "—"}
                          </td>
                        )}
                        {rankingSemestres && (
                          <>
                            <td className="text-end">{f.cajasSemestre1 == null ? "—" : Number(f.cajasSemestre1).toLocaleString("es")}</td>
                            <td className="text-end">{f.cajasSemestre2 == null ? "—" : Number(f.cajasSemestre2).toLocaleString("es")}</td>
                          </>
                        )}
                        {rankingPorHectareaKey && (
                          <td className="text-end fw-medium" title={f.externa ? "Estimado: las externas no tienen área registrada; se asume el rendimiento global de las fincas propias" : "Total del año ÷ promedio de hectáreas en producción"}>
                            {f.externa && totalesRanking?.porHa != null
                              ? <span className="fst-italic" style={{ color: "#c2410c" }}>≈ {Number(totalesRanking.porHa).toLocaleString("es-CO", { maximumFractionDigits: 0 })}</span>
                              : f[rankingPorHectareaKey] === null || f[rankingPorHectareaKey] === undefined
                              ? "—"
                              : Number(f[rankingPorHectareaKey]).toLocaleString("es-CO", { maximumFractionDigits: 0 })}
                          </td>
                        )}
                        {data.rankingSemanal && (
                          <>
                            <td className="text-end fw-medium">
                              {!m || m.actual === null || m.actual === undefined
                                ? "—"
                                : `${decimal ? m.actual : m.actual.toLocaleString("es")}${rankingUnit || ""}`}
                            </td>
                            <td className="text-end text-secondary">
                              {!m || m.anterior === null || m.anterior === undefined
                                ? "—"
                                : `${decimal ? m.anterior : m.anterior.toLocaleString("es")}${rankingUnit || ""}`}
                            </td>
                            <td className="text-end">
                              <VariacionBadge pct={m?.variacionPct} />
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                {totalesRanking?.soloGlobal && (
                  <tfoot>
                    <tr style={{ borderTop: "2px solid #166534", background: "#f1f5f2" }}>
                      <td />
                      <td className="fw-bold">Global</td>
                      <td className="text-end fw-bold" style={{ color }} title={rankingMetricKey === "ratio" ? "Total de cajas ÷ total de racimos cortados de las fincas" : "Total de racimos aprovechados ÷ total embolsado de las fincas"}>
                        {totalesRanking.total == null ? "—" : totalesRanking.total.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        {totalesRanking.total == null ? "" : rankingUnit || ""}
                      </td>
                      {data.rankingSemanal && <td colSpan={3} />}
                    </tr>
                  </tfoot>
                )}
                {totalesRanking && !totalesRanking.soloGlobal && (
                  <tfoot>
                    <tr style={{ borderTop: "2px solid #166534", background: "#f1f5f2" }}>
                      <td />
                      <td className="fw-bold">Total</td>
                      <td className="text-end fw-bold" style={{ color }}>
                        {totalesRanking.total.toLocaleString("es")}
                        {rankingUnit || ""}
                      </td>
                      {rankingMostrarParticipacion && <td className="text-end text-secondary fw-medium">100%</td>}
                      {rankingSemestres && (
                        <>
                          <td className="text-end fw-bold">{rankingSinOrdenar.reduce((t, f) => t + (Number(f.cajasSemestre1) || 0), 0).toLocaleString("es")}</td>
                          <td className="text-end fw-bold">{rankingSinOrdenar.reduce((t, f) => t + (Number(f.cajasSemestre2) || 0), 0).toLocaleString("es")}</td>
                        </>
                      )}
                      {rankingPorHectareaKey && (
                        <td className="text-end fw-bold" title="Total de cajas del año ÷ hectáreas en producción del año (promedio semanal)">
                          {totalesRanking.porHa == null ? "—" : Number(totalesRanking.porHa).toLocaleString("es-CO", { maximumFractionDigits: 0 })}
                        </td>
                      )}
                      {data.rankingSemanal && (
                        <>
                          <td className="text-end fw-bold">{totalesRanking.actual == null ? "—" : totalesRanking.actual.toLocaleString("es")}</td>
                          <td className="text-end fw-medium text-secondary">{totalesRanking.anterior == null ? "—" : totalesRanking.anterior.toLocaleString("es")}</td>
                          <td className="text-end">
                            <VariacionBadge pct={totalesRanking.variacionPct} />
                          </td>
                        </>
                      )}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </CollapsibleCard>
        )}

        {/* Hectáreas por finca (Reportes → Hectáreas): propias con su área real, externas estimadas con regla de tres sobre cajas. */}
        {tablaHectareas && !modoComparacion && data?.rankingHectareas?.length > 0 && (() => {
          const filasHa = verExternas ? data.rankingHectareas : data.rankingHectareas.filter((f) => !f.externa);
          const totalHa = filasHa.reduce((t, f) => t + (f.hectareas || 0), 0);
          const totalProp = filasHa.filter((f) => !f.externa).reduce((t, f) => t + (f.hectareas || 0), 0);
          const totalUlt = filasHa.reduce((t, f) => t + (f.hectareasUltimaSemana || 0), 0);
          const n2 = (v) => (v == null ? "—" : Number(v).toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
          return (
            <CollapsibleCard titulo={`Hectáreas por finca — ${seriesList[0]?.anio}`} subtitulo="Propias: promedio de sus hectáreas en producción en las semanas del año (0 en las semanas sin área), su suma es el promedio del gráfico. Externas: su total de cajas del año ÷ cajas por hectárea global de las propias." className="mt-3">
              <div className="table-responsive">
                <table className="table table-sm table-borderless mb-0" style={{ fontSize: "0.8125rem" }}>
                  <thead>
                    <tr className="text-secondary" style={{ fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                      <th style={{ width: "3rem" }}>#</th>
                      <th>Finca</th>
                      <th className="text-end">Hectáreas ({seriesList[0]?.anio})</th>
                      <th className="text-end">Participación</th>
                      <th className="text-end">Última semana</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filasHa.map((f, i) => (
                      <tr key={`${f.externa ? "e" : "p"}${f.fincaId}`} style={{ borderTop: "1px solid #e2e8f0" }}>
                        <td className="text-secondary fw-medium">{i + 1}</td>
                        <td>
                          <span className="fw-medium">{f.nombre}</span>
                          {f.externa && (
                            <span className="badge rounded-pill ms-2" style={{ background: "#ffedd5", color: "#c2410c", fontSize: "0.65rem" }} title={`${Number(f.cajas || 0).toLocaleString("es")} cajas ÷ ${Number(f.cajasPorHaGlobal || 0).toLocaleString("es")} cajas/ha global de las propias`}>
                              Externa · estimado
                            </span>
                          )}
                        </td>
                        <td className="text-end fw-bold" style={{ color: f.externa ? "#ea580c" : color }}>{n2(f.hectareas)}</td>
                        <td className="text-end text-secondary">{totalHa > 0 ? `${((f.hectareas / totalHa) * 100).toFixed(1)}%` : "—"}</td>
                        <td className="text-end fw-medium">{f.externa ? <span className="text-secondary">—</span> : n2(f.hectareasUltimaSemana)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    {filasHa.some((f) => f.externa) && (
                      <tr style={{ borderTop: "2px solid #cbd5e1" }}>
                        <td />
                        <td className="fw-semibold">Fincas propias</td>
                        <td className="text-end fw-semibold">{n2(totalProp)}</td>
                        <td className="text-end text-secondary">{totalHa > 0 ? `${((totalProp / totalHa) * 100).toFixed(1)}%` : "—"}</td>
                        <td className="text-end fw-semibold">{n2(totalUlt)}</td>
                      </tr>
                    )}
                    <tr style={{ borderTop: "2px solid #166534", background: "#f1f5f2" }}>
                      <td />
                      <td className="fw-bold">Total</td>
                      <td className="text-end fw-bold" style={{ color }}>{n2(totalHa)}</td>
                      <td className="text-end text-secondary fw-medium">100%</td>
                      <td className="text-end fw-bold">{n2(totalUlt)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CollapsibleCard>
          );
        })()}
      </div>

      <style jsx>{`
        /* Recharts le pone el foco (borde negro del navegador) al SVG
           entero al hacerle clic a un punto o a la leyenda — es solo ruido
           visual, el resaltado real ya lo hacemos con color/tamaño. */
        :global(.recharts-wrapper:focus),
        :global(.recharts-wrapper *:focus),
        :global(.recharts-surface:focus) {
          outline: none !important;
        }
      `}</style>
    </RequirePermission>
  );
}
