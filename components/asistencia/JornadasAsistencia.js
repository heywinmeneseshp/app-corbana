"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { FiAlertCircle, FiAlertTriangle, FiCalendar, FiChevronDown, FiChevronRight, FiDownload, FiLogIn, FiLogOut, FiMapPin, FiNavigation, FiSearch } from "react-icons/fi";
import { CLASE_TABLA, Cargando, ESTILO_TABLA, Etiqueta, Paginacion, PanelFiltros, Persona, Tarjeta, Vacio } from "./ui";
import { apiFetch } from "@/lib/api";
import { EtiquetaLugar, SelectorUbicacion, aParametros } from "./ubicaciones";
import MapaUbicacionModal from "./MapaUbicacionModal";
import { EtiquetaNovedad } from "./NovedadesAsistencia";
import MarcacionManualModal, { MarcaManual, puedeMarcarManual } from "./MarcacionManualModal";

const ZONA = "America/Bogota";
const hoyBogota = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
const restarDias = (fecha, n) => new Date(new Date(`${fecha}T12:00:00Z`).getTime() - n * 86400000).toISOString().slice(0, 10);

const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: ZONA }) : "—");
const fechaCorta = (f) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-CO", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
export const duracion = (min) => {
  if (min === null || min === undefined) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
};


const ESTADO = {
  SIN_SALIDA: { texto: "Sin salida", tono: "ambar" },
  SIN_ENTRADA: { texto: "Sin entrada", tono: "ambar" },
  EN_CURSO: { texto: "En curso", tono: "azul" },
};

// Hora de una marcación: si tiene GPS es un botón que abre el mapa con el punto donde se marcó.
function HoraMapa({ iso, gps, titulo, detalle, ubicacion, onMapa }) {
  if (!iso) return "—";
  if (!gps) {
    return (
      <span title="Marcación sin GPS">
        {hora(iso)}
        <FiAlertCircle className="ms-1" style={{ color: "#6b7280" }} aria-label="Sin GPS" />
      </span>
    );
  }
  return (
    <button
      type="button"
      className="btn btn-link btn-sm p-0 align-baseline text-decoration-none"
      style={{ fontSize: "inherit" }}
      title="Ver en el mapa"
      onClick={(e) => {
        e.stopPropagation();
        // Finca: el mapa dibuja su perímetro (KML) y su punto guardado; oficina u otro lugar: su punto guardado.
        const esFinca = ubicacion?.tipo === "FINCA";
        onMapa({ ...gps, titulo, detalle, fincaUuid: esFinca ? ubicacion.uuid : null, lugarUuid: ubicacion && !esFinca ? ubicacion.uuid : null });
      }}
    >
      {hora(iso)}
      {gps.fueraDelArea && <FiAlertTriangle className="ms-1" style={{ color: "#d97706" }} title="Marcó fuera del perímetro de la finca o lugar" aria-label="Fuera del área" />}
    </button>
  );
}

// Línea de tiempo del día (de 5 a. m. a 9 p. m., se amplía si hace falta): estancias en verde, tránsito en violeta y lo incompleto en ámbar.
function LineaDia({ jornada }) {
  const minDe = (iso) => {
    const d = new Date(new Date(iso).getTime() - 5 * 3600000);
    const base = new Date(`${jornada.fecha}T00:00:00Z`).getTime();
    return (d.getTime() - base) / 60000;
  };
  const tramos = jornada.tramos || [];
  const puntos = tramos.flatMap((t) => [t.entrada, t.salida]).filter(Boolean).map(minDe);
  const ini = Math.min(5 * 60, ...puntos);
  const fin = Math.max(21 * 60, ...puntos);
  const pos = (m) => `${((m - ini) / (fin - ini)) * 100}%`;
  const ancho = (a, b) => `${Math.max(1.2, ((b - a) / (fin - ini)) * 100)}%`;
  return (
    <div className="position-relative rounded-pill" style={{ height: 10, background: "#f1f5f9", minWidth: 160 }}>
      {tramos.map((t, i) => {
        const a = t.tipo === "ESTANCIA" ? t.entrada : t.salida;
        const b = t.tipo === "ESTANCIA" ? t.salida : t.entrada;
        if (!a && !b) return null;
        const ma = a ? minDe(a) : minDe(b) - 20;
        const mb = b ? minDe(b) : jornada.enCurso ? Math.min(fin, minDe(new Date().toISOString())) : ma + 20;
        const color = t.tipo !== "ESTANCIA" ? "#a78bfa" : t.estado === "COMPLETA" ? "#22c55e" : t.estado === "EN_CURSO" ? "#60a5fa" : "#f59e0b";
        return (
          <span
            key={i}
            className="position-absolute rounded-pill"
            style={{ left: pos(ma), width: ancho(ma, mb), top: 0, bottom: 0, background: color }}
            title={t.tipo === "ESTANCIA" ? `${t.finca.nombre}: ${hora(t.entrada)} – ${hora(t.salida)}` : `Tránsito ${t.desde.nombre} → ${t.hasta.nombre}`}
          />
        );
      })}
    </div>
  );
}

function Tramos({ tramos, colaborador, onMapa }) {
  return (
    <div className="d-flex flex-column py-1 ps-2" style={{ borderLeft: "2px solid #e2e8f0" }}>
      {tramos.map((t, i) =>
        t.tipo === "ESTANCIA" ? (
          <div key={i} className="d-flex align-items-center gap-2 flex-wrap py-1 position-relative">
            <span className="rounded-circle flex-shrink-0 position-absolute" style={{ left: -14, width: 10, height: 10, border: "2px solid #fff", backgroundColor: t.estado === "COMPLETA" ? "#16a34a" : t.estado === "EN_CURSO" ? "#3b82f6" : "#f59e0b" }} />
            <FiMapPin size={13} className="text-secondary" />
            <span className="fw-semibold">{t.finca.nombre}</span>
            {t.finca.tipo && t.finca.tipo !== "FINCA" && <EtiquetaLugar tipo={t.finca.tipo} />}
            <span className="text-secondary d-inline-flex align-items-center gap-1">
              <FiLogIn size={12} />
              <HoraMapa iso={t.entrada} gps={t.entradaGps} ubicacion={t.finca} titulo={`Entrada · ${t.finca.nombre}`} detalle={`${colaborador} · ${hora(t.entrada)}`} onMapa={onMapa} />
              <span className="mx-1">→</span>
              <FiLogOut size={12} />
              <HoraMapa iso={t.salida} gps={t.salidaGps} ubicacion={t.finca} titulo={`Salida · ${t.finca.nombre}`} detalle={`${colaborador} · ${hora(t.salida)}`} onMapa={onMapa} />
            </span>
            {t.minutos !== null && <span className="fw-semibold" style={{ color: "#0f172a" }}>{duracion(t.minutos)}</span>}
            {ESTADO[t.estado] && <Etiqueta tono={ESTADO[t.estado].tono}>{ESTADO[t.estado].texto}</Etiqueta>}
          </div>
        ) : (
          <div key={i} className="d-flex align-items-center gap-2 py-1 small" style={{ color: "#7c3aed" }}>
            <FiNavigation size={12} />
            {t.mismaFinca ? <span>Salió y volvió a {t.desde.nombre}</span> : <span>Tránsito {t.desde.nombre} → {t.hasta.nombre}</span>}
            <span className="fw-semibold">· {duracion(t.minutos)}</span>
          </div>
        ),
      )}
    </div>
  );
}

// Jornadas: por colaborador y día, cuánto estuvo en cada lugar (finca u oficina: ENTRADA → SALIDA) y cuánto tardó entre uno y otro.
// `modulo`: solo las jornadas de los colaboradores de ese módulo (Sanidad Vegetal → Colaboradores).
export default function JornadasAsistencia({ fincas, lugares = [], veTodo = true, modulo = null }) {
  const vacios = () => ({ ubicacion: "", search: "", alerta: "", desde: restarDias(hoyBogota(), 6), hasta: hoyBogota() });
  const [filtros, setFiltros] = useState(vacios);
  const [aplicados, setAplicados] = useState(filtros);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ items: [], meta: null });
  const [abiertas, setAbiertas] = useState(() => new Set());
  const [mapa, setMapa] = useState(null); // punto GPS que se muestra en el mapa
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState(null); // { colaborador, fecha, conEntrada, conSalida }
  const [recarga, setRecarga] = useState(0);
  const puedeManual = puedeMarcarManual();

  const qsDe = useCallback((f, page, limit) => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    const { ubicacion, ...resto } = f;
    for (const [k, v] of Object.entries({ ...resto, ...aParametros(ubicacion) })) if (v) qs.set(k, v);
    if (modulo) qs.set("modulo", modulo);
    return qs;
  }, [modulo]);

  useEffect(() => {
    let activo = true;
    apiFetch(`/asistencia/jornadas?${qsDe(aplicados, pagina, 50)}`)
      .then((d) => activo && (setDatos(d), setError("")))
      .catch((err) => activo && setError(err.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [aplicados, pagina, qsDe, recarga]);

  const cambiar = (campo, valor) => setFiltros((f) => ({ ...f, [campo]: valor }));
  // Filtra a medida que se escribe: espera a que deje de teclear para no consultar por cada letra.
  useEffect(() => {
    const t = setTimeout(() => {
      setAplicados((a) => {
        if (JSON.stringify(a) === JSON.stringify(filtros)) return a;
        setCargando(true);
        setPagina(1);
        setAbiertas(new Set());
        return { ...filtros };
      });
    }, 300);
    return () => clearTimeout(t);
  }, [filtros]);
  const alternar = (clave) =>
    setAbiertas((s) => {
      const n = new Set(s);
      if (n.has(clave)) n.delete(clave);
      else n.add(clave);
      return n;
    });

  async function exportar() {
    setExportando(true);
    try {
      const todas = [];
      for (let page = 1; ; page += 1) {
        const d = await apiFetch(`/asistencia/jornadas?${qsDe(aplicados, page, 200)}`);
        todas.push(...d.items);
        if (!d.meta || page >= d.meta.totalPages) break;
      }
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Jornadas");
      ws.columns = [
        { header: "Fecha", key: "fecha", width: 12 },
        { header: "Colaborador", key: "colaborador", width: 28 },
        { header: "Documento", key: "documento", width: 14 },
        { header: "Cargo", key: "cargo", width: 22 },
        { header: "Tramo", key: "tramo", width: 12 },
        { header: "Lugar", key: "lugar", width: 30 },
        { header: "Desde", key: "desde", width: 11 },
        { header: "Hasta", key: "hasta", width: 11 },
        { header: "Minutos", key: "minutos", width: 10 },
        { header: "Duración", key: "duracion", width: 14 },
        { header: "Estado", key: "estado", width: 12 },
      ];
      for (const j of todas) {
        for (const t of j.tramos) {
          const estancia = t.tipo === "ESTANCIA";
          ws.addRow({
            fecha: j.fecha,
            colaborador: j.colaborador.nombre,
            documento: j.colaborador.documento || "",
            cargo: j.colaborador.cargo || "",
            tramo: estancia ? "Estancia" : t.mismaFinca ? "Fuera" : "Tránsito",
            lugar: estancia ? t.finca.nombre : `${t.desde.nombre} → ${t.hasta.nombre}`,
            desde: hora(estancia ? t.entrada : t.salida),
            hasta: hora(estancia ? t.salida : t.entrada),
            minutos: t.minutos,
            duracion: duracion(t.minutos),
            estado: estancia ? ESTADO[t.estado]?.texto || "Completa" : "",
          });
        }
      }
      const cab = ws.getRow(1);
      cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF15803D" } };
      ws.views = [{ state: "frozen", ySplit: 1 }];
      const buffer = await wb.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `jornadas-${aplicados.desde}-a-${aplicados.hasta}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExportando(false);
    }
  }

  const { items, meta } = datos;
  const filtrosActivos = Boolean(filtros.ubicacion || filtros.search || filtros.alerta);

  return (
    <>
      <PanelFiltros hayFiltros={filtrosActivos} onLimpiar={() => setFiltros((f) => ({ ...f, ubicacion: "", search: "", alerta: "" }))}>
        {veTodo && (
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Colaborador</label>
            <div className="position-relative">
              <FiSearch className="position-absolute text-secondary" style={{ left: 9, top: 8 }} size={13} />
              <input type="search" className="form-control form-control-sm rounded-3 ps-4" placeholder="Nombre o identificación" value={filtros.search} onChange={(e) => cambiar("search", e.target.value)} />
            </div>
          </div>
        )}
        <div className="col-6 col-md">
          <label className="form-label small fw-medium mb-1">Finca u oficina</label>
          <SelectorUbicacion fincas={fincas} lugares={lugares} value={filtros.ubicacion} onChange={(v) => cambiar("ubicacion", v)} />
        </div>
        <div className="col-6 col-md">
          <label className="form-label small fw-medium mb-1">Alerta</label>
          <select className="form-select form-select-sm rounded-3" value={filtros.alerta} onChange={(e) => cambiar("alerta", e.target.value)}>
            <option value="">Todas</option>
            <option value="FUERA">Fuera del perímetro</option>
            <option value="SIN_GPS">Sin GPS</option>
          </select>
        </div>
        <div className="col-6 col-md">
          <label className="form-label small fw-medium mb-1">Desde</label>
          <input type="date" className="form-control form-control-sm rounded-3" value={filtros.desde} onChange={(e) => cambiar("desde", e.target.value)} />
        </div>
        <div className="col-6 col-md">
          <label className="form-label small fw-medium mb-1">Hasta</label>
          <input type="date" className="form-control form-control-sm rounded-3" value={filtros.hasta} onChange={(e) => cambiar("hasta", e.target.value)} />
        </div>
        <div className="col-12 col-md-auto d-flex justify-content-end">
          <button type="button" className="btn btn-outline-success btn-sm rounded-1 d-flex align-items-center gap-2" disabled={exportando || !items.length} onClick={exportar}>
            <FiDownload /> {exportando ? "Generando..." : "Excel"}
          </button>
        </div>
      </PanelFiltros>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <Tarjeta
        titulo={meta ? `${meta.total} jornada(s)` : "Jornadas"}
        acciones={
          <div className="d-flex align-items-center gap-3 text-secondary" style={{ fontSize: "0.7rem" }}>
            {[["#22c55e", "En el sitio"], ["#a78bfa", "Tránsito"], ["#f59e0b", "Incompleta"], ["#60a5fa", "En curso"]].map(([c, t]) => (
              <span key={t} className="d-inline-flex align-items-center gap-1">
                <span className="rounded-pill" style={{ width: 14, height: 6, background: c }} />
                {t}
              </span>
            ))}
          </div>
        }
      >
        {cargando ? (
          <Cargando texto="Cargando jornadas..." />
        ) : items.length === 0 ? (
          <Vacio icono={FiCalendar} texto="No hay jornadas para estos filtros." />
        ) : (
          <div className="table-responsive">
            <table className={CLASE_TABLA} style={ESTILO_TABLA}>
              <thead>
                <tr>
                  <th style={{ width: 28 }} />
                  <th>Colaborador</th>
                  <th>Fecha</th>
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th style={{ minWidth: 180 }}>Día</th>
                  <th className="text-end">En sitio</th>
                  <th className="text-end pe-3">Tránsito</th>
                </tr>
              </thead>
              <tbody>
                {items.map((j) => {
                  const clave = `${j.colaborador.uuid}|${j.fecha}`;
                  const abierta = abiertas.has(clave);
                  return (
                    <Fragment key={clave}>
                      <tr role="button" onClick={() => alternar(clave)} style={abierta ? { background: "#f8fafc" } : undefined}>
                        <td className="text-secondary text-center">{abierta ? <FiChevronDown /> : <FiChevronRight />}</td>
                        <td style={{ maxWidth: 280 }}>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <Persona nombre={j.colaborador.nombre} detalle={j.colaborador.cargo} />
                            {j.enCurso && <Etiqueta tono="azul">En curso</Etiqueta>}
                            {j.novedad && <EtiquetaNovedad tipo={j.novedad} />}
                            {j.incompleta && !j.novedad && !j.enCurso && <Etiqueta tono="ambar" icono={FiAlertCircle} title="Falta una entrada o una salida">Incompleta</Etiqueta>}
                          </div>
                        </td>
                        <td className="text-nowrap text-capitalize">{fechaCorta(j.fecha)}</td>
                        <td className="text-nowrap">
                          <HoraMapa iso={j.primeraEntrada} gps={j.primeraEntradaGps} ubicacion={j.primeraEntradaLugar} titulo={`Entrada · ${j.primeraEntradaLugar?.nombre || ""}`} detalle={`${j.colaborador.nombre} · ${fechaCorta(j.fecha)} ${hora(j.primeraEntrada)}`} onMapa={setMapa} />
                          <MarcaManual manual={j.primeraEntradaManual} />
                        </td>
                        <td className="text-nowrap">
                          <HoraMapa iso={j.ultimaSalida} gps={j.ultimaSalidaGps} ubicacion={j.ultimaSalidaLugar} titulo={`Salida · ${j.ultimaSalidaLugar?.nombre || ""}`} detalle={`${j.colaborador.nombre} · ${fechaCorta(j.fecha)} ${hora(j.ultimaSalida)}`} onMapa={setMapa} />
                          <MarcaManual manual={j.ultimaSalidaManual} />
                          {puedeManual && j.incompleta && !j.enCurso && (
                            <button type="button" className="btn btn-sm btn-outline-secondary rounded-1 py-0 px-2 ms-2" style={{ fontSize: "0.7rem" }} title="Ingresar a mano la marcación que falta" onClick={() => setManual({ colaborador: j.colaborador, fecha: j.fecha, conEntrada: Boolean(j.primeraEntrada), conSalida: Boolean(j.ultimaSalida) })}>
                              Completar
                            </button>
                          )}
                        </td>
                        <td>{j.tramos?.length ? <LineaDia jornada={j} /> : <span className="text-secondary">—</span>}</td>
                        <td className="text-end text-nowrap fw-semibold" style={{ color: "#0f172a" }}>{j.minutosEnFincas ? duracion(j.minutosEnFincas) : "—"}</td>
                        <td className="text-end text-nowrap pe-3" style={{ color: j.minutosTransito ? "#7c3aed" : "#94a3b8" }}>
                          {j.minutosTransito ? duracion(j.minutosTransito) : "—"}
                        </td>
                      </tr>
                      {abierta && (
                        <tr style={{ background: "#f8fafc" }}>
                          <td />
                          <td colSpan={7} className="pb-3">
                            {j.tramos?.length ? <Tramos tramos={j.tramos} colaborador={j.colaborador.nombre} onMapa={setMapa} /> : <span className="text-secondary small">Sin marcaciones este día.</span>}
                            {j.minutosFuera > 0 && <div className="small text-secondary mt-1">Fuera del lugar (salió y volvió): {duracion(j.minutosFuera)}</div>}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion meta={meta} pagina={pagina} setPagina={(f) => (setCargando(true), setPagina(f))} />
      </Tarjeta>
      {manual && (
        <MarcacionManualModal
          {...manual}
          onClose={(ok) => {
            setManual(null);
            if (ok) setRecarga((n) => n + 1);
          }}
        />
      )}
      {mapa && <MapaUbicacionModal punto={mapa} onClose={() => setMapa(null)} />}
    </>
  );
}
