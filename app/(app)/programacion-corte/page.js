"use client";

import { useEffect, useId, useState } from "react";
import { FiCalendar, FiDownload, FiEdit2, FiEye, FiLayers, FiFilter, FiRefreshCw, FiTrash2, FiX } from "react-icons/fi";
import { armarTablaProgramacion, descargarProgramacionCorteExcel } from "@/lib/programacionCorteExport";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";

// Buscador dinámico de semana (input + <datalist>) — mismo estilo ya usado
// en Sanidad Vegetal → Aspersiones ("de ahora en adelante todos los
// filtros de semana en este estilo"). Reemplaza el <select> plano: el
// usuario escribe y el navegador filtra las opciones en vivo; al elegir/
// escribir un código exacto (ej. "S35-2026") se resuelve el uuid y se
// dispara `onChange`. Mientras el texto no matchea ninguna semana
// completa, no cambia nada (el usuario sigue escribiendo).
function BuscadorSemana({ semanas, value, onChange, placeholder = "Todas", className = "", style, etiqueta = (s) => s.codigo }) {
  const datalistId = useId();
  const [texto, setTexto] = useState("");
  const semanaSeleccionada = semanas.find((s) => s.uuid === value) || null;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTexto(semanaSeleccionada ? etiqueta(semanaSeleccionada) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function handleChange(e) {
    const val = e.target.value;
    setTexto(val);
    if (val === "") {
      onChange("");
      return;
    }
    const match = semanas.find((s) => etiqueta(s).toLowerCase() === val.trim().toLowerCase());
    if (match) onChange(match.uuid);
  }

  return (
    <>
      <input
        type="text"
        list={datalistId}
        className={className}
        style={style}
        placeholder={placeholder}
        value={texto}
        onChange={handleChange}
      />
      <datalist id={datalistId}>
        {semanas.map((s) => (
          <option key={s.uuid} value={etiqueta(s)} />
        ))}
      </datalist>
    </>
  );
}

export default function ProgramacionCortePage() {
  const [fincas, setFincas] = useState([]);
  const [semanas, setSemanas] = useState([]);
  const [fincaUuid, setFincaUuid] = useState("");
  const [semanaUuid, setSemanaUuid] = useState("");
  const [soloRechazos, setSoloRechazos] = useState(false);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);

  const [syncModal, setSyncModal] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [vistaPrevia, setVistaPrevia] = useState(null); // { registros, titulo }

  // Toda la programación con los filtros actuales (todas las páginas) y el título del informe.
  async function traerTodos() {
    const params = new URLSearchParams({ limit: "100" });
    if (fincaUuid) params.set("fincaUuid", fincaUuid);
    if (semanaUuid) params.set("semanaUuid", semanaUuid);
    if (soloRechazos) params.set("soloRechazos", "true");
    let todos = [];
    for (let p = 1; ; p++) {
      params.set("page", String(p));
      const r = await apiFetch(`/programacion-corte?${params.toString()}`);
      // Programadas = exportadas + rechazadas; los rechazos sin fila de exportadas vienen aparte (solo en la página 1).
      todos = todos.concat((r.items || []).map((x) => ({ ...x, cajasProgramadas: (x.cajasProgramadas || 0) + (x.cajasRechazadas || 0) })));
      if (p === 1) todos = todos.concat((r.soloRechazo || []).map((x) => ({ ...x, cajasProgramadas: x.cajasRechazadas || 0 })));
      if (p >= (r.totalPages || 1)) break;
    }
    if (!todos.length) throw new Error("No hay programación para estos filtros");
    const finca = fincas.find((f) => f.uuid === fincaUuid);
    const semana = semanas.find((s) => s.uuid === semanaUuid);
    const titulo = ["Programación de corte", finca ? finca.nombre : "Todas las fincas", semana?.codigo].filter(Boolean).join(" · ");
    return { registros: todos, titulo };
  }

  // Excel con el formato de «Proyección semanal · Cajas por producto»; `previa`: abre la tabla en pantalla en vez de descargar.
  async function descargarExcel(previa = false) {
    setDescargando(true);
    setError("");
    try {
      const datos = await traerTodos();
      if (previa) setVistaPrevia(datos);
      else await descargarProgramacionCorteExcel(datos.registros, { titulo: datos.titulo });
    } catch (err) {
      setError(err.message);
    } finally {
      setDescargando(false);
    }
  }
  const [rechazos, setRechazos] = useState([]);
  const [ultimaActualizacion, setUltimaActualizacion] = useState(null);
  const [soloRechazoFilas, setSoloRechazoFilas] = useState([]); // rechazos sin fila de exportadas
  const [editandoRechazo, setEditandoRechazo] = useState(null); // uuid del rechazo al que se le cambia la finca

  // Cambio manual de la finca de un rechazo: queda guardado y la próxima sincronización lo respeta.
  async function cambiarFincaRechazo(uuid, fincaUuidNueva) {
    try {
      await apiFetch(`/rechazos-corte/${uuid}/finca`, { method: "PATCH", body: JSON.stringify({ fincaUuid: fincaUuidNueva }) });
      setEditandoRechazo(null);
      loadReporte(pagina);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    apiFetch("/fincas?limit=100")
      .then((data) => setFincas(data.items))
      .catch(() => {});
    apiFetch("/semanas?limit=100")
      .then((data) => setSemanas(data.items))
      .catch(() => {});
  }, []);

  async function loadReporte(paginaNueva) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "40", page: String(paginaNueva || 1) });
      if (fincaUuid) params.set("fincaUuid", fincaUuid);
      if (semanaUuid) params.set("semanaUuid", semanaUuid);
      if (soloRechazos) params.set("soloRechazos", "true");
      const { items: rows, page, totalPages, ultimaActualizacion: ua, soloRechazo: sr } = await apiFetch(`/programacion-corte?${params.toString()}`);
      setSoloRechazoFilas(sr || []);
      setUltimaActualizacion(ua || null);
      setItems(rows);
      setPagina(page ?? 1);
      setTotalPaginas(totalPages ?? 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }

    // Resumen de rechazos (fruta producida pero no exportada) solo tiene
    // sentido con una semana puntual seleccionada — es un agregado por
    // finca, no una fila por registro como la tabla de arriba.
    if (semanaUuid) {
      apiFetch(`/rechazos-corte/resumen?semanaUuid=${semanaUuid}`)
        .then((data) => setRechazos(data))
        .catch(() => setRechazos([]));
    } else {
      setRechazos([]);
    }
  }

  // Filtra solo al elegir una finca o semana de las sugerencias (o al borrar el texto).
  useEffect(() => {
    loadReporte(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fincaUuid, semanaUuid, soloRechazos]);

  async function handleDelete(registro) {
    if (!confirm(`¿Eliminar la programación de ${registro.finca?.nombre} — ${registro.fecha}?`)) return;
    try {
      await apiFetch(`/programacion-corte/${registro.uuid}`, { method: "DELETE" });
      loadReporte(pagina);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <RequirePermission code="menu.programacion_corte">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
              <FiCalendar className="text-primary" /> Programación de Corte
            </h1>
            <p className="text-secondary mb-0">Cajas por finca y fecha: Programadas = Exportadas + Rechazadas (cargue masivo o sincronización con Logística).</p>
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-3 text-nowrap d-flex align-items-center gap-1"
              disabled={descargando}
              onClick={() => descargarExcel(true)}
              title="Ver la tabla de cajas por producto antes de descargarla"
            >
              <FiEye /> Vista previa
            </button>
            <button
              type="button"
              className="btn btn-outline-success btn-sm rounded-3 text-nowrap d-flex align-items-center gap-1"
              disabled={descargando}
              onClick={() => descargarExcel(false)}
              title="Cajas por producto y semana (y por mes) con los filtros actuales"
            >
              <FiDownload /> {descargando ? "Generando…" : "Descargar Excel"}
            </button>
            {hasPermission("programacion_corte.crear") && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-3 text-nowrap d-flex align-items-center gap-1"
                onClick={() => setSyncModal(true)}
              >
                <FiRefreshCw /> Sincronización con Logística
              </button>
            )}
          </div>
        </div>

        <div className="card border-0 shadow-sm rounded-4 p-3 mb-3">
          <div className="row g-2 align-items-end">
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium">Finca</label>
              <BuscadorSemana
                semanas={fincas}
                value={fincaUuid}
                onChange={setFincaUuid}
                etiqueta={(f) => `${f.codigo} — ${f.nombre}`}
                placeholder="Todas · escribe para buscar"
                className="form-control form-control-sm rounded-3"
              />
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium">Semana</label>
              <BuscadorSemana
                semanas={semanas}
                value={semanaUuid}
                onChange={setSemanaUuid}
                placeholder="Todas · escribe para buscar"
                className="form-control form-control-sm rounded-3"
              />
            </div>
            <div className="col-6 col-md-2">
              <div className="form-check form-switch mb-2">
                <input className="form-check-input" type="checkbox" id="soloRechazos" checked={soloRechazos} onChange={(e) => setSoloRechazos(e.target.checked)} />
                <label className="form-check-label small" htmlFor="soloRechazos">
                  Solo con rechazos
                </label>
              </div>
            </div>
            <div className="col-6 col-md-2">
              <button type="button" className="btn btn-brand btn-sm rounded-3 w-100 d-flex align-items-center justify-content-center gap-1" onClick={() => loadReporte(1)}>
                <FiFilter /> Filtrar
              </button>
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {ultimaActualizacion && (
          <p className="small text-secondary mb-2">
            Última actualización{ultimaActualizacion.semana ? ` (${ultimaActualizacion.semana})` : ""}:{" "}
            <span className="fw-medium text-body">
              {new Date(ultimaActualizacion.fecha).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}
            </span>{" "}
            · por <span className="fw-medium text-body">{ultimaActualizacion.usuario || "sincronización automática con Logística"}</span>
          </p>
        )}

        {rechazos.length > 0 && (
          <div className="card border-0 shadow-sm rounded-4 p-3 mb-3">
            <p className="fw-medium small mb-2">
              Rechazado en la semana (fruta producida pero no exportada, sincronizado desde Logística)
            </p>
            <div className="d-flex flex-wrap gap-2">
              {rechazos.map((r) => {
                const finca = fincas.find((f) => f.id === r.fincaId);
                return (
                  <span key={r.fincaId} className="badge bg-warning-subtle text-warning-emphasis rounded-3 py-2 px-3">
                    {finca ? `${finca.codigo} — ${finca.nombre}` : `Finca #${r.fincaId}`}: {r.totalCajas.toLocaleString("es")} cajas
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0 align-middle small text-nowrap">
              <thead className="table-light">
                <tr>
                  <th>Fecha</th>
                  <th>Finca</th>
                  <th>Semana</th>
                  <th>Producto</th>
                  <th>Proceso</th>
                  <th className="text-end">Exportadas</th>
                  <th className="text-end" title="Sincronizadas desde Logística (por fecha de corte, finca y producto)">Rechazadas</th>
                  <th className="text-end" title="Exportadas + Rechazadas">Programadas</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary py-4">
                      Cargando...
                    </td>
                  </tr>
                )}
                {!loading && items.length === 0 && !(pagina === 1 && soloRechazoFilas.length) && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary py-4">
                      No hay registros para estos filtros.
                    </td>
                  </tr>
                )}
                {/* Rechazos sin fila de exportadas: van arriba en la primera página (Exportadas 0, Programadas = Rechazadas). */}
                {!loading &&
                  pagina === 1 &&
                  soloRechazoFilas.map((r) => (
                    <tr key={`sr-${r.uuid}`} className="table-warning">
                      <td title={r.sinFechaLlenado ? "Llegó de Logística sin fecha de llenado: se muestra la fecha del rechazo" : undefined}>
                        {r.fecha}
                        {r.sinFechaLlenado && <span className="text-secondary"> *</span>}
                      </td>
                      <td>
                        {editandoRechazo === r.uuid ? (
                          <select
                            className="form-select form-select-sm"
                            autoFocus
                            defaultValue={fincas.find((f) => f.codigo === r.finca?.codigo)?.uuid || ""}
                            onChange={(e) => e.target.value && cambiarFincaRechazo(r.uuid, e.target.value)}
                            onBlur={() => setEditandoRechazo(null)}
                          >
                            {fincas.map((f) => (
                              <option key={f.uuid} value={f.uuid}>
                                {f.codigo} — {f.nombre}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <>
                            {r.finca?.codigo} — {r.finca?.nombre}
                            {r.fincaOriginal && <span className="small text-secondary"> (antes {r.fincaOriginal})</span>}
                          </>
                        )}
                      </td>
                      <td>{r.semana?.codigo}</td>
                      <td>{r.producto?.nombre || "—"}</td>
                      <td>
                        <span className="badge bg-warning-subtle text-warning-emphasis" title={r.motivo || undefined}>
                          Solo rechazo
                        </span>
                      </td>
                      <td className="text-end text-secondary">0</td>
                      <td className="text-end fw-medium text-danger">{r.cajasRechazadas.toLocaleString("es")}</td>
                      <td className="text-end fw-semibold">{r.cajasRechazadas.toLocaleString("es")}</td>
                      <td className="text-end">
                        {hasPermission("programacion_corte.crear") && (
                          <button type="button" className="btn btn-sm btn-link text-secondary p-0 border-0" title="Cambiar la finca" onClick={() => setEditandoRechazo(r.uuid)}>
                            <FiEdit2 />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                {!loading &&
                  items.map((r) => (
                    <tr key={r.uuid}>
                      <td>{r.fecha}</td>
                      <td>{r.finca?.codigo} — {r.finca?.nombre}</td>
                      <td>{r.semana?.codigo}</td>
                      <td>{r.producto?.nombre || "—"}</td>
                      <td>{r.procesoEmpaque || "—"}</td>
                      <td className="text-end fw-medium">{r.cajasProgramadas?.toLocaleString("es")}</td>
                      <td className={`text-end ${r.cajasRechazadas ? "fw-medium text-danger" : "text-secondary"}`}>{r.cajasRechazadas ? r.cajasRechazadas.toLocaleString("es") : "—"}</td>
                      <td className="text-end fw-semibold">{((r.cajasProgramadas || 0) + (r.cajasRechazadas || 0)).toLocaleString("es")}</td>
                      <td className="text-end">
                        {hasPermission("programacion_corte.eliminar") && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            title="Eliminar"
                            onClick={() => handleDelete(r)}
                          >
                            <FiTrash2 />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="d-flex justify-content-between align-items-center mt-2">
          <span className="small text-secondary">
            Página {pagina} de {totalPaginas}
          </span>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-3"
              disabled={pagina <= 1 || loading}
              onClick={() => loadReporte(pagina - 1)}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-3"
              disabled={pagina >= totalPaginas || loading}
              onClick={() => loadReporte(pagina + 1)}
            >
              Siguiente
            </button>
          </div>
        </div>

        {vistaPrevia && (
          <VistaPreviaModal
            datos={vistaPrevia}
            onClose={() => setVistaPrevia(null)}
            onDescargar={() => descargarProgramacionCorteExcel(vistaPrevia.registros, { titulo: vistaPrevia.titulo })}
          />
        )}
        {syncModal && (
          <SyncModal
            semanas={semanas}
            onClose={() => setSyncModal(false)}
            onSynced={() => loadReporte(pagina)}
          />
        )}
      </div>
    </RequirePermission>
  );
}

// ─── Modal: elegir la semana a sincronizar con Logística ───
// La semana es obligatoria a propósito: sin filtro, Logística devuelve TODO
// su histórico y cada clic reprocesaría miles de filas de semanas ya
// cerradas — ver programacionCorteService.syncFromBanarica en el backend.
// Rechazos traídos en una sincronización: cantidad, «reenvío» (Logística sin la consulta directa) o error.
function textoRechazos(r) {
  if (!r) return "—";
  if (r.error) return "error al traerlos";
  if (r.reenvio) return "pedidos a Logística";
  return String(r.creados ?? 0);
}

// Orden cronológico de una semana (año y número); si faltan, se toma del código «S49-2026».
function ordenSemana(s) {
  const m = /S(\d+)-(\d{4})/.exec(s?.codigo || "");
  const anio = Number(s?.anio ?? m?.[2] ?? 0);
  const num = Number(s?.numeroSemana ?? m?.[1] ?? 0);
  return anio * 100 + num;
}

function SyncModal({ semanas: todasSemanas, onClose, onSynced }) {
  // Solo semanas que ya empezaron (hasta 2 semanas adelante): así no se cuelan semanas futuras, por ejemplo de 2027,
  // que en Logística no tienen datos.
  const limite = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const semanas = todasSemanas.filter((s) => !s.fechaInicio || s.fechaInicio <= limite);
  const [semanaUuid, setSemanaUuid] = useState("");
  const [modo, setModo] = useState("una"); // una | rango
  const [desdeUuid, setDesdeUuid] = useState("");
  const [hastaUuid, setHastaUuid] = useState("");
  const [avance, setAvance] = useState(null); // { actual, total, codigo }
  const [resultadosRango, setResultadosRango] = useState(null); // [{ codigo, ok, data?, error? }]
  const [sincronizando, setSincronizando] = useState(false);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState(null);

  // Por defecto selecciona la ÚLTIMA semana que ya tiene programación
  // cargada (no la semana actual) — pedido explícito. El backend devuelve
  // /programacion-corte ordenado por fecha DESC, así que la primera fila
  // de un GET sin filtros es el registro más reciente — se toma su semana.
  useEffect(() => {
    let cancelado = false;
    apiFetch("/programacion-corte?limit=1")
      .then(({ items }) => {
        if (cancelado) return;
        const ultimaSemanaUuid = items?.[0]?.semana?.uuid;
        if (ultimaSemanaUuid) setSemanaUuid(ultimaSemanaUuid);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, []);

  // Semanas del rango (de la más antigua a la más reciente), sin importar el orden en que se elijan.
  const semanasRango = (() => {
    const d = semanas.find((s) => s.uuid === desdeUuid);
    const h = semanas.find((s) => s.uuid === hastaUuid);
    if (!d || !h) return [];
    const [a, b] = [ordenSemana(d), ordenSemana(h)].sort((x, y) => x - y);
    return semanas.filter((s) => ordenSemana(s) >= a && ordenSemana(s) <= b).sort((x, y) => ordenSemana(x) - ordenSemana(y));
  })();

  async function handleSincronizarRango() {
    if (!semanasRango.length) {
      setError("Elige la semana inicial y la final del rango.");
      return;
    }
    setSincronizando(true);
    setError("");
    const res = [];
    for (let i = 0; i < semanasRango.length; i++) {
      const s = semanasRango[i];
      setAvance({ actual: i + 1, total: semanasRango.length, codigo: s.codigo });
      try {
        const data = await apiFetch("/programacion-corte/sync-banarica", { method: "POST", body: JSON.stringify({ semanaUuid: s.uuid }) });
        res.push({ codigo: s.codigo, ok: true, data });
      } catch (err) {
        res.push({ codigo: s.codigo, ok: false, error: err.message });
      }
    }
    setAvance(null);
    setResultadosRango(res);
    setSincronizando(false);
    onSynced();
  }

  async function handleSincronizar() {
    if (modo === "rango") return handleSincronizarRango();
    if (!semanaUuid) {
      setError("Selecciona la semana a sincronizar.");
      return;
    }
    setSincronizando(true);
    setError("");
    try {
      const data = await apiFetch("/programacion-corte/sync-banarica", {
        method: "POST",
        body: JSON.stringify({ semanaUuid }),
      });
      setResultado(data);
      onSynced();
    } catch (err) {
      setError(err.message);
    } finally {
      setSincronizando(false);
    }
  }

  return (
    <ModalShell title="Sincronización con Logística" onClose={onClose}>
      {resultadosRango ? (
        <>
          <p className="small mb-2">
            Sincronizadas <strong>{resultadosRango.filter((x) => x.ok).length}</strong> de {resultadosRango.length} semana(s), con la programación y los
            rechazos de cada una.
          </p>
          <div className="table-responsive mb-3" style={{ maxHeight: 320 }}>
            <table className="table table-sm small align-middle mb-0 text-nowrap">
              <thead className="table-light">
                <tr>
                  <th>Semana</th>
                  <th className="text-end">Creados</th>
                  <th className="text-end">Borrados</th>
                  <th className="text-end">Rechazos</th>
                  <th>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {resultadosRango.map((x) => (
                  <tr key={x.codigo}>
                    <td>{x.codigo}</td>
                    <td className="text-end">{x.ok ? x.data?.creados ?? 0 : "—"}</td>
                    <td className="text-end">{x.ok ? x.data?.borrados ?? 0 : "—"}</td>
                    <td className="text-end">{x.ok ? textoRechazos(x.data?.rechazos) : "—"}</td>
                    <td className={x.ok ? (x.data?.errores?.length ? "text-warning-emphasis" : "text-success") : "text-danger"}>
                      {x.ok ? (x.data?.errores?.length ? `${x.data.errores.length} fila(s) con error` : "OK") : x.error}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="d-flex justify-content-end">
            <button type="button" className="btn btn-brand btn-sm rounded-3" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </>
      ) : !resultado ? (
        <>
          {/* Selector tipo «pestañas»: la opción activa resalta en blanco sobre el fondo gris. */}
          <div className="d-flex gap-1 p-1 mb-3 rounded-3 bg-body-tertiary border" role="tablist">
            {[
              { id: "una", label: "Una semana", icon: FiCalendar },
              { id: "rango", label: "Rango de semanas", icon: FiLayers },
            ].map(({ id, label, icon: Icono }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={modo === id}
                className={`btn btn-sm flex-fill d-flex align-items-center justify-content-center gap-2 rounded-2 border-0 ${
                  modo === id ? "bg-white shadow-sm fw-semibold text-success" : "text-secondary"
                }`}
                onClick={() => setModo(id)}
                disabled={sincronizando}
              >
                <Icono /> {label}
              </button>
            ))}
          </div>
          {modo === "una" ? (
            <div className="mb-3">
              <label className="form-label small fw-medium">
                Semana <span className="text-danger">*</span>
              </label>
              <BuscadorSemana
                semanas={semanas}
                value={semanaUuid}
                onChange={setSemanaUuid}
                placeholder="Escribe o elige una semana..."
                className="form-control form-control-sm rounded-3"
              />
              <p className="form-text small">Se trae la programación de esa semana y se piden sus rechazos a Logística.</p>
            </div>
          ) : (
            <div className="mb-3">
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small fw-medium">
                    Desde <span className="text-danger">*</span>
                  </label>
                  <BuscadorSemana semanas={semanas} value={desdeUuid} onChange={setDesdeUuid} placeholder="Ej. S36-2026" className="form-control form-control-sm rounded-3" />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-medium">
                    Hasta <span className="text-danger">*</span>
                  </label>
                  <BuscadorSemana semanas={semanas} value={hastaUuid} onChange={setHastaUuid} placeholder="Ej. S49-2026" className="form-control form-control-sm rounded-3" />
                </div>
              </div>
              <p className="form-text small">
                {semanasRango.length ? (
                  <>
                    Se sincronizarán{" "}
                    <strong>
                      {semanasRango[0].codigo} → {semanasRango[semanasRango.length - 1].codigo} · {semanasRango.length} semana(s)
                    </strong>
                    , una por una (programación y rechazos de cada una).
                  </>
                ) : (
                  "Elige la semana inicial y la final."
                )}
              </p>
              {avance && (
                <div className="mb-2">
                  <div className="small mb-1">
                    Sincronizando {avance.codigo} ({avance.actual} de {avance.total})…
                  </div>
                  <div className="progress" style={{ height: 6 }}>
                    <div className="progress-bar bg-success" style={{ width: `${(avance.actual / avance.total) * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
          )}

          {error && <div className="alert alert-danger py-2 small">{error}</div>}

          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1" onClick={onClose}>
              <FiX /> Cancelar
            </button>
            <button
              type="button"
              className="btn btn-brand btn-sm rounded-3 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
              disabled={sincronizando || (modo === "una" ? !semanaUuid : !semanasRango.length)}
              onClick={handleSincronizar}
            >
              <FiRefreshCw /> {sincronizando ? "Sincronizando..." : "Sincronizar"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="alert alert-success py-2 small">
            Se reemplazó toda la programación de esa semana: <strong>{resultado.borrados ?? 0}</strong> registro(s)
            anterior(es) borrado(s), <strong>{resultado.creados}</strong> nuevo(s) creado(s) de{" "}
            {resultado.totalFilas} fila(s) recibidas de Logística. Rechazos: <strong>{textoRechazos(resultado.rechazos)}</strong>.
          </div>
          {resultado.errores?.length > 0 && (
            <div className="alert alert-warning py-2 small">
              <p className="mb-1">{resultado.errores.length} fila(s) con error:</p>
              <ul className="mb-0 ps-3">
                {Object.entries(
                  resultado.errores.reduce((acc, e) => {
                    acc[e.error] = (acc[e.error] || 0) + 1;
                    return acc;
                  }, {}),
                ).map(([mensaje, cantidad]) => (
                  <li key={mensaje}>
                    {mensaje} ({cantidad})
                  </li>
                ))}
              </ul>
            </div>
          )}
          {resultado.advertencias?.length > 0 && (
            <div className="alert alert-warning py-2 small">
              <p className="mb-1 fw-medium">Atención — hay productos sin peso neto configurado:</p>
              <ul className="mb-0 ps-3">
                {resultado.advertencias.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="d-flex justify-content-end">
            <button type="button" className="btn btn-brand btn-sm rounded-3" onClick={onClose}>
              Cerrar
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}

// ─── Vista previa: la misma tabla del Excel (cajas por producto, por semana con el total de cada mes, o por mes) ───
function VistaPreviaModal({ datos, onClose, onDescargar }) {
  const [periodo, setPeriodo] = useState("semana");
  const { cols, grupos, kilosDe, sinPeso } = armarTablaProgramacion(datos.registros);
  const filas = grupos(periodo);
  const total = {};
  for (const f of filas) if (!f.esSubtotal) for (const p of cols) total[p.uuid] = (total[p.uuid] || 0) + (f.productos[p.uuid] || 0);
  const suma = (m) => cols.reduce((t, p) => t + (m[p.uuid] || 0), 0);
  const n = (v) => (v ? Math.round(v).toLocaleString("es-CO") : "");
  const verde = "#166534";
  // Compacta: letra 12 px y relleno mínimo.
  const celda = { textAlign: "center", whiteSpace: "nowrap", fontSize: 12, padding: "2px 6px", lineHeight: 1.25 };
  return (
    <ModalShell
      title={`${datos.titulo} · Cajas por producto`}
      onClose={onClose}
      width="min(1200px, 96vw)"
      acciones={
        <button type="button" className="btn btn-sm btn-success d-flex align-items-center gap-1" onClick={onDescargar}>
          <FiDownload /> Descargar Excel
        </button>
      }
    >
      <div className="d-flex align-items-center gap-2 mb-2">
        <div className="btn-group btn-group-sm">
          <button type="button" className={`btn ${periodo === "semana" ? "btn-success" : "btn-outline-success"}`} onClick={() => setPeriodo("semana")}>
            Por semana
          </button>
          <button type="button" className={`btn ${periodo === "mes" ? "btn-success" : "btn-outline-success"}`} onClick={() => setPeriodo("mes")}>
            Total por mes
          </button>
        </div>
        <span className="small text-secondary">Cajas programadas (exportadas + rechazadas) por producto; kilos = cajas × peso neto del producto.</span>
      </div>
      <div className="table-responsive" style={{ maxHeight: "65vh" }}>
        <table className="table table-sm table-bordered align-middle mb-0" style={{ width: "auto" }}>
          <thead style={{ position: "sticky", top: 0, zIndex: 2 }}>
            <tr>
              {[periodo === "semana" ? "Semana" : "Mes", ...cols.map((p) => p.nombre), "Total cajas", "Kilos"].map((t, i) => (
                <th key={i} style={{ ...celda, background: verde, color: "#fff", whiteSpace: "normal", fontSize: 11, minWidth: i === 0 ? 96 : 64, maxWidth: 110, verticalAlign: "bottom", ...(i === 0 ? { position: "sticky", left: 0 } : {}) }}>
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => {
              const fondo = f.esSubtotal ? "#cfe5d6" : undefined;
              return (
                <tr key={i} style={f.esSubtotal ? { fontWeight: 600, borderTop: "2px solid #14532d" } : undefined}>
                  <td style={{ ...celda, fontWeight: 600, color: "#14532d", background: f.esSubtotal ? "#b7d8c2" : "#e8f6ee", position: "sticky", left: 0 }}>{f.titulo}</td>
                  {cols.map((p) => (
                    <td key={p.uuid} style={{ ...celda, background: fondo }}>
                      {n(f.productos[p.uuid])}
                    </td>
                  ))}
                  <td style={{ ...celda, fontWeight: 600, background: fondo || "#d1ecdc" }}>{n(suma(f.productos))}</td>
                  <td style={{ ...celda, background: fondo }}>{n(kilosDe(f.productos))}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot style={{ position: "sticky", bottom: 0 }}>
            <tr>
              <td style={{ ...celda, background: verde, color: "#fff", fontWeight: 700, position: "sticky", left: 0 }}>Total</td>
              {cols.map((p) => (
                <td key={p.uuid} style={{ ...celda, background: verde, color: "#fff", fontWeight: 700 }}>
                  {n(total[p.uuid])}
                </td>
              ))}
              <td style={{ ...celda, background: verde, color: "#fff", fontWeight: 700 }}>{n(suma(total))}</td>
              <td style={{ ...celda, background: verde, color: "#fff", fontWeight: 700 }}>{n(kilosDe(total))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {sinPeso.length > 0 && <div className="small text-secondary mt-2">* Sin peso neto (no suman kilos): {sinPeso.join(", ")}.</div>}
    </ModalShell>
  );
}
