"use client";

// Contenedores por transportadora (Proyección semanal).
// Los contenedores oficiales de cada producto (los de «Cajas por producto») se reparten entre las fincas que pueden hacerlo,
// según las cajas proyectadas de cada finca × el % de ese producto en su mezcla aprendida de Programación de corte; luego se
// suman por la transportadora de cada finca. Así el total cuadra con Cajas por producto. Contenedores con decimales.
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { FiChevronDown, FiChevronRight, FiDownload, FiSend } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";
import { repartirKilos } from "@/components/proyeccion/PorProducto";

const fmt = (n, d = 1) => Number(n || 0).toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
// Mismos colores que la tabla de Cajas por producto.
const encabezado = { background: "#166534", color: "#fff" };
const primeraCol = "#e8f6ee";
const pie = "#d1ecdc";
const SIN_TRANSP = "__sin__";
const SIN_FINCA = "__sinfinca__";

export default function PorTransportadora({ resultado, productos, ajustes, puedeEditar }) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [verAsignacion, setVerAsignacion] = useState(false);
  const [productosDe, setProductosDe] = useState(null); // fincaUuid con el panel de productos abierto
  const [filtro, setFiltro] = useState(""); // "" = todas las transportadoras; uuid = solo esa (columnas por finca)
  const [enviarAbierto, setEnviarAbierto] = useState(false);
  const [aviso, setAviso] = useState("");

  const cargar = useCallback(() => {
    apiFetch("/pronostico/transportadoras")
      .then(setDatos)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (abierto && !datos) cargar();
  }, [abierto, datos, cargar]);

  const asignar = async (fincaUuid, transportadoraUuid) => {
    setError("");
    try {
      await apiFetch("/pronostico/transportadoras/asignacion", { method: "PUT", body: JSON.stringify({ fincaUuid, transportadoraUuid: transportadoraUuid || null }) });
      setDatos((d) => ({ ...d, fincas: { ...d.fincas, [fincaUuid]: { ...d.fincas[fincaUuid], transportadoraUuid: transportadoraUuid || null } } }));
    } catch (e) {
      setError(e.message);
    }
  };
  const corregir = async (fincaUuid, productoUuid, permitido) => {
    setError("");
    try {
      await apiFetch("/pronostico/transportadoras/productos", { method: "PUT", body: JSON.stringify({ fincaUuid, productoUuid, permitido }) });
      cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const tasa = resultado.meta.tasaConversion ?? 18.6;
  const nombreTransp = useMemo(() => new Map((datos?.transportadoras || []).map((t) => [t.uuid, t.nombre])), [datos]);
  const nombreProd = useMemo(() => new Map(productos.map((p) => [p.uuid, p.nombre])), [productos]);

  const calculo = useMemo(() => {
    if (!datos) return null;
    const semanas = new Map();
    for (const f of resultado.filas) {
      const t = semanas.get(f.semanaCodigo) || { semanaCodigo: f.semanaCodigo, numeroSemana: f.numeroSemana, cajas: 0, porFinca: {} };
      const c = Number(f.cajas) || 0;
      t.cajas += c;
      t.porFinca[f.fincaUuid] = (t.porFinca[f.fincaUuid] || 0) + c;
      semanas.set(f.semanaCodigo, t);
    }
    const permite = (fincaUuid, productoUuid) => {
      const p = datos.fincas[fincaUuid]?.permitidos;
      return !p || p.includes(productoUuid);
    };
    const columnas = new Set();
    const filas = [...semanas.values()].map((s) => {
      const kgPorFinca = Object.fromEntries(Object.entries(s.porFinca).map(([u, c]) => [u, c * tasa]));
      const rep = repartirKilos(s.cajas * tasa, productos, s.numeroSemana, kgPorFinca, ajustes?.[s.semanaCodigo] || null);
      const porTransp = {};
      const detalle = {}; // columna → { fincaNombre: contenedores }
      let total = 0;
      const sumar = (col, quien, v) => {
        porTransp[col] = (porTransp[col] || 0) + v;
        detalle[col] = detalle[col] || {};
        detalle[col][quien] = (detalle[col][quien] || 0) + v;
        columnas.add(col);
      };
      for (const p of productos) {
        const cc = Number(p.cajasPorContenedor) || 0;
        const cajasP = Number(rep.cajas[p.uuid]) || 0;
        if (!(cc > 0) || !(cajasP > 0)) continue;
        const cont = cajasP / cc;
        total += cont;
        const fincas = Object.keys(s.porFinca).filter((u) => datos.fincas[u] && permite(u, p.uuid));
        let pesos = fincas.map((u) => [u, s.porFinca[u] * (datos.fincas[u].mezcla?.[p.uuid] || 0)]);
        if (!pesos.some(([, w]) => w > 0)) pesos = fincas.map((u) => [u, s.porFinca[u]]);
        const suma = pesos.reduce((a, [, w]) => a + w, 0);
        if (!(suma > 0)) {
          sumar(SIN_FINCA, p.nombre, cont);
          continue;
        }
        for (const [u, w] of pesos) {
          if (!(w > 0)) continue;
          const col = datos.fincas[u].transportadoraUuid || SIN_TRANSP;
          sumar(col, datos.fincas[u].nombre, (cont * w) / suma);
        }
      }
      return { semanaCodigo: s.semanaCodigo, porTransp, detalle, total };
    });
    const orden = [...columnas].sort((a, b) => {
      const rank = (x) => (x === SIN_FINCA ? 2 : x === SIN_TRANSP ? 1 : 0);
      return rank(a) - rank(b) || (nombreTransp.get(a) || "").localeCompare(nombreTransp.get(b) || "");
    });
    return { filas, columnas: orden };
  }, [datos, resultado, productos, ajustes, tasa, nombreTransp]);

  const titulo = (col) => (col === SIN_TRANSP ? "Sin transportadora" : col === SIN_FINCA ? "Sin finca que lo haga" : nombreTransp.get(col) || "—");

  // Columnas de la tabla: todas las transportadoras (con Total), o solo la elegida (su total; el detalle por finca va al pasar el mouse).
  const vista = (col) => ({ columnas: col ? [col] : calculo?.columnas || [], valor: (f, c) => f.porTransp[c] || 0, total: (f) => f.total, titulo, conTotal: !col });
  const v = vista(filtro);

  // Excel de la vista (todas o una transportadora con sus fincas). Devuelve el buffer.
  const armarExcel = async (col) => {
    const vx = vista(col);
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Contenedores");
    ws.addRow([col ? `Estimación de contenedores — ${titulo(col)}` : "Estimación de contenedores por transportadora"]).font = { bold: true, size: 13 };
    ws.addRow([]);
    const cab = ws.addRow(["Semana", ...vx.columnas.map(vx.titulo), ...(vx.conTotal ? ["Total"] : [])]);
    cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cab.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF166534" } }));
    const r1 = (n) => Math.round(n * 10) / 10;
    for (const f of calculo.filas) ws.addRow([f.semanaCodigo, ...vx.columnas.map((c) => r1(vx.valor(f, c))), ...(vx.conTotal ? [r1(vx.total(f))] : [])]);
    ws.addRow(["Total", ...vx.columnas.map((c) => r1(calculo.filas.reduce((a, f) => a + vx.valor(f, c), 0))), ...(vx.conTotal ? [r1(calculo.filas.reduce((a, f) => a + vx.total(f), 0))] : [])]).font = { bold: true };
    // Todo centrado; la fila Total con el mismo color del encabezado.
    const ultima = ws.rowCount;
    for (let n = 3; n <= ultima; n += 1) {
      ws.getRow(n).eachCell({ includeEmpty: true }, (c) => {
        c.alignment = { horizontal: "center", vertical: "middle" };
        if (n === ultima) {
          c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF166534" } };
          c.font = { bold: true, color: { argb: "FFFFFFFF" } };
        }
      });
    }
    ws.columns.forEach((c, i) => {
      c.width = i === 0 ? 12 : 18;
      if (i > 0) c.numFmt = "#,##0.0";
    });
    return wb.xlsx.writeBuffer();
  };
  const nombreArchivo = (col) => `contenedores-${col ? titulo(col).replace(/[^a-zA-Z0-9-_]+/g, "_") : "por-transportadora"}-${calculo?.filas[0]?.semanaCodigo || ""}.xlsx`;
  const descargar = async () => {
    const buffer = await armarExcel(filtro);
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo(filtro);
    a.click();
    URL.revokeObjectURL(url);
  };
  const aBase64 = (buffer) => {
    const bytes = new Uint8Array(buffer);
    let bin = "";
    for (let k = 0; k < bytes.length; k += 1) bin += String.fromCharCode(bytes[k]);
    return btoa(bin);
  };
  // Transportadoras a las que se puede enviar: la elegida, o todas las que tienen contenedores.
  const destinosEnvio = (filtro ? [filtro] : calculo?.columnas || []).filter((c) => c !== SIN_TRANSP && c !== SIN_FINCA);
  const guardarCorreos = async (transportadoraUuid, correos) => {
    const r = await apiFetch("/pronostico/transportadoras/correos", { method: "PUT", body: JSON.stringify({ transportadoraUuid, correos }) });
    setDatos((d) => ({ ...d, transportadoras: d.transportadoras.map((t) => (t.uuid === transportadoraUuid ? { ...t, correos: r.correos } : t)) }));
  };
  const enviar = async ({ uuids, copia, mensaje }) => {
    const envios = [];
    for (const u of uuids) envios.push({ transportadoraUuid: u, adjunto: { nombre: nombreArchivo(u), base64: aBase64(await armarExcel(u)) } });
    const r = await apiFetch("/pronostico/transportadoras/enviar", { method: "POST", body: JSON.stringify({ envios, copia, mensaje, semana: calculo?.filas[0]?.semanaCodigo || null }) });
    const fallas = r.resultado.filter((x) => !x.ok);
    setAviso(`Enviado a ${r.enviados} transportadora(s).${fallas.length ? ` No se envió a: ${fallas.map((x) => `${x.transportadora || "?"} (${x.error})`).join(", ")}.` : ""}`);
    setEnviarAbierto(false);
  };

  const fincasLista = datos ? Object.entries(datos.fincas).sort((a, b) => a[1].nombre.localeCompare(b[1].nombre)) : [];

  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <button type="button" className="btn btn-link p-0 text-decoration-none text-dark fw-semibold d-flex align-items-center gap-1" onClick={() => setAbierto((v) => !v)}>
          {abierto ? <FiChevronDown /> : <FiChevronRight />} Contenedores por transportadora
        </button>
        {datos && datos.acierto !== null && (
          <span className="small text-secondary" title="Se estima cada una de las últimas semanas con lo programado antes de ella y se compara con la Programación de corte real (contenedores por finca y producto).">
            Acierto del modelo: <strong>{fmt(datos.acierto)} %</strong> ({datos.semanasMedidas} semanas medidas)
          </span>
        )}
      </div>
      {abierto && (
        <div className="mt-2">
          {error && <div className="alert alert-danger py-2 small">{error}</div>}
          <p className="small text-secondary mb-2">
            Los contenedores de cada producto (los de <strong>Cajas por producto</strong>) se reparten entre las fincas que pueden hacerlo, según lo que cada finca ha programado de ese producto en
            Programación de corte (pesa más lo reciente y la misma época del año pasado). Luego se suman por la transportadora de cada finca. El total cuadra con Cajas por producto.
          </p>
          {!datos && !error && <div className="small text-secondary">Cargando...</div>}
          {datos && (
            <>
              {aviso && <div className="alert alert-success py-2 small">{aviso}</div>}
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <div className="d-flex align-items-center gap-2">
                  <span className="small text-secondary">Transportadora</span>
                  <select className="form-select form-select-sm" style={{ width: "auto" }} value={filtro} onChange={(e) => setFiltro(e.target.value)} title="Con una transportadora elegida, las columnas son sus fincas">
                    <option value="">Todas</option>
                    {datos.transportadoras.map((t) => (
                      <option key={t.uuid} value={t.uuid}>
                        {t.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="button" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" onClick={() => setVerAsignacion((v) => !v)}>
                  {verAsignacion ? "Ocultar fincas y transportadoras" : "Fincas y transportadoras"}
                </button>
                <div className="ms-auto" />
                {puedeEditar && calculo?.filas.length > 0 && (
                  <button type="button" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" onClick={() => setEnviarAbierto(true)} title="Enviar a cada transportadora su estimación por correo">
                    <FiSend /> Enviar
                  </button>
                )}
                {calculo?.filas.length > 0 && (
                  <button type="button" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1" onClick={descargar}>
                    <FiDownload /> Descargar Excel
                  </button>
                )}
              </div>
              {!datos.transportadoras.length && <div className="alert alert-warning py-2 small">No hay transportadoras. Sincronízalas en Maestros → Transportadoras.</div>}
              {verAsignacion && (
                <div className="border rounded-3 p-2 mb-3">
                  <table className="table table-sm mb-0 align-middle small">
                    <thead>
                      <tr>
                        <th>Finca</th>
                        <th>Transportadora</th>
                        <th>Mezcla aprendida</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {fincasLista.map(([uuid, f]) => (
                        <Fragment key={uuid}>
                          <tr>
                            <td className="fw-medium">{f.nombre}</td>
                            <td style={{ minWidth: 200 }}>
                              <select className="form-select form-select-sm" value={f.transportadoraUuid || ""} disabled={!puedeEditar} onChange={(e) => asignar(uuid, e.target.value)}>
                                <option value="">Sin transportadora</option>
                                {datos.transportadoras.map((t) => (
                                  <option key={t.uuid} value={t.uuid}>
                                    {t.nombre}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="text-secondary">
                              {f.usaMezclaGeneral && <span className="badge bg-warning-subtle text-warning-emphasis me-1">usa la mezcla general</span>}
                              {Object.entries(f.mezcla)
                                .filter(([p]) => nombreProd.has(p))
                                .sort((a, b) => b[1] - a[1])
                                .map(([p, x]) => `${nombreProd.get(p)} ${fmt(x * 100, 0)} %`)
                                .join(" · ") || "—"}
                            </td>
                            <td className="text-end">
                              <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setProductosDe((v) => (v === uuid ? null : uuid))}>
                                Productos
                              </button>
                            </td>
                          </tr>
                          {productosDe === uuid && (
                            <tr>
                              <td colSpan={4} className="bg-light">
                                <div className="small text-secondary mb-1">Productos que puede hacer esta finca. Vienen de lo programado en los últimos 12 meses; lo corregido a mano se marca con «manual».</div>
                                <div className="d-flex flex-wrap gap-3">
                                  {productos.map((p) => {
                                    const corregido = f.corregidos?.[p.uuid];
                                    const marcado = f.permitidos ? f.permitidos.includes(p.uuid) : true;
                                    return (
                                      <label key={p.uuid} className="form-check-label d-flex align-items-center gap-1">
                                        <input type="checkbox" className="form-check-input m-0" checked={marcado} disabled={!puedeEditar} onChange={(e) => corregir(uuid, p.uuid, e.target.checked)} />
                                        {p.nombre}
                                        {corregido !== undefined && (
                                          <button type="button" className="btn btn-link btn-sm p-0 text-warning-emphasis" title="Quitar la corrección (volver a lo aprendido)" disabled={!puedeEditar} onClick={() => corregir(uuid, p.uuid, null)}>
                                            manual
                                          </button>
                                        )}
                                      </label>
                                    );
                                  })}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {calculo && calculo.filas.length > 0 && (
                <div className="table-responsive" style={{ maxHeight: "60vh" }}>
                  <table className="table table-sm table-hover table-bordered align-middle mb-0 small" style={{ whiteSpace: "nowrap", "--bs-table-border-color": "#b9c9be" }}>
                    <thead style={{ position: "sticky", top: 0, zIndex: 2 }}>
                      <tr>
                        <th className="text-center" style={{ position: "sticky", left: 0, ...encabezado, zIndex: 3, minWidth: 90 }}>
                          Semana
                        </th>
                        {v.columnas.map((c) => (
                          <th key={c} className="text-center" style={{ ...encabezado, minWidth: 120 }}>
                            {v.titulo(c)}
                          </th>
                        ))}
                        {v.conTotal && (
                          <th className="text-center" style={{ ...encabezado, minWidth: 110 }}>
                            Total contenedores
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {calculo.filas.map((f) => (
                        <tr key={f.semanaCodigo}>
                          <td className="fw-semibold text-center" style={{ position: "sticky", left: 0, background: primeraCol, color: "#14532d", zIndex: 1 }}>
                            {f.semanaCodigo}
                          </td>
                          {v.columnas.map((c) => (
                            <td
                              key={c}
                              className={`text-center fw-semibold ${c === SIN_FINCA && f.porTransp[c] ? "text-danger" : ""}`}
                              title={
                                Object.entries(f.detalle[c] || {})
                                      .sort((a, b) => b[1] - a[1])
                                      .map(([n, x]) => `${n}: ${fmt(x)}`)
                                      .join("\n")
                              }
                            >
                              {v.valor(f, c) ? fmt(v.valor(f, c)) : "—"}
                            </td>
                          ))}
                          {v.conTotal && (
                            <td className="text-center fw-bold" style={{ background: pie }}>
                              {fmt(v.total(f))}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot style={{ position: "sticky", bottom: 0 }}>
                      <tr className="fw-bold" style={{ background: pie }}>
                        <td className="text-center" style={{ position: "sticky", left: 0, ...encabezado }}>
                          Total
                        </td>
                        {v.columnas.map((c) => (
                          <td key={c} className="text-center" style={{ background: pie }}>
                            {fmt(calculo.filas.reduce((a, f) => a + v.valor(f, c), 0))}
                          </td>
                        ))}
                        {v.conTotal && (
                          <td className="text-center" style={{ ...encabezado }}>
                            {fmt(calculo.filas.reduce((a, f) => a + v.total(f), 0))}
                          </td>
                        )}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              {enviarAbierto && (
                <EnviarModal transportadoras={datos.transportadoras.filter((t) => destinosEnvio.includes(t.uuid))} onGuardarCorreos={guardarCorreos} onEnviar={enviar} onClose={() => setEnviarAbierto(false)} />
              )}
              {calculo?.columnas.includes(SIN_FINCA) && <div className="small text-danger mt-1">«Sin finca que lo haga»: productos que ninguna finca tiene marcados. Revísalos en «Fincas y transportadoras» → Productos.</div>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Envío por correo: a cada transportadora su Excel (a sus correos, que se pueden editar aquí) y copia a usuarios o correos.
function EnviarModal({ transportadoras, onGuardarCorreos, onEnviar, onClose }) {
  // Desmarcadas (se recuerdan): las demás con correo van marcadas.
  const [excluidas, setExcluidas] = useState(new Set());
  const [listo, setListo] = useState(false);
  const [editando, setEditando] = useState({}); // uuid → texto de correos
  const [copia, setCopia] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [nuevo, setNuevo] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    apiFetch("/pronostico/transportadoras/envio")
      .then((r) => {
        setCopia(r.copia || []);
        setUsuarios(r.usuarios || []);
        setExcluidas(new Set(r.excluidas || []));
        setMensaje(r.mensaje || "");
      })
      .catch(() => {})
      .finally(() => setListo(true));
  }, []);
  // Cada cambio (marcas, copia, mensaje) se guarda solo; el mensaje espera a que dejes de escribir.
  const guardarConfig = useCallback((cambios) => {
    apiFetch("/pronostico/transportadoras/envio", { method: "PUT", body: JSON.stringify(cambios) }).catch((e) => setError(e.message));
  }, []);
  const config = useMemo(() => ({ copia, excluidas: [...excluidas], mensaje }), [copia, excluidas, mensaje]);
  useEffect(() => {
    if (!listo) return undefined;
    const t = setTimeout(() => guardarConfig(config), 600);
    return () => clearTimeout(t);
  }, [config, listo, guardarConfig]);
  const elegidas = new Set(transportadoras.filter((t) => t.correos.length && !excluidas.has(t.uuid)).map((t) => t.uuid));
  const separar = (txt) =>
    txt
      .split(/[\s,;]+/)
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
  const valido = (c) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c);
  const agregarCopia = (lista) => {
    const malos = lista.filter((c) => !valido(c));
    if (malos.length) return setError(`Correo no válido: ${malos.join(", ")}`);
    setError("");
    setCopia((prev) => [...new Set([...prev, ...lista])]);
    setNuevo("");
  };
  const guardar = async (t) => {
    setError("");
    try {
      await onGuardarCorreos(t.uuid, separar(editando[t.uuid] || ""));
      setEditando(({ [t.uuid]: _, ...resto }) => resto);
    } catch (e) {
      setError(e.message);
    }
  };
  const enviar = async () => {
    const uuids = transportadoras.filter((t) => elegidas.has(t.uuid) && t.correos.length).map((t) => t.uuid);
    if (!uuids.length) return setError("Elige al menos una transportadora con correo.");
    const pendientes = nuevo.trim() ? separar(nuevo) : [];
    if (pendientes.some((c) => !valido(c))) return setError("Revisa el correo escrito en copia.");
    setEnviando(true);
    setError("");
    try {
      await onEnviar({ uuids, copia: [...new Set([...copia, ...pendientes])], mensaje: mensaje.trim() || null });
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  };
  return (
    <ModalShell title="Enviar estimación a transportadoras" onClose={onClose}>
      <div className="small text-secondary mb-2">Cada transportadora recibe su Excel con los contenedores por semana de sus fincas.</div>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      <label className="form-label small fw-medium mb-1">Transportadoras</label>
      {transportadoras.length === 0 && <div className="small text-secondary mb-2">No hay transportadoras con fincas asignadas.</div>}
      <div className="border rounded-3 mb-3">
        {transportadoras.map((t) => (
          <div key={t.uuid} className="d-flex flex-wrap align-items-center gap-2 px-2 py-1 border-bottom small">
            <input
              type="checkbox"
              className="form-check-input m-0"
              checked={elegidas.has(t.uuid)}
              disabled={!t.correos.length}
              onChange={(e) =>
                setExcluidas((prev) => {
                  const n = new Set(prev);
                  if (e.target.checked) n.delete(t.uuid);
                  else n.add(t.uuid);
                  return n;
                })
              }
            />
            <span className="fw-medium" style={{ minWidth: 160 }}>
              {t.nombre}
            </span>
            {editando[t.uuid] !== undefined ? (
              <>
                <input className="form-control form-control-sm flex-grow-1" style={{ width: 220 }} value={editando[t.uuid]} placeholder="correo1@..., correo2@..." onChange={(e) => setEditando((x) => ({ ...x, [t.uuid]: e.target.value }))} />
                <button type="button" className="btn btn-link btn-sm p-0" onClick={() => guardar(t)}>
                  Guardar
                </button>
              </>
            ) : (
              <>
                <span className={`flex-grow-1 ${t.correos.length ? "text-secondary" : "text-danger"}`}>{t.correos.length ? t.correos.join(", ") : "Sin correos"}</span>
                <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setEditando((x) => ({ ...x, [t.uuid]: t.correos.join(", ") }))}>
                  Editar correos
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <label className="form-label small fw-medium mb-1">Con copia a</label>
      <div className="d-flex flex-wrap gap-1 mb-2">
        {copia.map((c) => (
          <span key={c} className="badge bg-light text-dark border d-inline-flex align-items-center gap-1">
            {c}
            <button type="button" className="btn-close" style={{ fontSize: "0.5rem" }} aria-label="Quitar" onClick={() => setCopia((x) => x.filter((y) => y !== c))} />
          </span>
        ))}
        {!copia.length && <span className="small text-secondary">Nadie en copia.</span>}
      </div>
      <div className="d-flex gap-2 mb-3">
        <select className="form-select form-select-sm" value="" onChange={(e) => e.target.value && agregarCopia([e.target.value])}>
          <option value="">Agregar un usuario…</option>
          {usuarios
            .filter((u) => !copia.includes(u.email))
            .map((u) => (
              <option key={u.email} value={u.email}>
                {u.nombre} ({u.email})
              </option>
            ))}
        </select>
        <input className="form-control form-control-sm" placeholder="u otro correo" value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && agregarCopia(separar(nuevo))} />
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => agregarCopia(separar(nuevo))}>
          Agregar
        </button>
      </div>
      <label className="form-label small fw-medium mb-1">Mensaje (opcional)</label>
      <textarea className="form-control form-control-sm mb-3" rows={3} value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Si lo dejas vacío se envía un texto estándar." />
      <div className="d-flex justify-content-end gap-2">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-brand btn-sm d-flex align-items-center gap-1" disabled={enviando} onClick={enviar}>
          <FiSend /> {enviando ? "Enviando…" : "Enviar"}
        </button>
      </div>
    </ModalShell>
  );
}
