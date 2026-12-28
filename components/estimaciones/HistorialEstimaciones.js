"use client";

import { useEffect, useState } from "react";
import { FiArrowDown, FiArrowUp, FiClock, FiDownload, FiEye } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";
import { CLASE_TABLA, Cargando, ESTILO_TABLA, Etiqueta, Paginacion, Vacio } from "@/components/asistencia/ui";

const TIPO = {
  INGRESO: { texto: "Ingreso", tono: "azul" },
  NUEVA_SEMANA: { texto: "Nueva semana de registro", tono: "gris" },
  REESTIMACION: { texto: "Re-estimación", tono: "violeta" },
  FUERA_DE_PLAZO: { texto: "Fuera de plazo", tono: "ambar" },
};
const ESTADO = {
  PENDIENTE: { texto: "Pendiente", tono: "ambar" },
  APROBADA: { texto: "Aprobada", tono: "verde" },
  RECHAZADA: { texto: "Rechazada", tono: "rojo" },
};
const num = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("es-CO", { maximumFractionDigits: 2 }));
const fechaHora = (iso) =>
  iso ? new Date(iso).toLocaleString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }) : "—";

// Historial de estimaciones: cuándo se ingresó o modificó la estimación de cada semana, con la cantidad anterior y la nueva.
export default function HistorialEstimaciones({ fincas = [] }) {
  const [anioActual] = useState(() => new Date().getFullYear());
  const [anio, setAnio] = useState(anioActual);
  const [semanas, setSemanas] = useState([]);
  const [semanaUuid, setSemanaUuid] = useState("");
  const [fincaUuid, setFincaUuid] = useState("");
  const [tipo, setTipo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ items: [], meta: null });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [exportando, setExportando] = useState(false);
  const [verObs, setVerObs] = useState(null); // movimiento cuyas observaciones se ven en el modal

  useEffect(() => {
    apiFetch(`/semanas?limit=100&anio=${anio}`)
      .then((r) => setSemanas((r.items || r || []).slice().sort((a, b) => String(a.fechaInicio).localeCompare(String(b.fechaInicio)))))
      .catch(() => setSemanas([]));
  }, [anio]);

  const qs = (page, limit) => {
    const p = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (semanaUuid) p.set("semanaUuid", semanaUuid);
    else p.set("anio", String(anio));
    if (fincaUuid) p.set("fincaUuid", fincaUuid);
    if (tipo) p.set("tipo", tipo);
    return p;
  };

  useEffect(() => {
    let activo = true;
    const p = new URLSearchParams({ page: String(pagina), limit: "100" });
    if (semanaUuid) p.set("semanaUuid", semanaUuid);
    else p.set("anio", String(anio));
    if (fincaUuid) p.set("fincaUuid", fincaUuid);
    if (tipo) p.set("tipo", tipo);
    apiFetch(`/estimaciones/historial?${p}`)
      .then((d) => activo && (setDatos(d), setError("")))
      .catch((err) => activo && setError(err.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [anio, semanaUuid, fincaUuid, tipo, pagina]);

  const cambiar = (fn) => (v) => {
    setCargando(true);
    setPagina(1);
    fn(v);
  };

  async function exportar() {
    setExportando(true);
    try {
      const todos = [];
      for (let page = 1; page <= 50; page += 1) {
        const d = await apiFetch(`/estimaciones/historial?${qs(page, 500)}`);
        todos.push(...d.items);
        if (!d.meta || page >= d.meta.totalPages) break;
      }
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Historial");
      ws.columns = [
        { header: "Fecha", key: "fecha", width: 20 },
        { header: "Finca", key: "finca", width: 22 },
        { header: "Semana estimada", key: "semana", width: 14 },
        { header: "Semana de registro", key: "registro", width: 16 },
        { header: "Movimiento", key: "tipo", width: 22 },
        { header: "Anterior (cajas)", key: "anterior", width: 14 },
        { header: "Nueva (cajas)", key: "nueva", width: 14 },
        { header: "Diferencia", key: "diferencia", width: 12 },
        { header: "Estado", key: "estado", width: 12 },
        { header: "Usuario", key: "usuario", width: 26 },
        { header: "Resuelto por", key: "resuelto", width: 26 },
        { header: "Observaciones", key: "obs", width: 40 },
      ];
      for (const x of todos) {
        ws.addRow({
          fecha: fechaHora(x.fecha),
          finca: x.finca?.nombre || "",
          semana: x.semana,
          registro: x.semanaRegistro,
          tipo: TIPO[x.tipo]?.texto || x.tipo,
          anterior: x.anterior,
          nueva: x.nueva,
          diferencia: x.diferencia,
          estado: x.tipo === "REESTIMACION" || x.tipo === "FUERA_DE_PLAZO" ? ESTADO[x.estado]?.texto : "",
          usuario: x.usuario || "",
          resuelto: x.resueltoPor || "",
          obs: [x.observaciones, x.motivoRechazo && `Rechazo: ${x.motivoRechazo}`].filter(Boolean).join(" · "),
        });
      }
      const cab = ws.getRow(1);
      cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF15803D" } };
      ws.views = [{ state: "frozen", ySplit: 1 }];
      const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `historial-estimaciones-${anio}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExportando(false);
    }
  }

  const { items, meta } = datos;
  const anios = [anioActual + 1, anioActual, anioActual - 1, anioActual - 2];

  return (
    <>
      <div className="bg-white rounded-4 p-3 mb-3" style={{ border: "1px solid #e2e8f0" }}>
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-2">
            <label className="form-label small fw-medium mb-1">Año</label>
            <select className="form-select form-select-sm rounded-3" value={anio} onChange={(e) => cambiar(setAnio)(Number(e.target.value)) || setSemanaUuid("")}>
              {anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small fw-medium mb-1">Semana estimada</label>
            <select className="form-select form-select-sm rounded-3" value={semanaUuid} onChange={(e) => cambiar(setSemanaUuid)(e.target.value)}>
              <option value="">Todas</option>
              {semanas.map((s) => (
                <option key={s.uuid} value={s.uuid}>
                  {s.codigo}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Finca</label>
            <select className="form-select form-select-sm rounded-3" value={fincaUuid} onChange={(e) => cambiar(setFincaUuid)(e.target.value)}>
              <option value="">Todas</option>
              {fincas.map((f) => (
                <option key={f.uuid} value={f.uuid}>
                  {f.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">Mostrar</label>
            <select className="form-select form-select-sm rounded-3" value={tipo} onChange={(e) => cambiar(setTipo)(e.target.value)}>
              <option value="">Todos los movimientos</option>
              <option value="CAMBIOS">Solo donde cambió la cantidad</option>
              <option value="REESTIMACION">Solo re-estimaciones y fuera de plazo</option>
            </select>
          </div>
          <div className="col-12 col-md-auto ms-auto">
            <button type="button" className="btn btn-outline-success btn-sm rounded-1 d-flex align-items-center gap-2" disabled={exportando || !items.length} onClick={exportar}>
              <FiDownload /> {exportando ? "Generando..." : "Excel"}
            </button>
          </div>
        </div>
        <div className="small text-secondary mt-2">
          <strong>Ingreso</strong>: primera vez que se estimó esa semana. <strong>Nueva semana de registro</strong>: la estimación que se volvió a enviar en una semana posterior (anterior = la vigente hasta entonces).{" "}
          <strong>Re-estimación</strong>: cambio dentro de la misma semana de registro, que pasa por aprobación. <strong>Fuera de plazo</strong>: enviada después del límite de envío; también pasa por aprobación.
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="bg-white rounded-4 overflow-hidden" style={{ border: "1px solid #e2e8f0" }}>
        {cargando ? (
          <Cargando texto="Cargando historial..." />
        ) : items.length === 0 ? (
          <Vacio icono={FiClock} texto="No hay movimientos para estos filtros." />
        ) : (
          <div className="table-responsive">
            <table className={CLASE_TABLA} style={ESTILO_TABLA}>
              <thead>
                <tr>
                  <th className="ps-3">Fecha</th>
                  <th>Finca</th>
                  <th className="text-center">Semana estimada</th>
                  <th className="text-center">Registro</th>
                  <th>Movimiento</th>
                  <th className="text-end">Anterior</th>
                  <th className="text-end">Nueva</th>
                  <th className="text-end">Diferencia</th>
                  <th>Usuario</th>
                  <th className="text-center pe-3">Obs.</th>
                </tr>
              </thead>
              <tbody>
                {items.map((x, i) => {
                  const sube = x.diferencia > 0;
                  return (
                    <tr key={i} style={x.estado === "RECHAZADA" ? { opacity: 0.65 } : undefined}>
                      <td className="ps-3 text-nowrap text-secondary">{fechaHora(x.fecha)}</td>
                      <td className="fw-semibold text-nowrap">{x.finca?.nombre}</td>
                      <td className="text-center">
                        <span className="badge rounded-pill fw-semibold" style={{ background: "#ecfdf5", color: "#166534", fontSize: "0.72rem" }}>{x.semana}</span>
                      </td>
                      <td className="text-center text-secondary">{x.semanaRegistro}</td>
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          <Etiqueta tono={TIPO[x.tipo]?.tono}>{TIPO[x.tipo]?.texto}</Etiqueta>
                          {(x.tipo === "REESTIMACION" || x.tipo === "FUERA_DE_PLAZO") && <Etiqueta tono={ESTADO[x.estado]?.tono}>{ESTADO[x.estado]?.texto}</Etiqueta>}
                        </div>
                      </td>
                      <td className="text-end text-secondary">{num(x.anterior)}</td>
                      <td className="text-end fw-semibold" style={{ color: "#0f172a" }}>{num(x.nueva)}</td>
                      <td className="text-end text-nowrap">
                        {x.diferencia ? (
                          <span className="badge rounded-pill fw-semibold d-inline-flex align-items-center gap-1" style={{ background: sube ? "#dcfce7" : "#fee2e2", color: sube ? "#15803d" : "#b91c1c", fontSize: "0.72rem" }}>
                            {sube ? <FiArrowUp size={11} /> : <FiArrowDown size={11} />} {num(Math.abs(x.diferencia))}
                            {x.anterior ? <span className="fw-normal">({Math.round((x.diferencia / x.anterior) * 1000) / 10} %)</span> : null}
                          </span>
                        ) : (
                          <span className="text-secondary" style={{ fontSize: "0.72rem" }}>{x.anterior === null ? "Primera" : "Sin cambio"}</span>
                        )}
                      </td>
                      <td className="text-nowrap text-capitalize">
                        {(x.usuario || "—").toLowerCase()}
                        {x.resueltoPor && <div className="text-secondary" style={{ fontSize: "0.7rem" }}>{x.estado === "APROBADA" ? "Aprobó" : x.estado === "RECHAZADA" ? "Rechazó" : "Resolvió"}: {x.resueltoPor}</div>}
                      </td>
                      <td className="text-center pe-3">
                        {x.observaciones || x.motivoRechazo ? (
                          <button type="button" className="btn btn-sm btn-link p-1 d-inline-flex" style={{ color: "#0f766e" }} title="Ver observaciones" onClick={() => setVerObs(x)}>
                            <FiEye />
                          </button>
                        ) : (
                          <span className="text-secondary">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion meta={meta} pagina={pagina} setPagina={(f) => (setCargando(true), setPagina(f))} />
      </div>

      {verObs && (
        <ModalShell title={`Observaciones · ${verObs.finca?.nombre} · ${verObs.semana}`} onClose={() => setVerObs(null)} height="auto" width="32rem">
          <div className="small text-secondary mb-2">
            {fechaHora(verObs.fecha)} · {verObs.usuario || "—"} · {TIPO[verObs.tipo]?.texto}
          </div>
          {verObs.observaciones && <p className="mb-2" style={{ whiteSpace: "pre-wrap" }}>{verObs.observaciones}</p>}
          {verObs.motivoRechazo && (
            <div className="alert alert-danger py-2 small mb-2">
              <strong>Motivo del rechazo:</strong> {verObs.motivoRechazo}
            </div>
          )}
          <div className="d-flex justify-content-end">
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setVerObs(null)}>
              Cerrar
            </button>
          </div>
        </ModalShell>
      )}
    </>
  );
}
