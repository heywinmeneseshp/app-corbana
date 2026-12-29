"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FiAlertCircle, FiAlertTriangle, FiBarChart2, FiCalendar, FiCheckCircle, FiClock, FiCoffee, FiDownload, FiMapPin, FiPaperclip, FiPieChart, FiSearch, FiSend, FiTrendingUp, FiUserX } from "react-icons/fi";
import HorasSemanales from "./HorasSemanales";
import { CLASE_TABLA, Cargando, Etiqueta, ESTILO_TABLA, Pestanas, PanelFiltros, Persona } from "./ui";
import { esAdministrador } from "@/lib/laborEstados";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import ModalShell from "@/components/ModalShell";
import SemanaAutocomplete from "@/components/SemanaAutocomplete";
import { SelectorUbicacion, aParametros } from "./ubicaciones";
import DiasLaboralesModal from "./DiasLaboralesModal";
import { TIPOS_NOVEDAD } from "./NovedadesAsistencia";
import { ElegirSoportes, ListaSoportes, subirSoportes, verSoporte } from "./SoportesNovedad";
import MarcacionManualModal, { puedeMarcarManual } from "./MarcacionManualModal";

// Informe semanal o mensual de asistencia: horas laboradas, jornadas incompletas, ausentismo injustificado (debía trabajar, no
// marcó y no tiene novedad), novedades y calidad de las marcaciones. Los días a trabajar de cada colaborador se configuran en
// «Horarios» (horas por día de cada finca, lugar o colaborador; por defecto lunes a sábado, 8 h; los festivos no cuentan).

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const NOVEDAD = {
  VACACIONES: "Vacaciones",
  COMPENSATORIO_TOMADO: "Compensatorio",
  INCAPACIDAD: "Incapacidad",
  PERMISO_REMUNERADO: "Permiso remunerado",
  PERMISO_NO_REMUNERADO: "Permiso no remunerado",
  LICENCIA: "Licencia",
  CALAMIDAD: "Calamidad",
};
const SECCIONES = ["Resumen", "Horas", "Jornadas incompletas", "Ausentismo", "Novedades", "Calidad"];
const num = (n, d = 1) => (n === null || n === undefined ? "—" : Number(n).toLocaleString("es-CO", { maximumFractionDigits: d }));
// Fechas AAAA-MM-DD → texto legible agrupando días seguidos: «lun 21 a jue 24 dic, sáb 26 dic».
const DIAS_TXT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES_TXT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechasLegibles = (fechas) => {
  const d = (f) => new Date(`${f}T12:00:00Z`);
  const txt = (f, mes) => `${DIAS_TXT[d(f).getUTCDay()]} ${Number(f.slice(8, 10))}${mes ? ` ${MESES_TXT[Number(f.slice(5, 7)) - 1]}` : ""}`;
  const grupos = [];
  for (const f of [...fechas].sort()) {
    const g = grupos[grupos.length - 1];
    if (g && (d(f) - d(g.hasta)) / 86400000 === 1) g.hasta = f;
    else grupos.push({ desde: f, hasta: f });
  }
  return grupos.map((g) => (g.desde === g.hasta ? txt(g.desde, true) : `${txt(g.desde, g.desde.slice(5, 7) !== g.hasta.slice(5, 7))} a ${txt(g.hasta, true)}`)).join(", ");
};
const fechaCorta = (f) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const DIA_SEMANA = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const diaDe = (f) => DIA_SEMANA[(new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7];

function Variacion({ actual, anterior, inverso, sufijo = "" }) {
  if (actual === null || actual === undefined || anterior === null || anterior === undefined) return null;
  const d = Math.round((actual - anterior) * 10) / 10;
  if (!d) return <span className="text-secondary small"> = periodo anterior</span>;
  const bueno = inverso ? d < 0 : d > 0;
  return (
    <span className={`small ${bueno ? "text-success" : "text-danger"}`}>
      {" "}
      {d > 0 ? "+" : ""}
      {num(d)}
      {sufijo} vs. anterior
    </span>
  );
}

function Tarjeta({ titulo, valor, detalle, color = "#0f172a", icono: Icono, children }) {
  return (
    <div className="col-6 col-md-4 col-xl-2">
      <div className="bg-white rounded-4 p-3 h-100" style={{ border: "1px solid #e2e8f0" }}>
        <div className="d-flex align-items-center gap-2 mb-1">
          {Icono && (
            <span className="rounded-3 d-flex align-items-center justify-content-center" style={{ width: 28, height: 28, background: `${color}1a`, color }}>
              <Icono size={14} />
            </span>
          )}
          <span className="text-secondary" style={{ fontSize: "0.72rem" }}>{titulo}</span>
        </div>
        <div className="fw-bold lh-sm" style={{ fontSize: "1.35rem", color }}>
          {valor}
        </div>
        {detalle && <div className="text-secondary" style={{ fontSize: "0.7rem" }}>{detalle}</div>}
        {children}
      </div>
    </div>
  );
}

export default function InformesAsistencia({ fincas, lugares, modulo }) {
  const [periodo, setPeriodo] = useState("semana");
  const [anio, setAnio] = useState(() => new Date(Date.now() - 5 * 3600000).getUTCFullYear());
  const [mes, setMes] = useState(() => new Date(Date.now() - 5 * 3600000).getUTCMonth() + 1);
  const [semanas, setSemanas] = useState([]);
  const [semanaUuid, setSemanaUuid] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [search, setSearch] = useState("");
  const [buscar, setBuscar] = useState("");
  const [seccion, setSeccion] = useState("Resumen");
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [detalle, setDetalle] = useState(null);
  const [justificar, setJustificar] = useState(null); // { fecha } del día sin justificar que se va a justificar
  const puedeJustificar = hasPermission("asistencia.novedades.gestionar");
  const puedeManual = puedeMarcarManual();
  const [manual, setManual] = useState(null);
  const [novDetalle, setNovDetalle] = useState({ uuid: null, items: [] }); // novedades (con soportes) del colaborador abierto en el periodo

  // Novedades del colaborador abierto, para mostrar sus soportes en el detalle día a día.
  const detalleUuid = detalle?.colaborador?.uuid;
  const detalleDoc = detalle?.colaborador?.documento || detalle?.colaborador?.nombre || "";
  useEffect(() => {
    if (!detalleUuid || !data?.periodo) return;
    const p = new URLSearchParams({ search: detalleDoc, desde: data.periodo.desde, hasta: data.periodo.hasta, limit: "100" });
    apiFetch(`/asistencia/novedades?${p}`)
      .then((r) => setNovDetalle({ uuid: detalleUuid, items: (r?.items || []).filter((n) => n.colaborador?.uuid === detalleUuid) }))
      .catch(() => setNovDetalle({ uuid: detalleUuid, items: [] }));
  }, [detalleUuid, detalleDoc, data]);
  const novedadDelDia = (fecha) => (novDetalle.uuid === detalleUuid ? novDetalle.items.find((n) => n.fechaDesde <= fecha && n.fechaHasta >= fecha) || null : null);
  const [configurar, setConfigurar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const puedeConfigurar =
    hasPermission("colaborador.editar") || hasPermission("sanidad_vegetal.colaboradores.editar") || hasPermission("asistencia.novedades.gestionar");

  useEffect(() => {
    apiFetch(`/semanas?anio=${anio}&limit=100`)
      .then((r) => {
        const lista = (r.items || []).sort((a, b) => a.numeroSemana - b.numeroSemana);
        setSemanas(lista);
        // Por defecto la última semana cerrada (la anterior a la actual).
        const hoyTxt = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
        const i = lista.findIndex((s) => hoyTxt >= s.fechaInicio && hoyTxt <= s.fechaFin);
        const def = i > 0 ? lista[i - 1] : i === 0 ? lista[0] : lista[lista.length - 1];
        if (def) setSemanaUuid((prev) => (prev && lista.some((s) => s.uuid === prev) ? prev : def.uuid));
      })
      .catch(() => {});
  }, [anio]);

  useEffect(() => {
    const t = setTimeout(() => setBuscar(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const cargar = useCallback(async () => {
    if (periodo === "semana" && !semanaUuid) return;
    setCargando(true);
    setError("");
    try {
      const qs = new URLSearchParams({ periodo, ...(periodo === "mes" ? { anio: String(anio), mes: String(mes) } : { semanaUuid }), ...aParametros(ubicacion) });
      if (buscar) qs.set("search", buscar);
      if (modulo) qs.set("modulo", modulo);
      setData(await apiFetch(`/asistencia/informe?${qs}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, [periodo, anio, mes, semanaUuid, ubicacion, buscar, modulo]);

  useEffect(() => {
    Promise.resolve().then(cargar);
  }, [cargar]);

  const items = useMemo(() => data?.items || [], [data]);
  const r = data?.resumen;
  const ra = data?.anterior?.resumen;

  // Envía ya el informe del periodo elegido a los destinatarios de la configuración de asistencia (cada uno con sus fincas y oficinas).
  async function enviar() {
    if (!data) return;
    const nombre = data.periodo.tipo === "mes" ? data.periodo.etiqueta : `la semana ${data.periodo.etiqueta}`;
    if (!window.confirm(`¿Enviar por correo el informe de ${nombre} a los destinatarios de la configuración de asistencia?`)) return;
    setEnviando(true);
    setError("");
    setAviso("");
    try {
      const qs = new URLSearchParams({ periodo, ...(periodo === "mes" ? { anio: String(anio), mes: String(mes) } : { semanaUuid }) });
      const r = await apiFetch(`/asistencia/informe/enviar?${qs}`, { method: "POST" });
      setAviso(
        `Informe de ${nombre} enviado a ${r.enviados} de ${r.destinatarios} destinatario(s)` +
          (r.sinColaboradores ? ` (${r.sinColaboradores} sin colaboradores en sus sitios)` : "") +
          (r.fallidos ? `; ${r.fallidos} no se pudieron enviar` : "") +
          ".",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function exportar() {
    if (!data) return;
    const ExcelJS = (await import("exceljs")).default;
    const libro = new ExcelJS.Workbook();
    const hoja = (nombre, columnas, filas) => {
      const h = libro.addWorksheet(nombre);
      h.columns = columnas.map(([header, key, width = 16]) => ({ header, key, width }));
      h.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      h.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF166534" } };
      filas.forEach((f) => h.addRow(f));
      h.views = [{ state: "frozen", ySplit: 1 }];
    };
    const base = (i) => ({ nombre: i.colaborador.nombre, documento: i.colaborador.documento || "", cargo: i.colaborador.cargo || "", sitio: i.sitio || "" });
    const col = [["Colaborador", "nombre", 32], ["Identificación", "documento"], ["Cargo", "cargo", 22], ["Sitio habitual", "sitio", 20]];
    hoja("Resumen", [["Indicador", "k", 34], ["Valor", "v", 18], [`Periodo anterior (${data.anterior?.etiqueta || "—"})`, "a", 26]], [
      { k: "Periodo", v: `${data.periodo.etiqueta} (${data.periodo.desde} a ${data.periodo.hasta})` },
      { k: "Colaboradores", v: r.colaboradores, a: ra?.colaboradores },
      { k: "Asistieron al menos un día", v: r.asistieron, a: ra?.asistieron },
      { k: "% de asistencia", v: r.pctAsistencia, a: ra?.pctAsistencia },
      { k: "% de ausentismo injustificado", v: r.pctAusentismo, a: ra?.pctAusentismo },
      { k: "Días de ausencia injustificada", v: r.injustificados, a: ra?.injustificados },
      { k: "Horas laboradas", v: r.horas, a: ra?.horas },
      { k: "Horas extra estimadas (más de las horas del día según su horario)", v: r.horasExtra, a: ra?.horasExtra },
      { k: "Jornadas", v: r.jornadas, a: ra?.jornadas },
      { k: "Jornadas incompletas", v: r.incompletas, a: ra?.incompletas },
      { k: "Días con novedad", v: r.diasNovedad, a: ra?.diasNovedad },
      { k: "Marcaciones fuera del perímetro", v: r.fueraPerimetro, a: ra?.fueraPerimetro },
      { k: "Marcaciones sin GPS", v: r.sinGps, a: ra?.sinGps },
    ]);
    hoja("Por sitio", [["Sitio", "sitio", 26], ["Colaboradores", "colaboradores"], ["Horas", "horas"], ["% asistencia", "pctAsistencia"], ["Ausencias injustificadas", "injustificados", 22], ["% ausentismo", "pctAusentismo"], ["Incompletas", "incompletas"], ["Días con novedad", "diasNovedad"]], data.sitios.map((x) => ({ ...x })));
    hoja(
      "Horas",
      [...col, ["Días trabajados", "dt"], ["Horas", "h"], ["Horas/día", "hd"], ["Horas extra est.", "he"], ["Días con horas extra", "dl"], ["Domingos/festivos", "df"], ["Horas dom./fest.", "hdf"]],
      items.map((i) => ({ ...base(i), dt: i.diasTrabajados, h: i.horas, hd: i.horasPorDia, he: i.horasExtra, dl: i.diasLargos, df: i.domingosFestivos, hdf: i.horasDomingosFestivos })),
    );
    hoja(
      "Jornadas incompletas",
      [...col, ["Incompletas", "n"], ["Fechas", "f", 50]],
      items.filter((i) => i.incompletas).map((i) => ({ ...base(i), n: i.incompletas, f: fechasLegibles(i.fechasIncompletas) })),
    );
    hoja(
      "Ausentismo",
      [...col, ["Días a trabajar", "p"], ["Días trabajados", "t"], ["Ausencias injustificadas", "a", 22], ["% ausentismo", "pa"], ["Días seguidos (máx.)", "r", 18], ["Fechas", "f", 60]],
      items.filter((i) => i.marcaAsistencia).map((i) => ({ ...base(i), p: i.esperados, t: i.diasTrabajadosProgramados, a: i.injustificados, pa: i.pctAusentismo, r: i.rachaMaxima, f: fechasLegibles(i.fechasInjustificadas) })),
    );
    hoja(
      "Novedades",
      [...col, ...Object.entries(NOVEDAD).map(([k, v]) => [v, k, 14]), ["Total días", "total"]],
      items.filter((i) => i.diasNovedad).map((i) => ({ ...base(i), ...i.novedades, total: i.diasNovedad })),
    );
    hoja(
      "Calidad",
      [...col, ["Fuera del perímetro", "fp", 18], ["Sin GPS", "sg"]],
      items.filter((i) => i.fueraPerimetro || i.sinGps).map((i) => ({ ...base(i), fp: i.fueraPerimetro, sg: i.sinGps })),
    );
    const buffer = await libro.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `Informe asistencia ${data.periodo.etiqueta}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // El detalle abierto se actualiza con los datos recargados (p. ej. después de justificar un día).
  const detalleVivo = detalle ? data?.items?.find((x) => x.colaborador.uuid === detalle.colaborador.uuid) || detalle : null;
  const filaClic = (i) => ({ role: "button", style: { cursor: "pointer" }, onClick: () => setDetalle(i), title: "Ver el detalle día a día" });
  const Colab = ({ i }) => (
    <td className="ps-3" style={{ maxWidth: 260 }}>
      <Persona nombre={i.colaborador.nombre} detalle={[i.colaborador.cargo, i.sitio].filter(Boolean).join(" · ")} />
    </td>
  );
  const tabla = (cabeceras, filas, render, vacio = "Sin datos en el periodo.") => (
    <div className="table-responsive">
      <table className={CLASE_TABLA} style={ESTILO_TABLA}>
        <thead>
          <tr>
            {cabeceras.map((c, k) => (
              <th key={c} className={k ? "text-center" : "ps-3"}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.length === 0 ? (
            <tr>
              <td colSpan={cabeceras.length} className="text-center text-secondary py-4">
                {vacio}
              </td>
            </tr>
          ) : (
            filas.map(render)
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div>
      <Pestanas
        valor={seccion}
        onChange={setSeccion}
        items={[
          { id: "Resumen", texto: "Resumen", icono: FiPieChart },
          { id: "Horas", texto: "Horas", icono: FiClock },
          { id: "Jornadas incompletas", texto: "Incompletas", icono: FiAlertCircle, contador: r?.incompletas, tonoContador: "ambar" },
          { id: "Ausentismo", texto: "Ausentismo", icono: FiUserX, contador: r?.injustificados, tonoContador: "rojo" },
          { id: "Novedades", texto: "Novedades", icono: FiCoffee },
          { id: "Calidad", texto: "Calidad", icono: FiMapPin },
          { id: "Promedio semanal", texto: "Promedio semanal", icono: FiBarChart2 },
        ]}
      />

      {seccion === "Promedio semanal" ? (
        <HorasSemanales fincas={fincas} lugares={lugares} veTodo modulo={modulo} />
      ) : (
      <>
      <PanelFiltros>
          <div className="col-6 col-md-auto">
            <label className="form-label small fw-medium">Ver por</label>
            <select className="form-select form-select-sm rounded-3" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
              <option value="semana">Semana</option>
              <option value="mes">Mes</option>
            </select>
          </div>
          <div className="col-6 col-md-auto">
            <label className="form-label small fw-medium">Año</label>
            <input type="number" className="form-control form-control-sm rounded-3" style={{ width: 90 }} value={anio} onChange={(e) => setAnio(Number(e.target.value))} />
          </div>
          <div className="col-6 col-md-auto">
            <label className="form-label small fw-medium">{periodo === "mes" ? "Mes" : "Semana"}</label>
            {periodo === "mes" ? (
              <select className="form-select form-select-sm rounded-3" value={mes} onChange={(e) => setMes(Number(e.target.value))}>
                {MESES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <SemanaAutocomplete semanas={semanas} value={semanaUuid} onChange={setSemanaUuid} placeholder="Busca una semana" width={140} limit={60} />
            )}
          </div>
          <div className="col-6 col-md">
            <label className="form-label small fw-medium">Finca u oficina</label>
            <SelectorUbicacion fincas={fincas} lugares={lugares} value={ubicacion} onChange={setUbicacion} />
          </div>
          <div className="col-12 col-md">
            <label className="form-label small fw-medium">Colaborador</label>
            <div className="position-relative">
              <FiSearch className="position-absolute text-secondary" style={{ left: 9, top: 8 }} size={13} />
              <input type="search" className="form-control form-control-sm rounded-3 ps-4" placeholder="Nombre o identificación" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          <div className="col-12 col-md-auto d-flex gap-2">
            {puedeConfigurar && (
              <button type="button" className="btn btn-sm btn-outline-secondary rounded-1" onClick={() => setConfigurar(true)}>
                <FiCalendar className="me-1" />
                Horarios
              </button>
            )}
            {esAdministrador() && (
              <button type="button" className="btn btn-sm btn-outline-primary rounded-1" onClick={enviar} disabled={!data || cargando || enviando} title="Enviar por correo a los destinatarios de la configuración de asistencia">
                <FiSend className="me-1" />
                {enviando ? "Enviando..." : "Enviar"}
              </button>
            )}
            <button type="button" className="btn btn-sm btn-outline-success rounded-1" onClick={exportar} disabled={!data || cargando}>
              <FiDownload className="me-1" />
              Excel
            </button>
          </div>
      </PanelFiltros>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {aviso && <div className="alert alert-success py-2 small">{aviso}</div>}
      {cargando && <Cargando texto="Calculando informe..." />}

      {data && !cargando && (
        <>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="badge rounded-pill border bg-light text-dark px-3 py-2 fw-medium">
              {data.periodo.tipo === "mes" ? data.periodo.etiqueta : `Semana ${data.periodo.etiqueta}`} · {data.periodo.desde} a {data.periodo.hasta}
            </span>
            {data.anterior && <span className="text-secondary small">Comparado con {data.anterior.etiqueta}</span>}
            {r.noMarcan > 0 && <span className="text-secondary small">· {r.noMarcan} colaborador(es) no marcan asistencia (no cuentan para el ausentismo)</span>}
          </div>


          <div className={seccion === "Resumen" ? "" : "bg-white rounded-4 overflow-hidden"} style={seccion === "Resumen" ? undefined : { border: "1px solid #e2e8f0" }}>
            {seccion === "Resumen" && (
              <>
                <div className="row g-2 mb-3">
                  <Tarjeta icono={FiCheckCircle} titulo="% de asistencia" valor={`${num(r.pctAsistencia)} %`} color="#166534" detalle={`${r.asistieron} de ${r.colaboradores} asistieron`}>
                    <Variacion actual={r.pctAsistencia} anterior={ra?.pctAsistencia} sufijo=" pts" />
                  </Tarjeta>
                  <Tarjeta icono={FiUserX} titulo="% ausentismo sin justificar" valor={`${num(r.pctAusentismo)} %`} color={r.pctAusentismo > 5 ? "#b91c1c" : "#0f172a"} detalle={`${r.injustificados} día(s) sin justificar`}>
                    <Variacion actual={r.pctAusentismo} anterior={ra?.pctAusentismo} inverso sufijo=" pts" />
                  </Tarjeta>
                  <Tarjeta icono={FiClock} color="#0f766e" titulo="Horas laboradas" valor={num(r.horas, 0)} detalle={`${num(r.horasPorColaborador)} h por colaborador`}>
                    <Variacion actual={r.horas} anterior={ra?.horas} sufijo=" h" />
                  </Tarjeta>
                  <Tarjeta icono={FiTrendingUp} color="#1d4ed8" titulo="Horas extra estimadas" valor={num(r.horasExtra, 0)} detalle="Más de las horas de su horario en el día" />
                  <Tarjeta icono={FiAlertCircle} titulo="Jornadas incompletas" valor={r.incompletas} color={r.incompletas ? "#b45309" : "#0f172a"} detalle={`de ${r.jornadas} jornadas`}>
                    <Variacion actual={r.incompletas} anterior={ra?.incompletas} inverso />
                  </Tarjeta>
                  <Tarjeta icono={FiCoffee} color="#6d28d9" titulo="Días con novedad" valor={r.diasNovedad} detalle={Object.entries(r.novedades).map(([k, v]) => `${NOVEDAD[k] || k}: ${v}`).join(" · ") || "Ninguna"} />
                </div>
                {r.conAlerta > 0 && (
                  <div className="alert alert-warning py-2 small d-flex align-items-center gap-2">
                    <FiAlertTriangle />
                    {r.conAlerta} colaborador(es) con 2 o más días seguidos o 3 o más días sin justificar. Revísalos en «Ausentismo».
                  </div>
                )}
                <div className="bg-white rounded-4 overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
                <div className="px-3 py-2 border-bottom fw-semibold small" style={{ background: "#f8fafc", color: "#0f172a" }}>Por finca u oficina (sitio habitual)</div>
                {tabla(["Sitio", "Colaboradores", "Horas", "% asistencia", "Ausencias injust.", "% ausentismo", "Incompletas", "Días novedad"], data.sitios, (s) => (
                  <tr key={s.sitio}>
                    <td className="fw-semibold ps-3">{s.sitio}</td>
                    <td className="text-center">{s.colaboradores}</td>
                    <td className="text-center">{num(s.horas, 0)}</td>
                    <td className="text-center">{num(s.pctAsistencia)} %</td>
                    <td className="text-center">{s.injustificados}</td>
                    <td className={`text-center ${s.pctAusentismo > 5 ? "text-danger fw-semibold" : ""}`}>{num(s.pctAusentismo)} %</td>
                    <td className="text-center">{s.incompletas}</td>
                    <td className="text-center">{s.diasNovedad}</td>
                  </tr>
                ))}
                </div>
              </>
            )}

            {seccion === "Horas" &&
              tabla(["Colaborador", "Días trabajados", "Horas", "Horas/día", "Horas extra est.", "Días con extra", "Dom./festivos", "Horas dom./fest."], items.filter((i) => i.diasTrabajados), (i) => (
                <tr key={i.colaborador.uuid} {...filaClic(i)}>
                  <Colab i={i} />
                  <td className="text-center">{i.diasTrabajados}</td>
                  <td className="text-center fw-semibold">{num(i.horas)}</td>
                  <td className="text-center">{num(i.horasPorDia)}</td>
                  <td className="text-center">{num(i.horasExtra)}</td>
                  <td className="text-center">{i.diasLargos}</td>
                  <td className="text-center">{i.domingosFestivos}</td>
                  <td className="text-center">{num(i.horasDomingosFestivos)}</td>
                </tr>
              ))}

            {seccion === "Jornadas incompletas" &&
              tabla(
                ["Colaborador", "Incompletas", "Fechas"],
                items.filter((i) => i.incompletas).sort((a, b) => b.incompletas - a.incompletas),
                (i) => (
                  <tr key={i.colaborador.uuid} {...filaClic(i)}>
                    <Colab i={i} />
                    <td className="text-center fw-semibold text-warning">{i.incompletas}</td>
                    <td className="small">{fechasLegibles(i.fechasIncompletas)}</td>
                  </tr>
                ),
                "Ninguna jornada incompleta en el periodo.",
              )}

            {seccion === "Ausentismo" &&
              tabla(
                ["Colaborador", "Días a trabajar", "Trabajados", "Sin justificar", "% ausentismo", "Días seguidos", "Fechas"],
                items.filter((i) => i.marcaAsistencia && i.esperados > 0).sort((a, b) => b.injustificados - a.injustificados || a.colaborador.nombre.localeCompare(b.colaborador.nombre)),
                (i) => (
                  <tr key={i.colaborador.uuid} {...filaClic(i)} className={i.alerta ? "table-danger" : ""}>
                    <Colab i={i} />
                    <td className="text-center">{i.esperados}</td>
                    <td className="text-center">{i.diasTrabajadosProgramados}</td>
                    <td className={`text-center fw-semibold ${i.injustificados ? "text-danger" : "text-success"}`}>{i.injustificados}</td>
                    <td className="text-center">{num(i.pctAusentismo)} %</td>
                    <td className="text-center">{i.rachaMaxima || "—"}</td>
                    <td className="small" style={{ maxWidth: 280 }}>
                      {fechasLegibles(i.fechasInjustificadas)}
                    </td>
                  </tr>
                ),
              )}

            {seccion === "Novedades" &&
              tabla(
                ["Colaborador", ...Object.values(NOVEDAD), "Total"],
                items.filter((i) => i.diasNovedad),
                (i) => (
                  <tr key={i.colaborador.uuid} {...filaClic(i)}>
                    <Colab i={i} />
                    {Object.keys(NOVEDAD).map((k) => (
                      <td key={k} className="text-center">
                        {i.novedades[k] || <span className="text-secondary">·</span>}
                      </td>
                    ))}
                    <td className="text-center fw-semibold">{i.diasNovedad}</td>
                  </tr>
                ),
                "Ninguna novedad en días a trabajar del periodo.",
              )}

            {seccion === "Calidad" &&
              tabla(
                ["Colaborador", "Fuera del perímetro", "Sin GPS"],
                items.filter((i) => i.fueraPerimetro || i.sinGps).sort((a, b) => b.fueraPerimetro + b.sinGps - a.fueraPerimetro - a.sinGps),
                (i) => (
                  <tr key={i.colaborador.uuid} {...filaClic(i)}>
                    <Colab i={i} />
                    <td className="text-center">{i.fueraPerimetro || "—"}</td>
                    <td className="text-center">{i.sinGps || "—"}</td>
                  </tr>
                ),
                "Todas las marcaciones del periodo tienen GPS y están dentro del perímetro.",
              )}
          </div>
        </>
      )}
      </>
      )}

      {detalle && (
        <ModalShell title={`${detalleVivo.colaborador.nombre} — ${data?.periodo.etiqueta}`} onClose={() => setDetalle(null)} width="40rem" height="90vh">
          {/* Resumen: horario de la semana y horas que debía contra las que hizo */}
          <div className="d-flex flex-wrap align-items-stretch gap-2 mb-3">
            <div className="border rounded-2 px-2 py-1 flex-grow-1">
              <div className="text-secondary text-uppercase fw-semibold" style={{ fontSize: "0.62rem", letterSpacing: ".04em" }}>
                Horario {detalleVivo.horasSemana != null && `· ${num(detalleVivo.horasSemana)} h/sem`}
              </div>
              <div className="d-flex gap-1 mt-1 w-100">
                {DIA_SEMANA.map((dn, k) => {
                  const h = (detalleVivo.horario || [])[k] || 0;
                  return (
                    <div key={dn} className="text-center rounded-1 flex-fill" style={{ flex: "1 1 0", background: h > 0 ? "#dcfce7" : "#f1f5f9", color: h > 0 ? "#166534" : "#94a3b8" }}>
                      <div style={{ fontSize: "0.6rem" }}>{dn}</div>
                      <div className="fw-semibold" style={{ fontSize: "0.72rem" }}>{h > 0 ? num(h) : "—"}</div>
                    </div>
                  );
                })}
              </div>
            </div>
            {detalleVivo.horasProgramadas > 0 && (
              <div className="border rounded-2 px-3 py-1 text-center">
                <div className="text-secondary text-uppercase fw-semibold" style={{ fontSize: "0.62rem", letterSpacing: ".04em" }}>
                  Horas
                </div>
                <div className="fw-bold" style={{ fontSize: "1.05rem", color: detalleVivo.horas >= detalleVivo.horasProgramadas ? "#166534" : "#b91c1c" }}>
                  {num(detalleVivo.horas)} <span className="text-secondary fw-normal" style={{ fontSize: "0.75rem" }}>de {num(detalleVivo.horasProgramadas)}</span>
                </div>
              </div>
            )}
            {!detalleVivo.marcaAsistencia && (
              <div className="border rounded-2 px-3 py-1 d-flex align-items-center small text-secondary">No marca asistencia</div>
            )}
          </div>

          {puedeJustificar && detalleVivo.dias.some((d) => d.injustificado) && (
            <div className="small text-secondary mb-2">Toca «Justificar» en un día rojo para registrar su novedad y su soporte.</div>
          )}

          <div style={{ maxHeight: "calc(90vh - 15rem)", overflowY: "auto" }}>
          <table className="table table-sm align-middle text-center mb-0" style={{ fontSize: "0.8rem" }}>
            <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
              <tr>
                <th className="text-center" style={{ width: 46 }}>Día</th>
                <th className="text-center" style={{ width: 60 }}>Fecha</th>
                <th className="text-center" style={{ width: 60 }}>Horas</th>
                <th className="text-center">Novedad</th>
                <th className="text-center" style={{ width: 70 }}>Soporte</th>
                <th className="text-center" style={{ width: 90 }}></th>
              </tr>
            </thead>
            <tbody>
              {detalleVivo.dias.map((d) => {
                const est = d.injustificado
                  ? ["rojo", "Ausencia sin justificar", FiUserX]
                  : d.novedad
                    ? ["azul", NOVEDAD[d.novedad] || d.novedad, FiCoffee]
                    : d.incompleta
                      ? ["ambar", "Jornada incompleta", FiAlertTriangle]
                      : d.horas !== null
                        ? ["verde", d.programado ? "Trabajó" : d.festivo ? "Trabajó (festivo)" : "Trabajó (día no laboral)", FiCheckCircle]
                        : d.festivo
                          ? ["violeta", "Festivo", FiCalendar]
                          : d.programado
                            ? ["gris", "Pendiente", FiClock]
                            : ["gris", "No laboral", null];
                const nov = d.novedad ? novedadDelDia(d.fecha) : null;
                const apagado = !d.programado && d.horas === null && !d.festivo;
                return (
                  <tr key={d.fecha} className={d.injustificado ? "table-danger" : ""} style={{ opacity: apagado ? 0.55 : 1 }}>
                    <td className="text-secondary">{diaDe(d.fecha)}</td>
                    <td className="fw-semibold">{fechaCorta(d.fecha)}</td>
                    <td>{d.horas != null ? `${num(d.horas)} h` : ""}</td>
                    <td>
                      <Etiqueta tono={est[0]} icono={est[2] || undefined}>
                        {est[1]}
                      </Etiqueta>
                    </td>
                    <td>
                      {(nov?.soportes || []).map((sp) => (
                          <button
                            key={sp.uuid}
                            type="button"
                            className="btn btn-link btn-sm p-0 mx-1 d-inline-flex align-items-center"
                            title={sp.nombre ? `Ver soporte: ${sp.nombre}` : "Ver soporte"}
                            onClick={() => verSoporte(sp).catch((err) => alert(err.message))}
                          >
                            <FiPaperclip size={15} />
                          </button>
                        ))}
                    </td>
                    <td className="text-nowrap">
                      {d.injustificado && puedeJustificar && (
                        <button type="button" className="btn btn-sm btn-outline-danger rounded-1 py-0 px-2" style={{ fontSize: "0.72rem" }} onClick={() => setJustificar({ fecha: d.fecha })}>
                          Justificar
                        </button>
                      )}
                      {puedeManual && (d.injustificado || d.incompleta) && (
                        <button type="button" className="btn btn-sm btn-outline-secondary rounded-1 py-0 px-2 ms-1" style={{ fontSize: "0.72rem" }} title="Ingresar a mano la entrada o salida que olvidó marcar" onClick={() => setManual({ colaborador: detalleVivo.colaborador, fecha: d.fecha, entradaSugerida: !d.incompleta })}>
                          Marcar
                        </button>
                      )}
                      {nov && puedeJustificar && (
                        <button type="button" className="btn btn-sm btn-outline-secondary rounded-1 py-0 px-2" style={{ fontSize: "0.72rem" }} onClick={() => setJustificar({ fecha: d.fecha, novedad: nov })}>
                          Editar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </ModalShell>
      )}

      {manual && (
        <MarcacionManualModal
          {...manual}
          onClose={(ok) => {
            setManual(null);
            if (ok) cargar();
          }}
        />
      )}
      {justificar && detalle && (
        <JustificarAusencia
          colaborador={detalleVivo.colaborador}
          fecha={justificar.fecha}
          novedad={justificar.novedad || null}
          horasDia={(detalleVivo.horario || [])[(new Date(`${justificar.fecha}T12:00:00Z`).getUTCDay() + 6) % 7] || 8}
          onClose={(guardado) => {
            setJustificar(null);
            if (guardado) {
              cargar();
              setNovDetalle({ uuid: null, items: [] });
            }
          }}
        />
      )}

      {configurar && (
        <DiasLaboralesModal
          modulo={modulo}
          onClose={(cambio) => {
            setConfigurar(false);
            if (cambio) cargar();
          }}
        />
      )}
    </div>
  );
}

// Justificar un día de ausencia desde el detalle del informe: crea la novedad del colaborador para esa fecha (o un rango).
const TIPOS_JUSTIFICACION = ["INCAPACIDAD", "PERMISO_REMUNERADO", "PERMISO_NO_REMUNERADO", "VACACIONES", "LICENCIA", "CALAMIDAD", "COMPENSATORIO_TOMADO"];
function JustificarAusencia({ colaborador, fecha, horasDia, novedad = null, onClose }) {
  const [f, setF] = useState(
    novedad
      ? { tipo: novedad.tipo, fechaDesde: novedad.fechaDesde, fechaHasta: novedad.fechaHasta, horas: String(novedad.horas ?? horasDia), referencia: novedad.referencia || "", observaciones: novedad.observaciones || "" }
      : { tipo: "INCAPACIDAD", fechaDesde: fecha, fechaHasta: fecha, horas: String(horasDia), referencia: "", observaciones: "" },
  );
  const [soportes, setSoportes] = useState(novedad?.soportes || []);
  const [archivos, setArchivos] = useState([]);
  const [creada, setCreada] = useState(null); // novedad ya guardada (si falló solo el soporte, no se vuelve a crear)
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const campo = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const esComp = f.tipo === "COMPENSATORIO_TOMADO";

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const n =
        creada ||
        (await apiFetch(novedad ? `/asistencia/novedades/${novedad.uuid}` : "/asistencia/novedades", {
        method: novedad ? "PUT" : "POST",
        body: JSON.stringify({
          ...(novedad ? {} : { colaboradorUuid: colaborador.uuid }),
          tipo: f.tipo,
          fechaDesde: f.fechaDesde,
          fechaHasta: f.fechaHasta || f.fechaDesde,
          horas: esComp ? Number(String(f.horas).replace(",", ".")) : null,
          dias: null,
          referencia: f.referencia || null,
          observaciones: f.observaciones || null,
        }),
      }));
      setCreada(n);
      if (archivos.length) {
        try {
          await subirSoportes(n.uuid, archivos);
        } catch (err) {
          setError(`La justificación se guardó, pero el soporte no se pudo subir: ${err.message}. Toca «Guardar» para reintentar el soporte.`);
          return;
        }
      }
      onClose(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalShell title={`${novedad ? "Editar novedad" : "Justificar ausencia"} — ${colaborador.nombre}`} onClose={() => !guardando && onClose(Boolean(creada))} width="34rem" height="auto">
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      <form onSubmit={guardar} className="row g-2 small">
        <div className="col-12">
          <label className="form-label small fw-medium mb-1">Tipo de novedad</label>
          <select className="form-select form-select-sm" value={f.tipo} onChange={(e) => campo("tipo", e.target.value)}>
            {(novedad && !TIPOS_JUSTIFICACION.includes(novedad.tipo) ? [novedad.tipo, ...TIPOS_JUSTIFICACION] : TIPOS_JUSTIFICACION).map((t) => (
              <option key={t} value={t}>
                {TIPOS_NOVEDAD[t]?.nombre || t}
              </option>
            ))}
          </select>
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium mb-1">Desde</label>
          <input type="date" className="form-control form-control-sm" value={f.fechaDesde} onChange={(e) => campo("fechaDesde", e.target.value)} required />
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium mb-1">Hasta</label>
          <input type="date" className="form-control form-control-sm" value={f.fechaHasta} min={f.fechaDesde} onChange={(e) => campo("fechaHasta", e.target.value)} />
        </div>
        {esComp && (
          <div className="col-6">
            <label className="form-label small fw-medium mb-1">Horas de compensatorio</label>
            <input type="number" min="0.5" step="0.5" className="form-control form-control-sm" value={f.horas} onChange={(e) => campo("horas", e.target.value)} required />
          </div>
        )}
        <div className={esComp ? "col-6" : "col-12"}>
          <label className="form-label small fw-medium mb-1">Referencia (opcional)</label>
          <input className="form-control form-control-sm" placeholder="N.º de incapacidad, radicado..." value={f.referencia} onChange={(e) => campo("referencia", e.target.value)} />
        </div>
        <div className="col-12">
          <label className="form-label small fw-medium mb-1">Observaciones (opcional)</label>
          <textarea className="form-control form-control-sm" rows={2} value={f.observaciones} onChange={(e) => campo("observaciones", e.target.value)} />
        </div>
        <div className="col-12">
          <label className="form-label small fw-medium mb-1">Soporte (opcional)</label>
          <ListaSoportes soportes={soportes} puedeQuitar onCambio={(n) => setSoportes(n?.soportes || [])} />
          <ElegirSoportes archivos={archivos} onChange={setArchivos} />
        </div>
        <div className="col-12 d-flex justify-content-end gap-2 mt-2">
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => onClose(Boolean(creada))} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={guardando}>
            {guardando ? "Guardando..." : novedad ? "Guardar cambios" : "Guardar justificación"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
