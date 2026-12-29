"use client";

import { useCallback, useEffect, useState } from "react";
import { FiCalendar, FiChevronLeft, FiChevronRight, FiCoffee, FiDownload, FiEdit2, FiList, FiPaperclip, FiPlus, FiSave, FiSearch, FiTrash2, FiX } from "react-icons/fi";
import { CLASE_TABLA, ESTILO_TABLA, Paginacion, Persona, Vacio } from "./ui";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import { ElegirSoportes, ListaSoportes, subirSoportes, verSoporte } from "./SoportesNovedad";

export const TIPOS_NOVEDAD = {
  VACACIONES: { nombre: "Vacaciones", estilo: { backgroundColor: "#dbeafe", color: "#1d4ed8" } },
  COMPENSATORIO_GANADO: { nombre: "Compensatorio ganado", estilo: { backgroundColor: "#dcfce7", color: "#166534" } },
  COMPENSATORIO_TOMADO: { nombre: "Compensatorio tomado", estilo: { backgroundColor: "#ede9fe", color: "#6d28d9" } },
  INCAPACIDAD: { nombre: "Incapacidad", estilo: { backgroundColor: "#fee2e2", color: "#b91c1c" } },
  PERMISO_REMUNERADO: { nombre: "Permiso remunerado", estilo: { backgroundColor: "#fef3c7", color: "#b45309" } },
  PERMISO_NO_REMUNERADO: { nombre: "Permiso no remunerado", estilo: { backgroundColor: "#fef3c7", color: "#92400e" } },
  LICENCIA: { nombre: "Licencia", estilo: { backgroundColor: "#e0f2fe", color: "#0369a1" } },
  CALAMIDAD: { nombre: "Calamidad", estilo: { backgroundColor: "#f3f4f6", color: "#374151" } },
  // Vacaciones pagadas en dinero: descuenta días del saldo de vacaciones (no es una ausencia).
  COMPENSACION_VACACIONES: { nombre: "Compensación de vacaciones (pago)", estilo: { backgroundColor: "#cffafe", color: "#0e7490" } },
};
const COMPENSATORIO = ["COMPENSATORIO_GANADO", "COMPENSATORIO_TOMADO"];

export function EtiquetaNovedad({ tipo }) {
  const t = TIPOS_NOVEDAD[tipo];
  if (!t) return null;
  return (
    <span className="badge rounded-pill fw-medium" style={t.estilo}>
      {t.nombre}
    </span>
  );
}

const FILTROS_VACIOS = { search: "", tipo: "", desde: "", hasta: "" };
const FORM_VACIO = { colaboradorUuid: "", tipo: "VACACIONES", fechaDesde: "", fechaHasta: "", horas: "", dias: "", referencia: "", observaciones: "" };
const fecha = (f) => (f ? new Date(`${f}T12:00:00Z`).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "—");

const MESES_NOV = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

// Calendario del mes: cada día muestra quién tiene novedad (vacaciones, incapacidad, permiso...). Clic en una novedad para editarla.
function CalendarioNovedades({ filtros, modulo, recarga, onEditar }) {
  const [mes, setMes] = useState(() => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 7));
  const [hoy] = useState(() => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10));
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [anio, m] = mes.split("-").map(Number);
  const desde = `${mes}-01`;
  const hasta = new Date(Date.UTC(anio, m, 0)).toISOString().slice(0, 10);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const todos = [];
        for (let page = 1; page <= 10; page += 1) {
          const p = new URLSearchParams({ page: String(page), limit: "200", desde, hasta });
          if (filtros.search) p.set("search", filtros.search);
          if (filtros.tipo) p.set("tipo", filtros.tipo);
          if (modulo) p.set("modulo", modulo);
          const d = await apiFetch(`/asistencia/novedades?${p}`);
          todos.push(...(d.items || []));
          if (!d.meta || page >= d.meta.totalPages) break;
        }
        if (activo) (setItems(todos), setError(""));
      } catch (err) {
        if (activo) setError(err.message);
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, [desde, hasta, filtros.search, filtros.tipo, modulo, recarga]);

  const mover = (n) => {
    const d = new Date(Date.UTC(anio, m - 1 + n, 1));
    setCargando(true);
    setMes(d.toISOString().slice(0, 7));
  };
  const primero = new Date(`${desde}T12:00:00Z`).getUTCDay(); // 0 = domingo
  const desfase = (primero + 6) % 7; // semana de lunes a domingo
  const diasMes = Number(hasta.slice(8, 10));
  const celdas = [...Array(desfase).fill(null), ...Array.from({ length: diasMes }, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`)];
  while (celdas.length % 7) celdas.push(null);
  const delDia = (f) => items.filter((n) => n.tipo !== "COMPENSACION_VACACIONES" && n.fechaDesde <= f && (n.fechaHasta || n.fechaDesde) >= f);
  const personas = new Set(items.map((n) => n.colaborador?.uuid)).size;

  return (
    <div className="bg-white rounded-4 overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 px-3 py-2 border-bottom" style={{ background: "#f8fafc" }}>
        <div className="d-flex align-items-center gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary rounded-1 d-flex p-1" onClick={() => mover(-1)} aria-label="Mes anterior">
            <FiChevronLeft />
          </button>
          <span className="fw-bold" style={{ minWidth: 130, textAlign: "center", color: "#0f172a" }}>
            {MESES_NOV[m - 1]} {anio}
          </span>
          <button type="button" className="btn btn-sm btn-outline-secondary rounded-1 d-flex p-1" onClick={() => mover(1)} aria-label="Mes siguiente">
            <FiChevronRight />
          </button>
        </div>
        <span className="text-secondary small">{cargando ? "Cargando..." : `${items.length} novedad(es) · ${personas} colaborador(es)`}</span>
      </div>
      {error && <div className="alert alert-danger py-2 small m-2">{error}</div>}
      <div className="d-grid" style={{ gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
          <div key={d} className="text-center text-secondary fw-semibold py-1 border-bottom" style={{ fontSize: "0.7rem", textTransform: "uppercase" }}>
            {d}
          </div>
        ))}
        {celdas.map((f, i) => {
          const lista = f ? delDia(f) : [];
          const domingo = i % 7 === 6;
          return (
            <div
              key={i}
              className="border-bottom border-end p-1"
              style={{ minHeight: 92, background: !f ? "#f8fafc" : domingo || esFestivoLocal(f) ? "#fafafa" : "#fff", opacity: cargando ? 0.5 : 1 }}
            >
              {f && (
                <>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span
                      className={`fw-semibold d-inline-flex align-items-center justify-content-center ${f === hoy ? "rounded-circle text-white" : ""}`}
                      style={{ fontSize: "0.72rem", width: 20, height: 20, background: f === hoy ? "#16a34a" : undefined, color: f === hoy ? undefined : domingo ? "#b91c1c" : "#334155" }}
                    >
                      {Number(f.slice(8, 10))}
                    </span>
                    {lista.length > 0 && <span className="text-secondary" style={{ fontSize: "0.65rem" }}>{lista.length}</span>}
                  </div>
                  <div className="d-flex flex-column gap-1">
                    {lista.slice(0, 3).map((n) => {
                      const t = TIPOS_NOVEDAD[n.tipo];
                      return (
                        <button
                          key={n.uuid}
                          type="button"
                          className="btn p-0 px-1 border-0 text-start text-truncate rounded-1"
                          style={{ ...t?.estilo, fontSize: "0.65rem", lineHeight: 1.5 }}
                          title={`${n.colaborador?.nombre} · ${t?.nombre} · ${fecha(n.fechaDesde)} a ${fecha(n.fechaHasta)}`}
                          onClick={() => onEditar?.(n)}
                        >
                          {n.colaborador?.nombre}
                        </button>
                      );
                    })}
                    {lista.length > 3 && (
                      <span className="text-secondary" style={{ fontSize: "0.65rem" }} title={lista.slice(3).map((n) => `${n.colaborador?.nombre} · ${TIPOS_NOVEDAD[n.tipo]?.nombre}`).join("\n")}>
                        +{lista.length - 3} más
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="d-flex flex-wrap gap-2 px-3 py-2">
        {Object.entries(TIPOS_NOVEDAD)
          .filter(([k]) => k !== "COMPENSACION_VACACIONES" && k !== "COMPENSATORIO_GANADO")
          .map(([k, t]) => (
            <span key={k} className="d-inline-flex align-items-center gap-1 text-secondary" style={{ fontSize: "0.68rem" }}>
              <span className="rounded-1" style={{ width: 10, height: 10, background: t.estilo.backgroundColor, border: `1px solid ${t.estilo.color}` }} />
              {t.nombre}
            </span>
          ))}
      </div>
    </div>
  );
}

// Festivos fijos más comunes, solo para sombrear el calendario (el cálculo oficial está en el servidor).
const esFestivoLocal = (f) => ["01-01", "05-01", "07-20", "08-07", "12-08", "12-25"].includes(f.slice(5));

// Novedades de asistencia: vacaciones, compensatorios (en horas), incapacidades, permisos y licencias. `modulo`: solo los
// colaboradores de ese módulo.
export default function NovedadesAsistencia({ modulo = null, vistaFija = null }) {
  const puedeGestionar = hasPermission("asistencia.novedades.gestionar");
  const [vistaInterna, setVista] = useState("registro"); // registro | saldos
  const vista = vistaFija || vistaInterna; // `vistaFija`: la pestaña de la página elige si se ve el registro o los saldos
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [aplicados, setAplicados] = useState(FILTROS_VACIOS);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ items: [], meta: null });
  const [saldos, setSaldos] = useState([]);
  const [horasJornada, setHorasJornada] = useState(8);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null | { ...FORM_VACIO, uuid? }
  const [colaboradores, setColaboradores] = useState([]);
  const [saldoActual, setSaldoActual] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState("");
  const [archivos, setArchivos] = useState([]); // soportes nuevos por subir al guardar
  const [modo, setModo] = useState("lista"); // lista | calendario (en el registro)

  // Filtra a medida que se escribe.
  useEffect(() => {
    const t = setTimeout(() => {
      setAplicados((a) => {
        if (JSON.stringify(a) === JSON.stringify(filtros)) return a;
        setPagina(1);
        return filtros;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [filtros]);

  const qs = useCallback(
    (extra = {}) => {
      const p = new URLSearchParams({ page: String(pagina), limit: "50", ...extra });
      for (const [k, v] of Object.entries(aplicados)) if (v) p.set(k, v);
      if (modulo) p.set("modulo", modulo);
      return p;
    },
    [aplicados, pagina, modulo],
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");
    try {
      if (vista === "registro") {
        const d = await apiFetch(`/asistencia/novedades?${qs()}`);
        setDatos(d);
        setHorasJornada(d.horasJornada || 8);
      } else {
        const p = new URLSearchParams();
        if (aplicados.search) p.set("search", aplicados.search);
        if (modulo) p.set("modulo", modulo);
        const d = await apiFetch(`/asistencia/novedades/saldos?${p}`);
        setSaldos(d.items || []);
        setHorasJornada(d.horasJornada || 8);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, [vista, qs, aplicados.search, modulo]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    if (!form || colaboradores.length) return;
    apiFetch("/asistencia/novedades/colaboradores")
      .then(setColaboradores)
      .catch((err) => setErrorForm(err.message));
  }, [form, colaboradores.length]);

  // Saldo del colaborador elegido: horas de compensatorio, días de vacaciones disponibles y días hábiles del rango.
  useEffect(() => {
    if (!form?.colaboradorUuid || !["COMPENSATORIO_TOMADO", "VACACIONES", "COMPENSACION_VACACIONES"].includes(form.tipo)) {
      setSaldoActual(null);
      return;
    }
    const p = new URLSearchParams();
    if (form.fechaDesde) p.set("desde", form.fechaDesde);
    if (form.fechaDesde) p.set("hasta", form.fechaHasta || form.fechaDesde);
    if (form.uuid) p.set("excluirUuid", form.uuid);
    apiFetch(`/asistencia/novedades/saldo/${form.colaboradorUuid}?${p}`)
      .then(setSaldoActual)
      .catch(() => setSaldoActual(null));
  }, [form?.colaboradorUuid, form?.tipo, form?.fechaDesde, form?.fechaHasta, form?.uuid]);

  const campo = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const filtrar = (k, v) => setFiltros((f) => ({ ...f, [k]: v }));

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setErrorForm("");
    try {
      const esComp = COMPENSATORIO.includes(form.tipo);
      const body = {
        tipo: form.tipo,
        fechaDesde: form.fechaDesde,
        fechaHasta: form.tipo === "COMPENSACION_VACACIONES" ? form.fechaDesde : form.fechaHasta || form.fechaDesde,
        horas: esComp ? Number(String(form.horas).replace(",", ".")) : null,
        dias: form.tipo === "COMPENSACION_VACACIONES" ? Number(String(form.dias).replace(",", ".")) : null,
        referencia: form.referencia || null,
        observaciones: form.observaciones || null,
      };
      const guardada = form.uuid
        ? await apiFetch(`/asistencia/novedades/${form.uuid}`, { method: "PUT", body: JSON.stringify(body) })
        : await apiFetch("/asistencia/novedades", { method: "POST", body: JSON.stringify({ ...body, colaboradorUuid: form.colaboradorUuid }) });
      if (archivos.length) {
        try {
          await subirSoportes(guardada?.uuid || form.uuid, archivos);
        } catch (err) {
          // La novedad ya quedó guardada: se avisa y se deja el formulario abierto para reintentar el soporte.
          setForm({ ...form, uuid: guardada?.uuid || form.uuid, soportes: guardada?.soportes || form.soportes });
          setErrorForm(`La novedad se guardó, pero el soporte no se pudo subir: ${err.message}`);
          cargar();
          return;
        }
      }
      setArchivos([]);
      setForm(null);
      cargar();
    } catch (err) {
      setErrorForm(err.message);
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(n) {
    if (!confirm(`¿Eliminar la novedad de ${n.colaborador?.nombre} (${TIPOS_NOVEDAD[n.tipo]?.nombre})?`)) return;
    try {
      await apiFetch(`/asistencia/novedades/${n.uuid}`, { method: "DELETE" });
      cargar();
    } catch (err) {
      alert(err.message);
    }
  }

  async function exportarSaldos() {
    const ExcelJS = (await import("exceljs")).default;
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet("Saldos");
    hoja.columns = [
      { header: "Colaborador", key: "nombre", width: 32 },
      { header: "Identificación", key: "documento", width: 16 },
      { header: "Cargo", key: "cargo", width: 22 },
      { header: "Fecha de ingreso", key: "ingreso", width: 16 },
      { header: "Vacaciones causadas (días)", key: "vCausadas", width: 22 },
      { header: "Vacaciones tomadas (días)", key: "vTomadas", width: 22 },
      { header: "Vacaciones disponibles (días)", key: "vDisponibles", width: 24 },
      { header: "Vacaciones vencidas (días)", key: "vVencidas", width: 22 },
      { header: "Vacaciones en curso (días)", key: "vEnCurso", width: 22 },
      { header: "Horas ganadas", key: "ganadas", width: 14 },
      { header: "Horas tomadas", key: "tomadas", width: 14 },
      { header: "Saldo (h)", key: "saldo", width: 12 },
      { header: `Saldo (días de ${horasJornada} h)`, key: "saldoDias", width: 18 },
    ];
    hoja.getRow(1).font = { bold: true };
    for (const s of saldos)
      hoja.addRow({
        ...s,
        nombre: s.colaborador.nombre,
        documento: s.colaborador.documento || "",
        cargo: s.colaborador.cargo || "",
        ingreso: s.vacaciones?.ingreso || "",
        vCausadas: s.vacaciones?.causadas ?? "",
        vTomadas: s.vacaciones?.tomadas ?? "",
        vDisponibles: s.vacaciones?.disponibles ?? "",
        vVencidas: s.vacaciones?.vencidas ?? "",
        vEnCurso: s.vacaciones?.enCurso ?? "",
      });
    const blob = new Blob([await libro.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "saldos-vacaciones-compensatorio.xlsx";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const items = datos.items || [];
  const meta = datos.meta;
  const esComp = form && COMPENSATORIO.includes(form.tipo);

  return (
    <>
      <div className="bg-white rounded-4 p-3 mb-3" style={{ border: "1px solid #e2e8f0" }}>
        <div className="row g-2 align-items-end">
          {!vistaFija && (
            <div className="col-12 col-md-auto">
              <label className="form-label small fw-medium mb-1">Ver</label>
              <div className="btn-group btn-group-sm d-flex">
                <button type="button" className={`btn ${vista === "registro" ? "btn-brand" : "btn-outline-secondary"}`} onClick={() => setVista("registro")}>
                  Registro
                </button>
                <button type="button" className={`btn ${vista === "saldos" ? "btn-brand" : "btn-outline-secondary"}`} onClick={() => setVista("saldos")}>
                  Saldos
                </button>
              </div>
            </div>
          )}
          <div className="col-12 col-md">
            <label className="form-label small fw-medium mb-1">Colaborador</label>
            <div className="position-relative">
              <FiSearch className="position-absolute text-secondary" style={{ left: 9, top: 8 }} size={13} />
              <input type="search" className="form-control form-control-sm rounded-3 ps-4" placeholder="Nombre o identificación" value={filtros.search} onChange={(e) => filtrar("search", e.target.value)} />
            </div>
          </div>
          {vista === "registro" && (
            <>
              <div className="col-12 col-md">
                <label className="form-label small fw-medium mb-1">Tipo</label>
                <select className="form-select form-select-sm rounded-3" value={filtros.tipo} onChange={(e) => filtrar("tipo", e.target.value)}>
                  <option value="">Todos los tipos</option>
                  {Object.entries(TIPOS_NOVEDAD).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              </div>
              {modo === "lista" && (
                <>
                  <div className="col-6 col-md">
                    <label className="form-label small fw-medium mb-1">Desde</label>
                    <input type="date" className="form-control form-control-sm rounded-3" value={filtros.desde} onChange={(e) => filtrar("desde", e.target.value)} />
                  </div>
                  <div className="col-6 col-md">
                    <label className="form-label small fw-medium mb-1">Hasta</label>
                    <input type="date" className="form-control form-control-sm rounded-3" value={filtros.hasta} onChange={(e) => filtrar("hasta", e.target.value)} />
                  </div>
                </>
              )}
              <div className="col-auto">
                <div className="btn-group btn-group-sm" role="group" aria-label="Forma de ver">
                  <button type="button" className={`btn d-flex align-items-center gap-1 ${modo === "lista" ? "btn-secondary" : "btn-outline-secondary"}`} onClick={() => setModo("lista")}>
                    <FiList /> Lista
                  </button>
                  <button type="button" className={`btn d-flex align-items-center gap-1 ${modo === "calendario" ? "btn-secondary" : "btn-outline-secondary"}`} onClick={() => setModo("calendario")}>
                    <FiCalendar /> Calendario
                  </button>
                </div>
              </div>
            </>
          )}
          <div className="col-auto ms-auto d-flex gap-2">
            {vista === "saldos" && (
              <button type="button" className="btn btn-outline-success btn-sm rounded-1 d-flex align-items-center gap-2" disabled={!saldos.length} onClick={exportarSaldos}>
                <FiDownload /> Excel
              </button>
            )}
            {puedeGestionar && (
              <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => (setErrorForm(""), setForm({ ...FORM_VACIO }))}>
                <FiPlus /> Nueva novedad
              </button>
            )}
          </div>
        </div>
        {Object.values(filtros).some(Boolean) && (
          <button type="button" className="btn btn-link btn-sm p-0 mt-2 text-decoration-none" onClick={() => setFiltros(FILTROS_VACIOS)}>
            Quitar filtros
          </button>
        )}
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {vista === "registro" && modo === "calendario" ? (
        <CalendarioNovedades
          filtros={aplicados}
          modulo={modulo}
          recarga={datos}
          onEditar={puedeGestionar ? (n) => (setErrorForm(""), setForm({ ...FORM_VACIO, ...n, colaboradorUuid: n.colaborador?.uuid, horas: n.horas ?? "", dias: n.diasCompensados ?? "", referencia: n.referencia || "", observaciones: n.observaciones || "" })) : null}
        />
      ) : (
      <div className="bg-white rounded-4 overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
        <div className="table-responsive">
          {vista === "registro" ? (
            <table className={CLASE_TABLA} style={ESTILO_TABLA}>
              <thead>
                <tr>
                  <th className="ps-3">Colaborador</th>
                  <th>Tipo</th>
                  <th className="text-center">Desde</th>
                  <th className="text-center">Hasta</th>
                  <th className="text-center">Días / Horas</th>
                  <th>Referencia</th>
                  <th>Observaciones</th>
                  {puedeGestionar && <th className="text-end">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={8} className="text-center text-secondary py-4">
                      Cargando...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <Vacio icono={FiCoffee} texto="No hay novedades para estos filtros." />
                    </td>
                  </tr>
                ) : (
                  items.map((n) => (
                    <tr key={n.uuid}>
                      <td className="ps-3" style={{ maxWidth: 260 }}>
                        <Persona nombre={n.colaborador?.nombre} detalle={n.colaborador?.cargo} />
                      </td>
                      <td>
                        <EtiquetaNovedad tipo={n.tipo} />
                      </td>
                      <td className="text-center text-nowrap">{fecha(n.fechaDesde)}</td>
                      <td className="text-center text-nowrap">{fecha(n.fechaHasta)}</td>
                      <td className="text-center text-nowrap fw-semibold">
                        {n.tipo === "COMPENSACION_VACACIONES"
                          ? `${n.diasCompensados} días pagados`
                          : n.horas !== null
                          ? `${n.tipo === "COMPENSATORIO_TOMADO" ? "−" : "+"}${n.horas} h`
                          : n.diasHabiles !== null && n.diasHabiles !== undefined
                            ? `${n.diasHabiles} hábiles`
                            : `${n.dias} ${n.dias === 1 ? "día" : "días"}`}
                      </td>
                      <td className="text-secondary">{n.referencia || "—"}</td>
                      <td className="text-secondary" style={{ maxWidth: 260 }}>
                        {n.observaciones || "—"}
                        {n.soportes?.length > 0 && (
                          <div>
                            {n.soportes.map((s) => (
                              <button key={s.uuid} type="button" className="btn btn-link btn-sm p-0 me-2 d-inline-flex align-items-center gap-1" title={s.nombre || "Soporte"} onClick={() => verSoporte(s).catch((e) => setError(e.message))}>
                                <FiPaperclip /> Soporte
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                      {puedeGestionar && (
                        <td className="text-end text-nowrap">
                          <button
                            type="button"
                            className="btn btn-sm btn-link text-secondary p-1 d-inline-flex"
                            title="Editar"
                            onClick={() => (setErrorForm(""), setForm({ ...FORM_VACIO, ...n, colaboradorUuid: n.colaborador?.uuid, horas: n.horas ?? "", dias: n.diasCompensados ?? "", referencia: n.referencia || "", observaciones: n.observaciones || "" }))}
                          >
                            <FiEdit2 />
                          </button>
                          <button type="button" className="btn btn-sm btn-link text-danger p-1 d-inline-flex" title="Eliminar" onClick={() => eliminar(n)}>
                            <FiTrash2 />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className={CLASE_TABLA} style={ESTILO_TABLA}>
              <thead>
                <tr>
                  <th className="ps-3" rowSpan={2} colSpan={2}>Colaborador</th>
                  <th className="text-center border-start" colSpan={6}>Vacaciones (días hábiles)</th>
                  <th className="text-center border-start" colSpan={3}>Compensatorio (horas)</th>
                </tr>
                <tr>
                  <th className="text-center border-start">Ingreso</th>
                  <th className="text-center">Causadas</th>
                  <th className="text-center">Tomadas</th>
                  <th className="text-center">Disponibles</th>
                  <th className="text-center" title="De años ya cumplidos desde el ingreso">Vencidas</th>
                  <th className="text-center" title="Del año en curso; se vencen al cumplir el siguiente año">En curso</th>
                  <th className="text-center border-start">Ganadas</th>
                  <th className="text-center">Tomadas</th>
                  <th className="text-center">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={11} className="text-center text-secondary py-4">
                      Cargando...
                    </td>
                  </tr>
                ) : saldos.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="text-center text-secondary py-4">
                      No hay colaboradores para estos filtros.
                    </td>
                  </tr>
                ) : (
                  saldos.map((s) => (
                    <tr key={s.colaborador.uuid}>
                      <td className="ps-3" colSpan={2} style={{ maxWidth: 260 }}>
                        <Persona nombre={s.colaborador.nombre} detalle={s.colaborador.cargo} />
                      </td>
                      {s.vacaciones ? (
                        <>
                          <td className="text-center border-start text-nowrap">{fecha(s.vacaciones.ingreso)}</td>
                          <td className="text-center">{s.vacaciones.causadas}</td>
                          <td className="text-center">{s.vacaciones.tomadas}</td>
                          <td className="text-center fw-semibold" style={{ color: s.vacaciones.disponibles < 0 ? "#b91c1c" : "#166534" }}>
                            {s.vacaciones.disponibles}
                          </td>
                          <td className="text-center fw-semibold" style={{ color: s.vacaciones.vencidas > 0 ? "#b91c1c" : undefined }}>
                            {s.vacaciones.vencidas || ""}
                          </td>
                          <td className="text-center">{s.vacaciones.enCurso || ""}</td>
                        </>
                      ) : (
                        <td colSpan={6} className="text-center text-secondary border-start">
                          Sin fecha de ingreso
                        </td>
                      )}
                      <td className="text-center border-start">{s.ganadas ? `${s.ganadas} h` : "—"}</td>
                      <td className="text-center">{s.tomadas ? `${s.tomadas} h` : "—"}</td>
                      <td className="text-center fw-semibold" style={{ color: s.saldo > 0 ? "#166534" : undefined }}>
                        {s.saldo ? (
                          <>
                            {s.saldo} h <span className="text-secondary fw-normal">({s.saldoDias} días)</span>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
        {vista === "registro" && <Paginacion meta={meta} pagina={pagina} setPagina={setPagina} />}
      </div>
      )}

      {form && (
        <ModalShell title={form.uuid ? "Editar novedad" : "Nueva novedad"} onClose={() => setForm(null)}>
          <form onSubmit={guardar} className="row g-2">
            {errorForm && (
              <div className="col-12">
                <div className="alert alert-danger py-2 small mb-0">{errorForm}</div>
              </div>
            )}
            <div className="col-12">
              <label className="form-label small fw-medium">Colaborador</label>
              {form.uuid ? (
                <input className="form-control form-control-sm rounded-3" value={form.colaborador?.nombre || ""} disabled />
              ) : (
                <>
                  <input
                    list="novedad-colaboradores"
                    className="form-control form-control-sm rounded-3"
                    placeholder="Escribe el nombre o la identificación"
                    required
                    onChange={(e) => campo("colaboradorUuid", colaboradores.find((c) => `${c.nombre}${c.documento ? ` · ${c.documento}` : ""}` === e.target.value)?.uuid || "")}
                  />
                  <datalist id="novedad-colaboradores">
                    {colaboradores.map((c) => (
                      <option key={c.uuid} value={`${c.nombre}${c.documento ? ` · ${c.documento}` : ""}`} />
                    ))}
                  </datalist>
                </>
              )}
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium">Tipo</label>
              <select className="form-select form-select-sm rounded-3" value={form.tipo} onChange={(e) => campo("tipo", e.target.value)}>
                {Object.entries(TIPOS_NOVEDAD).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6">
              <label className="form-label small fw-medium">
                {form.tipo === "COMPENSATORIO_GANADO" ? "Día trabajado (desde)" : form.tipo === "COMPENSACION_VACACIONES" ? "Fecha de pago" : "Desde"}
              </label>
              <input type="date" required className="form-control form-control-sm rounded-3" value={form.fechaDesde} onChange={(e) => campo("fechaDesde", e.target.value)} />
            </div>
            {form.tipo === "COMPENSACION_VACACIONES" ? (
              <div className="col-6">
                <label className="form-label small fw-medium">Días compensados (hábiles)</label>
                <input type="number" min="0.5" step="0.5" required className="form-control form-control-sm rounded-3" value={form.dias} onChange={(e) => campo("dias", e.target.value)} />
              </div>
            ) : (
              <div className="col-6">
                <label className="form-label small fw-medium">Hasta</label>
                <input type="date" className="form-control form-control-sm rounded-3" value={form.fechaHasta} min={form.fechaDesde || undefined} onChange={(e) => campo("fechaHasta", e.target.value)} />
              </div>
            )}
            {form.tipo === "COMPENSACION_VACACIONES" && (
              <div className="col-12 small">
                <div className="text-secondary">Vacaciones pagadas en dinero: se descuentan del saldo de vacaciones, no es una ausencia.</div>
                {saldoActual?.vacaciones ? (
                  <div style={{ color: saldoActual.vacaciones.disponibles - (Number(form.dias) || 0) < 0 ? "#b91c1c" : "#166534" }}>
                    Disponibles: {saldoActual.vacaciones.disponibles} días
                    {Number(form.dias) ? ` · quedarían ${Math.round((saldoActual.vacaciones.disponibles - Number(form.dias)) * 100) / 100}` : ""}
                  </div>
                ) : saldoActual ? (
                  <div className="text-secondary">El colaborador no tiene fecha de ingreso: no se puede calcular su saldo.</div>
                ) : null}
              </div>
            )}
            {esComp && (
              <div className="col-12">
                <label className="form-label small fw-medium">Horas</label>
                <div className="d-flex gap-2 align-items-center">
                  <input type="number" min="0.5" step="0.5" required className="form-control form-control-sm rounded-3" style={{ maxWidth: 140 }} value={form.horas} onChange={(e) => campo("horas", e.target.value)} />
                  <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none" onClick={() => campo("horas", String(horasJornada))}>
                    Un día ({horasJornada} h)
                  </button>
                </div>
                {form.tipo === "COMPENSATORIO_TOMADO" && saldoActual && (
                  <div className="small mt-1" style={{ color: saldoActual.saldo > 0 ? "#166534" : "#b91c1c" }}>
                    Saldo disponible: {saldoActual.saldo} h
                  </div>
                )}
              </div>
            )}
            {form.tipo === "VACACIONES" && saldoActual && (
              <div className="col-12 small">
                {saldoActual.diasHabiles !== null && (
                  <div>
                    Días hábiles en el rango: <strong>{saldoActual.diasHabiles}</strong> (lunes a viernes, sin festivos)
                  </div>
                )}
                {saldoActual.vacaciones ? (
                  <div style={{ color: saldoActual.vacaciones.disponibles - (saldoActual.diasHabiles || 0) < 0 ? "#b91c1c" : "#166534" }}>
                    Disponibles: {saldoActual.vacaciones.disponibles} días
                    {saldoActual.diasHabiles ? ` · quedarían ${Math.round((saldoActual.vacaciones.disponibles - saldoActual.diasHabiles) * 100) / 100}` : ""}
                  </div>
                ) : (
                  <div className="text-secondary">El colaborador no tiene fecha de ingreso: no se puede calcular su saldo.</div>
                )}
              </div>
            )}
            <div className="col-12">
              <label className="form-label small fw-medium">Referencia (opcional)</label>
              <input className="form-control form-control-sm rounded-3" maxLength={100} placeholder={form.tipo === "INCAPACIDAD" ? "Número de la incapacidad" : ""} value={form.referencia} onChange={(e) => campo("referencia", e.target.value)} />
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium">Observaciones (opcional)</label>
              <textarea className="form-control form-control-sm rounded-3" rows={2} maxLength={1000} value={form.observaciones} onChange={(e) => campo("observaciones", e.target.value)} />
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium">Soportes (opcional)</label>
              <ListaSoportes soportes={form.soportes} puedeQuitar onCambio={(n) => (setForm((f) => ({ ...f, soportes: n?.soportes || [] })), cargar())} />
              <ElegirSoportes archivos={archivos} onChange={setArchivos} />
            </div>
            <div className="col-12 d-flex justify-content-end gap-2 mt-2">
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 d-flex align-items-center gap-1" onClick={() => (setArchivos([]), setForm(null))}>
                <FiX /> Cancelar
              </button>
              <button type="submit" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-1" disabled={guardando || (!form.uuid && !form.colaboradorUuid)}>
                <FiSave /> {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </>
  );
}
