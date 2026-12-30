"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { FiArrowDownCircle, FiArrowUpCircle, FiCheckCircle, FiChevronDown, FiChevronLeft, FiChevronRight, FiDollarSign, FiDownload, FiEdit2, FiFileText, FiMail, FiMaximize2, FiMinimize2, FiPaperclip, FiPlus, FiPrinter, FiTrash2, FiX, FiZoomIn, FiZoomOut } from "react-icons/fi";
import { apiFetch, apiFetchBlob, apiFetchFormData } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";
import InfoModulo from "@/components/InfoModulo";

const pesos = (n) => `$ ${Number(n || 0).toLocaleString("es-CO", { maximumFractionDigits: 2 })}`;
const fecha = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const hoy = () => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const CONCEPTO_VACIO = { concepto: "", cantidad: "1", valorUnitario: "", subtotal: "" };
const GASTO_VACIO = { uuid: null, fecha: "", conceptos: [{ ...CONCEPTO_VACIO }], proveedor: "", nit: "", tipoDocumento: "FACTURA", medioPago: "EFECTIVO", numeroFactura: "", observacion: "", retenciones: [], archivos: [] };
const TIPOS_RETENCION = { RETEFUENTE: "Retefuente", RETEICA: "ReteICA", RETEIVA: "ReteIVA", OTRA: "Otra" };
const TIPO_DOC = { FACTURA: "Factura", CUENTA_COBRO: "Cuenta de cobro", RECIBO_CAJA: "Recibo de caja menor" };
// Valor de una retención: con porcentaje se calcula sobre el bruto (suma de conceptos); si se escribió el valor, ese.
const valorRetencion = (x, bruto) => (x.modo === "pct" ? Math.round(((bruto * (Number(x.porcentaje) || 0)) / 100) * 100) / 100 : Number(x.valor) || 0);
// Texto escrito que no está en el catálogo (se creará al guardar).
const esNuevo = (lista, texto) => {
  const t = String(texto || "").replace(/\s+/g, " ").trim().toLowerCase();
  return Boolean(t) && !lista.some((x) => x.toLowerCase() === t);
};
const r2 = (n) => Math.round(n * 100) / 100;
const subtotal = (c) => Number(c.subtotal) || 0;
// Cantidad × valor unitario = subtotal: al cambiar uno se recalcula el otro (con el subtotal y la cantidad sale el unitario).
function recalcular(c, campo, valor) {
  const n = { ...c, [campo]: valor };
  const cant = Number(n.cantidad);
  if (campo === "subtotal") {
    if (cant > 0 && Number(valor) > 0) n.valorUnitario = String(r2(Number(valor) / cant));
  } else if (campo === "valorUnitario") {
    n.subtotal = cant > 0 && Number(valor) > 0 ? String(r2(cant * Number(valor))) : "";
  } else if (campo === "cantidad" && cant > 0) {
    if (Number(n.valorUnitario) > 0) n.subtotal = String(r2(cant * Number(n.valorUnitario)));
    else if (Number(n.subtotal) > 0) n.valorUnitario = String(r2(Number(n.subtotal) / cant));
  }
  return n;
}
const totalConceptos = (lista) => lista.reduce((s, c) => s + subtotal(c), 0);

async function abrirBlob(path) {
  const blob = await apiFetchBlob(path);
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Caja menor: el responsable registra los gastos (con foto o PDF de la factura), los agrupa en legalizaciones para pedir
// el reembolso y saca los PDF. Quien administra las cajas ve todas y marca las legalizaciones como reembolsadas.
export default function CajaMenorPage() {
  const [datos, setDatos] = useState(null);
  const [cajaUuid, setCajaUuid] = useState("");
  const [caja, setCaja] = useState(null);
  const [tab, setTab] = useState("gastos");
  const [gastos, setGastos] = useState([]);
  const [legalizaciones, setLegalizaciones] = useState([]);
  const [filtro, setFiltro] = useState({ desde: "", hasta: "", estado: "" });
  const [seleccion, setSeleccion] = useState([]);
  const [gastoForm, setGastoForm] = useState(null);
  const [legalizarForm, setLegalizarForm] = useState(null);
  // Efectivo y cuenta bancaria: historial de movimientos, formulario de retiro/consignación y destino del reembolso.
  const [historial, setHistorial] = useState({ movimientos: [] });
  const [movForm, setMovForm] = useState(null);
  const [reembolsoForm, setReembolsoForm] = useState(null);
  const [error, setError] = useState("");
  // Visor de soportes en un modal (fotos y PDF) en vez de abrir otra pestaña: { lista, idx, url, mime, cargando, error }.
  const [visor, setVisor] = useState(null);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  useEffect(() => {
    const f = () => {
      setPantallaCompleta(Boolean(document.fullscreenElement));
      // El ancho de ajuste cambia con el tamaño de la ventana: se vuelve al 100 %.
      setVisor((v) => (v ? { ...v, zoom: 1, base: 0 } : v));
      setTimeout(() => {
        const img = document.querySelector(".visor-vista img");
        if (img) setVisor((v) => (v ? { ...v, base: img.offsetWidth } : v));
      }, 150);
    };
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  async function verSoporte(lista, idx) {
    const s = lista[idx];
    setVisor((v) => {
      if (v?.url) URL.revokeObjectURL(v.url);
      return { lista, idx, url: null, mime: "", cargando: true, error: "", zoom: 1 };
    });
    try {
      const blob = await apiFetchBlob(`/cajas-menores/soportes/${s.uuid}/archivo`);
      const url = URL.createObjectURL(blob);
      setVisor((v) => (v && v.lista === lista && v.idx === idx ? { ...v, url, mime: blob.type || s.mime || "", cargando: false } : (URL.revokeObjectURL(url), v)));
    } catch (e) {
      setVisor((v) => (v ? { ...v, cargando: false, error: e.message } : v));
    }
  }
  function cerrarVisor() {
    setVisor((v) => {
      if (v?.url) URL.revokeObjectURL(v.url);
      return null;
    });
  }
  const [abiertos, setAbiertos] = useState([]); // gastos con los ítems de la factura desplegados
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    apiFetch("/cajas-menores")
      .then((d) => {
        setDatos(d);
        const activa = d.cajas.find((c) => c.estado) || d.cajas[0];
        if (activa) setCajaUuid(activa.uuid);
      })
      .catch((e) => setError(e.message));
  }, []);

  const cargar = useCallback(async () => {
    if (!cajaUuid) return;
    setError("");
    try {
      const q = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v)).toString();
      const [c, g, l, h] = await Promise.all([
        apiFetch(`/cajas-menores/${cajaUuid}`),
        apiFetch(`/cajas-menores/${cajaUuid}/gastos${q ? `?${q}` : ""}`),
        apiFetch(`/cajas-menores/${cajaUuid}/legalizaciones`),
        apiFetch(`/cajas-menores/${cajaUuid}/movimientos`),
      ]);
      setCaja(c);
      setHistorial(h || { movimientos: [] });
      setGastos(g);
      setLegalizaciones(l);
      setSeleccion([]);
    } catch (e) {
      setError(e.message);
    }
  }, [cajaUuid, filtro]);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const sinLegalizar = useMemo(() => gastos.filter((g) => !g.legalizacion), [gastos]);
  const totalSeleccion = gastos.filter((g) => seleccion.includes(g.uuid)).reduce((s, g) => s + g.valor, 0);

  async function accion(fn) {
    setOcupado(true);
    setError("");
    try {
      await fn();
      await cargar();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setOcupado(false);
    }
  }

  // Conceptos y proveedores ya usados, para escogerlos al escribir (se cargan al abrir el formulario de gasto).
  const [sugerencias, setSugerencias] = useState({ conceptos: [], proveedores: [] });
  const abrirGasto = (form) => {
    setGastoForm(form);
    apiFetch("/cajas-menores/sugerencias").then(setSugerencias).catch(() => {});
  };
  const setConcepto = (i, cambio) => setGastoForm((f) => ({ ...f, conceptos: f.conceptos.map((c, j) => (j === i ? { ...c, ...cambio } : c)) }));
  const elegirProveedor = (valor) =>
    setGastoForm((f) => {
      const p = sugerencias.proveedores.find((x) => x.proveedor.toLowerCase() === valor.trim().toLowerCase());
      return { ...f, proveedor: valor, nit: p?.nit && !f.nit ? p.nit : f.nit };
    });

  // NIT primero: si es de un proveedor del catálogo, se llena su nombre (se compara sin puntos, espacios ni guion).
  const sinFormato = (n) => String(n || "").replace(/[\s.-]/g, "").toUpperCase();
  const elegirNit = (valor, alSalir = false) =>
    setGastoForm((f) => {
      const p = sinFormato(valor) && sugerencias.proveedores.find((x) => sinFormato(x.nit) === sinFormato(valor));
      if (p) return { ...f, nit: alSalir ? p.nit : valor, proveedor: p.proveedor };
      return { ...f, nit: valor };
    });

  // NIT que ya es de otro proveedor del catálogo (con un nombre distinto al escrito): no deja guardar.
  const nitDeOtro = (() => {
    if (!gastoForm || !sinFormato(gastoForm.nit) || !gastoForm.proveedor?.trim()) return null;
    const p = sugerencias.proveedores.find((x) => sinFormato(x.nit) === sinFormato(gastoForm.nit));
    return p && p.proveedor.toLowerCase() !== gastoForm.proveedor.trim().toLowerCase() ? p : null;
  })();

  const brutoForm = gastoForm ? totalConceptos(gastoForm.conceptos) : 0;
  const retencionesForm = gastoForm ? gastoForm.retenciones.reduce((t, x) => t + valorRetencion(x, brutoForm), 0) : 0;
  const totalAPagar = Math.round((brutoForm - retencionesForm) * 100) / 100;

  async function guardarGasto(e) {
    e.preventDefault();
    const f = gastoForm;
    if (nitDeOtro) {
      setError(`El NIT ${f.nit} ya es del proveedor «${nitDeOtro.proveedor}». Escoge ese proveedor o corrige el NIT.`);
      return;
    }
    // Retenciones: por porcentaje (el servidor lo calcula sobre el bruto) o por valor escrito.
    const retenciones = f.retenciones
      .filter((x) => (x.modo === "pct" ? Number(x.porcentaje) > 0 : Number(x.valor) > 0))
      .map((x) => ({ tipo: x.tipo, descripcion: x.descripcion || null, ...(x.modo === "pct" ? { porcentaje: Number(x.porcentaje) } : { valor: Number(x.valor) }) }));
    const conceptos = f.conceptos
      .filter((c) => c.concepto.trim() || c.valorUnitario || c.subtotal)
      .map((c) => ({ concepto: c.concepto.trim(), cantidad: Number(c.cantidad) || 1, valorUnitario: Number(c.valorUnitario), valor: Number(c.subtotal) }));
    const ok = await accion(async () => {
      if (f.uuid) {
        await apiFetch(`/cajas-menores/gastos/${f.uuid}`, {
          method: "PUT",
          body: JSON.stringify({ fecha: f.fecha, conceptos, retenciones, tipoDocumento: f.tipoDocumento, medioPago: f.medioPago || "EFECTIVO", proveedor: f.proveedor, nit: f.nit, numeroFactura: f.numeroFactura, observacion: f.observacion }),
        });
        if (f.archivos.length) {
          const fd = new FormData();
          f.archivos.forEach((a) => fd.append("soportes", a));
          await apiFetchFormData(`/cajas-menores/gastos/${f.uuid}/soportes`, fd);
        }
      } else {
        const fd = new FormData();
        for (const k of ["fecha", "proveedor", "nit", "numeroFactura", "observacion"]) if (String(f[k] ?? "").trim()) fd.append(k, f[k]);
        fd.append("conceptos", JSON.stringify(conceptos));
        fd.append("retenciones", JSON.stringify(retenciones));
        fd.append("tipoDocumento", f.tipoDocumento);
        fd.append("medioPago", f.medioPago || "EFECTIVO");
        f.archivos.forEach((a) => fd.append("soportes", a));
        await apiFetchFormData(`/cajas-menores/${cajaUuid}/gastos`, fd);
      }
    });
    if (ok) setGastoForm(null);
  }

  async function crearLegalizacion(e) {
    e.preventDefault();
    const ok = await accion(() =>
      apiFetch(`/cajas-menores/${cajaUuid}/legalizaciones`, {
        method: "POST",
        body: JSON.stringify({ gastoUuids: seleccion.length ? seleccion : sinLegalizar.map((g) => g.uuid), observacion: legalizarForm.observacion || null }),
      }),
    );
    if (ok) {
      setLegalizarForm(null);
      setTab("legalizaciones");
    }
  }

  const sinCajas = datos && datos.cajas.length === 0;

  return (
    <RequirePermission code="menu.caja_menor">
      <div className="px-2 px-md-3 py-2">
        <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
          <div>
            <h1 className="h4 fw-bold mb-0 d-flex align-items-center gap-2">
              <FiDollarSign /> Caja menor <InfoModulo titulo="Caja menor" />
            </h1>
            <p className="text-secondary small mb-0">Registra los gastos con su soporte y agrúpalos en una legalización para pedir el reembolso.</p>
          </div>
          {datos && datos.cajas.length > 1 && (
            <select className="form-select form-select-sm" style={{ minWidth: 240, maxWidth: 360 }} value={cajaUuid} onChange={(e) => setCajaUuid(e.target.value)}>
              {datos.cajas.map((c) => (
                <option key={c.uuid} value={c.uuid}>
                  {c.nombre}
                  {c.responsable && datos.esGestor ? ` — ${c.responsable.nombre}` : ""}
                  {c.estado ? "" : " (inactiva)"}
                </option>
              ))}
            </select>
          )}
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {sinCajas && <div className="alert alert-light border small">No tienes cajas menores asignadas.</div>}

        {caja && (
          <>
            <div className="card border-0 shadow-sm rounded-3 mb-2">
              <div className="card-body py-2 px-3 d-flex flex-wrap align-items-center gap-3 small">
                <span>
                  <strong>{caja.nombre}</strong> <span className="text-secondary">· {caja.responsable?.nombre || "—"}</span>
                  {!caja.estado && <span className="text-danger"> · Inactiva</span>}
                </span>
                <span className="text-secondary">Fondo <strong className="text-body">{pesos(caja.montoFondo)}</strong></span>
                <span className="text-secondary">
                  Saldo <strong className={caja.saldo < caja.montoFondo * 0.2 ? "text-danger" : "text-success"}>{pesos(caja.saldo)}</strong>
                </span>
                {caja.efectivo !== null && (
                  <>
                    <span className="text-secondary">Efectivo <strong className="text-body">{pesos(caja.efectivo)}</strong></span>
                    <span className="text-secondary">Cuenta bancaria <strong className="text-body">{pesos(caja.banco)}</strong></span>
                  </>
                )}
                <span className="text-secondary">Sin legalizar <strong className="text-warning">{pesos(caja.sinLegalizar)}</strong></span>
                <span className="text-secondary">Por reembolsar <strong className="text-primary">{pesos(caja.porReembolsar)}</strong></span>
              </div>
            </div>

            <div className="card border-0 shadow-sm rounded-3 mb-2">
              <div className="card-body py-2 px-3 d-flex flex-wrap gap-2 align-items-center">
                <ul className="nav nav-pills small flex-nowrap">
                  {[["gastos", `Gastos (${gastos.length})`], ["legalizaciones", `Legalizaciones (${legalizaciones.length})`], ["movimientos", "Movimientos"]].map(([k, t]) => (
                    <li key={k} className="nav-item">
                      <button type="button" className={`nav-link rounded-1 py-1 px-3 ${tab === k ? "active" : "text-secondary"}`} style={tab === k ? { background: "#15803d" } : undefined} onClick={() => setTab(k)}>
                        {t}
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="vr d-none d-md-block mx-1" />
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-secondary">Desde</span>
                  <input type="date" className="form-control form-control-sm" style={{ width: 140 }} value={filtro.desde} onChange={(e) => setFiltro({ ...filtro, desde: e.target.value })} />
                </div>
                <div className="d-flex align-items-center gap-1">
                  <span className="small text-secondary">Hasta</span>
                  <input type="date" className="form-control form-control-sm" style={{ width: 140 }} value={filtro.hasta} onChange={(e) => setFiltro({ ...filtro, hasta: e.target.value })} />
                </div>
                {tab === "gastos" && (
                  <select className="form-select form-select-sm" style={{ width: 150 }} value={filtro.estado} onChange={(e) => setFiltro({ ...filtro, estado: e.target.value })}>
                    <option value="">Todos</option>
                    <option value="SIN_LEGALIZAR">Sin legalizar</option>
                    <option value="LEGALIZADO">Legalizados</option>
                  </select>
                )}
                <div className="ms-auto d-flex gap-2 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm d-flex align-items-center gap-1 rounded-1"
                    onClick={() => {
                      const q = new URLSearchParams(Object.entries({ desde: filtro.desde, hasta: filtro.hasta }).filter(([, v]) => v)).toString();
                      abrirBlob(`/cajas-menores/${cajaUuid}/reporte/pdf${q ? `?${q}` : ""}`).catch((e) => setError(e.message));
                    }}
                  >
                    <FiPrinter /> Reporte PDF
                  </button>
                  {tab === "gastos" && sinLegalizar.length > 0 && (
                    <button type="button" className="btn btn-outline-primary btn-sm d-flex align-items-center gap-1 rounded-1" disabled={ocupado} onClick={() => setLegalizarForm({ observacion: "" })}>
                      <FiFileText /> Legalizar {seleccion.length ? `${seleccion.length} seleccionados` : "todos"}
                    </button>
                  )}
                  {tab === "movimientos" && caja.estado && (
                    <button type="button" className="btn btn-brand btn-sm d-flex align-items-center gap-1 rounded-1" onClick={() => setMovForm({ tipo: "RETIRO", valor: "", fecha: hoy(), observacion: "", archivo: null })}>
                      <FiPlus /> Retiro / Consignación
                    </button>
                  )}
                  {tab === "gastos" && caja.estado && (
                    <button type="button" className="btn btn-brand btn-sm d-flex align-items-center gap-1 rounded-1" onClick={() => abrirGasto({ ...GASTO_VACIO, fecha: hoy() })}>
                      <FiPlus /> Nuevo gasto
                    </button>
                  )}
                </div>
              </div>
            </div>

            {tab === "gastos" ? (
              <div className="card border-0 shadow-sm rounded-3">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 tabla-compacta">
                    <thead className="table-light small text-secondary">
                      <tr>
                        <th style={{ width: 30 }}>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            title="Seleccionar los gastos sin legalizar"
                            checked={sinLegalizar.length > 0 && seleccion.length === sinLegalizar.length}
                            onChange={(e) => setSeleccion(e.target.checked ? sinLegalizar.map((g) => g.uuid) : [])}
                          />
                        </th>
                        <th className="fw-medium">Fecha</th>
                        <th className="fw-medium">Concepto</th>
                        <th className="fw-medium">Proveedor</th>
                        <th className="fw-medium">Documento</th>
                        <th className="fw-medium">Soportes</th>
                        <th className="fw-medium">Legalización</th>
                        <th className="fw-medium text-end">Valor</th>
                        <th style={{ width: 60 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {gastos.length === 0 && (
                        <tr>
                          <td colSpan={9} className="text-center text-secondary small py-3">No hay gastos registrados.</td>
                        </tr>
                      )}
                      {gastos.map((g) => {
                        const conDetalle = g.conceptos?.length > 1 || g.conceptos?.[0]?.cantidad > 1 || Boolean(g.observacion) || g.soportes.length > 0 || g.retenciones?.length > 0;
                        const abierto = abiertos.includes(g.uuid);
                        return (
                        <Fragment key={g.uuid}>
                        <tr>
                          <td>
                            {!g.legalizacion && (
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={seleccion.includes(g.uuid)}
                                onChange={(e) => setSeleccion((s) => (e.target.checked ? [...s, g.uuid] : s.filter((x) => x !== g.uuid)))}
                              />
                            )}
                          </td>
                          <td className="text-nowrap">{fecha(g.fecha)}</td>
                          <td>
                            {conDetalle ? (
                              <button
                                type="button"
                                className="btn btn-link btn-sm p-0 text-start text-decoration-none text-body d-flex align-items-start gap-1"
                                title={abierto ? "Ocultar los ítems de la factura" : "Ver los ítems de la factura"}
                                onClick={() => setAbiertos((x) => (abierto ? x.filter((u) => u !== g.uuid) : [...x, g.uuid]))}
                              >
                                {abierto ? <FiChevronDown className="mt-1 flex-shrink-0" /> : <FiChevronRight className="mt-1 flex-shrink-0" />}
                                <span>
                                  {g.conceptos?.[0]?.concepto ?? g.concepto}
                                  {g.conceptos?.length > 1 && <span className="text-secondary small"> y {g.conceptos.length - 1} más</span>}
                                </span>
                              </button>
                            ) : (
                              g.concepto
                            )}
                          </td>
                          <td className="small">
                            {g.proveedor || "—"}
                            {g.nit ? <span className="text-secondary"> · NIT {g.nit}</span> : null}
                          </td>
                          <td className="small text-nowrap">
                            {g.tipoDocumento === "CUENTA_COBRO" ? <span className="text-secondary">Cta. cobro </span> : g.tipoDocumento === "RECIBO_CAJA" ? <span className="text-secondary">Recibo </span> : null}
                            {g.numeroFactura || (g.tipoDocumento && g.tipoDocumento !== "FACTURA" ? "" : "—")}
                            {g.totalRetenciones > 0 && <div className="text-secondary">Ret. {pesos(g.totalRetenciones)}</div>}
                          </td>
                          <td className="small">
                            {g.soportes.length === 0 && <span className="text-danger">Sin soporte</span>}
                            {g.soportes.map((s) => (
                              <button
                                key={s.uuid}
                                type="button"
                                className="btn btn-link btn-sm p-0 me-2 text-decoration-none"
                                title={`Abrir ${s.nombre || "soporte"}`}
                                onClick={() => verSoporte(g.soportes, g.soportes.indexOf(s))}
                              >
                                <FiPaperclip size={15} />
                              </button>
                            ))}
                          </td>
                          <td className="small">
                            {g.legalizacion ? (
                              <span className={g.legalizacion.estado === "REEMBOLSADA" ? "text-success" : "text-primary"}>
                                N.° {g.legalizacion.numero} · {g.legalizacion.estado === "REEMBOLSADA" ? "Reembolsada" : "Pendiente"}
                              </span>
                            ) : (
                              <span className="text-warning">Sin legalizar</span>
                            )}
                          </td>
                          <td className="text-end fw-medium text-nowrap">
                            {pesos(g.valor)}
                            {g.medioPago === "BANCO" && <div className="small fw-normal text-secondary">Desde la cuenta</div>}
                          </td>
                          <td className="text-end text-nowrap celda-acciones">
                            {!g.legalizacion && (
                              <>
                                <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2 rounded-1" title="Editar" onClick={() => abrirGasto({ ...g, conceptos: g.conceptos?.length ? g.conceptos.map((c) => ({ concepto: c.concepto, cantidad: String(c.cantidad ?? 1), valorUnitario: String(c.valorUnitario ?? c.valor), subtotal: String(c.valor) })) : [{ concepto: g.concepto, cantidad: "1", valorUnitario: String(g.valor), subtotal: String(g.valor) }], proveedor: g.proveedor || "", nit: g.nit || "", tipoDocumento: g.tipoDocumento || "FACTURA", numeroFactura: g.numeroFactura || "", observacion: g.observacion || "", retenciones: (g.retenciones || []).map((x) => ({ tipo: x.tipo, descripcion: x.descripcion || "", modo: x.porcentaje !== null ? "pct" : "valor", porcentaje: x.porcentaje !== null ? String(x.porcentaje) : "", valor: String(x.valor) })), archivos: [] })}>
                                  <FiEdit2 />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm text-danger p-0 rounded-1"
                                  title="Eliminar"
                                  disabled={ocupado}
                                  onClick={() => confirm(`¿Eliminar el gasto "${g.concepto}"?`) && accion(() => apiFetch(`/cajas-menores/gastos/${g.uuid}`, { method: "DELETE" }))}
                                >
                                  <FiTrash2 />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                        {conDetalle && abierto && (
                          <tr className="table-light">
                            <td />
                            <td colSpan={8} className="py-2">
                              <table className="table table-sm mb-0 small bg-white" style={{ maxWidth: 640 }}>
                                <thead className="text-secondary">
                                  <tr>
                                    <th className="fw-medium">Ítem</th>
                                    <th className="fw-medium text-end">Cantidad</th>
                                    <th className="fw-medium text-end">Valor unitario</th>
                                    <th className="fw-medium text-end">Subtotal</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(g.conceptos || []).map((c, i) => (
                                    <tr key={i}>
                                      <td>{c.concepto}</td>
                                      <td className="text-end">{Number(c.cantidad).toLocaleString("es-CO")}</td>
                                      <td className="text-end">{pesos(c.valorUnitario)}</td>
                                      <td className="text-end fw-medium">{pesos(c.valor)}</td>
                                    </tr>
                                  ))}
                                  {g.retenciones?.length > 0 && (
                                    <>
                                      <tr>
                                        <td colSpan={3} className="text-end text-secondary">Subtotal</td>
                                        <td className="text-end">{pesos(g.valorBruto)}</td>
                                      </tr>
                                      {g.retenciones.map((x, i) => (
                                        <tr key={`r${i}`}>
                                          <td colSpan={3} className="text-end text-secondary">
                                            {TIPOS_RETENCION[x.tipo] || x.tipo}
                                            {x.descripcion ? ` (${x.descripcion})` : ""}
                                            {x.porcentaje !== null ? ` ${x.porcentaje} %` : ""}
                                          </td>
                                          <td className="text-end text-danger">− {pesos(x.valor)}</td>
                                        </tr>
                                      ))}
                                    </>
                                  )}
                                  <tr>
                                    <td colSpan={3} className="text-end text-secondary">{g.retenciones?.length > 0 ? "Total pagado" : "Total"}</td>
                                    <td className="text-end fw-bold">{pesos(g.valor)}</td>
                                  </tr>
                                </tbody>
                              </table>
                              {g.observacion && (
                                <div className="small mt-2">
                                  <span className="text-secondary">Observaciones:</span> {g.observacion}
                                </div>
                              )}
                              {g.soportes.length > 0 && (
                                <div className="small mt-2 d-flex flex-wrap gap-2 align-items-center">
                                  <span className="text-secondary">Soportes:</span>
                                  {g.soportes.map((s) => (
                                    <span key={s.uuid} className="text-nowrap">
                                      <button type="button" className="btn btn-link btn-sm p-0" onClick={() => verSoporte(g.soportes, g.soportes.indexOf(s))}>
                                        <FiPaperclip /> {s.nombre || "Soporte"}
                                      </button>
                                      {!g.legalizacion && (
                                        <button
                                          type="button"
                                          className="btn btn-link btn-sm p-0 ms-1 text-danger"
                                          title="Quitar soporte"
                                          onClick={() => confirm("¿Quitar este soporte?") && accion(() => apiFetch(`/cajas-menores/soportes/${s.uuid}`, { method: "DELETE" }))}
                                        >
                                          <FiX />
                                        </button>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                        </Fragment>
                        );
                      })}
                    </tbody>
                    {gastos.length > 0 && (
                      <tfoot className="table-light">
                        <tr>
                          <td colSpan={7} className="text-end small fw-medium">
                            {seleccion.length ? `Seleccionados: ${pesos(totalSeleccion)} · ` : ""}Total
                          </td>
                          <td className="text-end fw-bold text-nowrap">{pesos(gastos.reduce((s, g) => s + g.valor, 0))}</td>
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            ) : tab === "movimientos" ? (
              <div className="card border-0 shadow-sm rounded-3">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 tabla-compacta">
                    <thead className="table-light small text-secondary">
                      <tr>
                        <th className="fw-medium">Fecha</th>
                        <th className="fw-medium">Movimiento</th>
                        <th className="fw-medium">Registró</th>
                        <th className="fw-medium text-end">Efectivo</th>
                        <th className="fw-medium text-end">Cuenta bancaria</th>
                        <th className="fw-medium text-end">Saldo efectivo</th>
                        <th className="fw-medium text-end">Saldo cuenta</th>
                        <th className="fw-medium text-end">Saldo total</th>
                        <th style={{ width: 60 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {historial.movimientos.map((m, i) => {
                        const valor = (v) => (v ? <span className={v > 0 ? "text-success" : "text-danger"}>{v > 0 ? "+" : "−"}{pesos(Math.abs(v))}</span> : null);
                        return (
                          <tr key={m.uuid || `i-${i}`} className={m.tipo === "INICIAL" ? "table-light" : ""}>
                            <td className="text-nowrap">{fecha(m.fecha)}</td>
                            <td className="small">
                              {m.tipo === "RETIRO" && <FiArrowDownCircle className="text-primary me-1" />}
                              {m.tipo === "CONSIGNACION" && <FiArrowUpCircle className="text-primary me-1" />}
                              {m.descripcion}
                            </td>
                            <td className="small">{m.por || ""}</td>
                            <td className="text-end text-nowrap">{m.tipo === "INICIAL" ? pesos(m.efectivo) : valor(m.efectivo)}</td>
                            <td className="text-end text-nowrap">{m.tipo === "INICIAL" ? pesos(m.banco) : valor(m.banco)}</td>
                            <td className="text-end text-nowrap">{pesos(m.saldoEfectivo)}</td>
                            <td className="text-end text-nowrap">{pesos(m.saldoBanco)}</td>
                            <td className="text-end text-nowrap fw-medium">{pesos(m.saldoTotal)}</td>
                            <td className="text-end text-nowrap celda-acciones">
                              {m.soporte && (
                                <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2 rounded-1" title="Ver comprobante" onClick={() => abrirBlob(`/cajas-menores/movimientos/${m.uuid}/soporte`).catch((e) => setError(e.message))}>
                                  <FiPaperclip />
                                </button>
                              )}
                              {m.puedeQuitar && (
                                <button
                                  type="button"
                                  className="btn btn-link btn-sm text-danger p-0 rounded-1"
                                  title="Quitar este movimiento"
                                  disabled={ocupado}
                                  onClick={() => confirm("¿Quitar este movimiento? El dinero vuelve al bolsillo de donde salió.") && accion(() => apiFetch(`/cajas-menores/movimientos/${m.uuid}`, { method: "DELETE" }))}
                                >
                                  <FiTrash2 />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="card border-0 shadow-sm rounded-3">
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 tabla-compacta">
                    <thead className="table-light small text-secondary">
                      <tr>
                        <th className="fw-medium">N.°</th>
                        <th className="fw-medium">Fecha</th>
                        <th className="fw-medium text-center">Gastos</th>
                        <th className="fw-medium">Estado</th>
                        <th className="fw-medium">Elaborada por</th>
                        <th className="fw-medium">Observación</th>
                        <th className="fw-medium text-end">Total</th>
                        <th style={{ width: 90 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {legalizaciones.length === 0 && (
                        <tr>
                          <td colSpan={8} className="text-center text-secondary small py-3">No hay legalizaciones.</td>
                        </tr>
                      )}
                      {legalizaciones.map((l) => (
                        <tr key={l.uuid}>
                          <td className="fw-medium">{l.numero}</td>
                          <td>{fecha(l.fecha)}</td>
                          <td className="text-center">{l.cantidadGastos}</td>
                          <td className="small">
                            {l.estado === "REEMBOLSADA" ? (
                              <span className="text-success" title={l.reembolsadoPor ? `Por ${l.reembolsadoPor}` : ""}>
                                Reembolsada {l.reembolsadoEn ? `el ${fecha(l.reembolsadoEn)}` : ""}
                                {l.reembolsoDestino === "BANCO" ? " · a la cuenta" : l.reembolsoDestino === "EFECTIVO" ? " · en efectivo" : ""}
                              </span>
                            ) : (
                              <span className="text-primary">Pendiente de reembolso</span>
                            )}
                          </td>
                          <td className="small">{l.creadoPor || "—"}</td>
                          <td className="small">{l.observacion || ""}</td>
                          <td className="text-end fw-medium text-nowrap">{pesos(l.total)}</td>
                          <td className="text-end text-nowrap celda-acciones">
                            <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2 rounded-1" title="Ver PDF" onClick={() => abrirBlob(`/cajas-menores/legalizaciones/${l.uuid}/pdf`).catch((e) => setError(e.message))}>
                              <FiFileText />
                            </button>
                            <button
                              type="button"
                              className={`btn btn-link btn-sm p-0 me-2 rounded-1 ${l.correoEnviadoEn ? "text-success" : "text-secondary"}`}
                              title={l.correoEnviadoEn ? `Enviada por correo el ${fecha(l.correoEnviadoEn)}. Clic para reenviar.` : "Enviar el PDF por correo"}
                              disabled={ocupado}
                              onClick={() => {
                                if (!confirm(`¿Enviar por correo el PDF de la legalización N.° ${l.numero}${l.correoEnviadoEn ? " otra vez" : ""}?\n\nVa a los correos configurados en la caja, con copia al responsable y a los usuarios de la caja.`)) return;
                                accion(async () => {
                                  const r = await apiFetch(`/cajas-menores/legalizaciones/${l.uuid}/correo`, { method: "POST" });
                                  alert(`Correo enviado a ${r.para.join(", ")}${r.cc?.length ? `\nCopia: ${r.cc.join(", ")}` : ""}`);
                                });
                              }}
                            >
                              <FiMail />
                            </button>
                            {l.estado === "PENDIENTE" && datos?.esGestor && (
                              <button
                                type="button"
                                className="btn btn-link btn-sm text-success p-0 me-2 rounded-1"
                                title="Marcar como reembolsada (repone el fondo)"
                                disabled={ocupado}
                                onClick={() => setReembolsoForm({ uuid: l.uuid, numero: l.numero, total: l.total, destino: "BANCO" })}
                              >
                                <FiCheckCircle />
                              </button>
                            )}
                            {l.estado === "PENDIENTE" && (
                              <button
                                type="button"
                                className="btn btn-link btn-sm text-danger p-0 rounded-1"
                                title="Quitar la legalización (sus gastos vuelven a quedar sin legalizar)"
                                disabled={ocupado}
                                onClick={() => confirm(`¿Quitar la legalización N.° ${l.numero}? Sus gastos vuelven a quedar sin legalizar.`) && accion(() => apiFetch(`/cajas-menores/legalizaciones/${l.uuid}`, { method: "DELETE" }))}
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
            )}
          </>
        )}

        {visor && (() => {
          const s = visor.lista[visor.idx];
          const esPdf = visor.mime === "application/pdf";
          const zoom = (f) => setVisor((v) => ({ ...v, zoom: Math.min(6, Math.max(0.25, f(v.zoom))) }));
          return (
            <ModalShell title={`Soporte ${visor.lista.length > 1 ? `${visor.idx + 1} de ${visor.lista.length}` : ""}`} onClose={cerrarVisor} width="60rem">
              <style>{`
                .visor-panel{display:flex;flex-direction:column;gap:.5rem}
                .visor-barra{display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap}
                .visor-grupo{display:inline-flex;align-items:center;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:.5rem;padding:2px}
                .visor-btn{border:0;background:transparent;color:#334155;min-width:30px;height:28px;border-radius:.375rem;display:inline-flex;align-items:center;justify-content:center;gap:.3rem;font-size:.8rem;padding:0 .45rem;text-decoration:none}
                .visor-btn:hover:not(:disabled){background:#fff;color:#166534;box-shadow:0 1px 2px #0000001a}
                .visor-btn:disabled{opacity:.35}
                .visor-zoom{min-width:3.2rem;font-variant-numeric:tabular-nums;font-weight:600}
                .visor-vista{background:#f1f5f9;min-height:60vh;max-height:76vh;overflow:auto;display:flex;border-radius:.5rem}
                .visor-panel:fullscreen{background:rgba(0,0,0,.88);padding:.75rem 1rem}
                .visor-panel:fullscreen .visor-vista{background:transparent;max-height:none;flex:1;min-height:0}
                .visor-panel:fullscreen .visor-nombre{color:#e5e7eb}
                .visor-panel:fullscreen .visor-grupo{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.18)}
                .visor-panel:fullscreen .visor-btn{color:#f1f5f9}
                .visor-panel:fullscreen .visor-btn:hover:not(:disabled){background:rgba(255,255,255,.18);color:#fff;box-shadow:none}
                .visor-panel:fullscreen .visor-vista img.ajustada{max-height:calc(100vh - 5rem)!important}
              `}</style>
              <div id="visor-panel" className="visor-panel p-2">
                <div className="visor-barra">
                  <span className="visor-nombre small text-secondary text-truncate" style={{ maxWidth: "40%" }} title={s?.nombre || ""}>
                    <FiPaperclip className="me-1" />
                    {s?.nombre || ""}
                  </span>
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    {visor.lista.length > 1 && (
                      <div className="visor-grupo">
                        <button type="button" className="visor-btn" title="Anterior" disabled={visor.idx === 0} onClick={() => verSoporte(visor.lista, visor.idx - 1)}>
                          <FiChevronLeft />
                        </button>
                        <span className="small px-1 visor-nombre">
                          {visor.idx + 1}/{visor.lista.length}
                        </span>
                        <button type="button" className="visor-btn" title="Siguiente" disabled={visor.idx === visor.lista.length - 1} onClick={() => verSoporte(visor.lista, visor.idx + 1)}>
                          <FiChevronRight />
                        </button>
                      </div>
                    )}
                    {visor.url && !esPdf && (
                      <div className="visor-grupo">
                        <button type="button" className="visor-btn" title="Alejar" onClick={() => zoom((z) => z / 1.25)}>
                          <FiZoomOut />
                        </button>
                        <button type="button" className="visor-btn visor-zoom" title="Ajustar a la ventana" onClick={() => zoom(() => 1)}>
                          {Math.round(visor.zoom * 100)}%
                        </button>
                        <button type="button" className="visor-btn" title="Acercar" onClick={() => zoom((z) => z * 1.25)}>
                          <FiZoomIn />
                        </button>
                      </div>
                    )}
                    {visor.url && (
                      <div className="visor-grupo">
                        <button
                          type="button"
                          className="visor-btn"
                          title={pantallaCompleta ? "Salir de pantalla completa (Esc)" : "Pantalla completa"}
                          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.getElementById("visor-panel")?.requestFullscreen?.())?.catch?.(() => {})}
                        >
                          {pantallaCompleta ? <FiMinimize2 /> : <FiMaximize2 />}
                        </button>
                        <a className="visor-btn" href={visor.url} download={s?.nombre || "soporte"} title="Descargar">
                          <FiDownload />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
                {/* Con zoom la imagen se desplaza dentro del recuadro; Ctrl + rueda del mouse acerca o aleja; doble clic alterna 100 % / 200 %. */}
                <div
                  className="visor-vista"
                  style={{ alignItems: visor.zoom > 1 ? "flex-start" : "center", justifyContent: visor.zoom > 1 ? "flex-start" : "center" }}
                  onWheel={(e) => {
                    if (esPdf || !e.ctrlKey) return;
                    e.preventDefault();
                    zoom((z) => z * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
                  }}
                >
                  {visor.cargando && <span className="small text-secondary m-auto">Cargando...</span>}
                  {visor.error && <span className="small text-danger m-auto">{visor.error}</span>}
                  {visor.url && esPdf && <iframe title="Soporte" src={visor.url} style={{ width: "100%", minHeight: pantallaCompleta ? "calc(100vh - 5rem)" : "74vh", border: 0 }} />}
                  {visor.url && !esPdf && (
                    <img
                      src={visor.url}
                      alt={s?.nombre || "Soporte"}
                      className={visor.zoom === 1 ? "ajustada" : ""}
                      // Ancho con que la imagen cabe en la ventana: el zoom parte de ahí y escala ancho y alto por igual.
                      onLoad={(e) => {
                        const ancho = e.currentTarget.offsetWidth;
                        setVisor((v) => (v ? { ...v, base: ancho } : v));
                      }}
                      onDoubleClick={() => zoom((z) => (z > 1 ? 1 : 2))}
                      style={
                        visor.zoom === 1
                          ? { maxWidth: "100%", maxHeight: pantallaCompleta ? "calc(100vh - 5rem)" : "74vh", objectFit: "contain", cursor: "zoom-in" }
                          : { width: `${(visor.base || 600) * visor.zoom}px`, height: "auto", maxWidth: "none", maxHeight: "none", flexShrink: 0, cursor: "zoom-out", margin: "auto" }
                      }
                    />
                  )}
                </div>
              </div>
            </ModalShell>
          );
        })()}

        {gastoForm && (
          <ModalShell title={gastoForm.uuid ? "Editar gasto" : "Nuevo gasto"} onClose={() => setGastoForm(null)} width="52rem">
            <form className="p-3" onSubmit={guardarGasto}>
              <style>{`
                .cm-sec{font-size:.72rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#166534;border-bottom:1px solid #d1d5db;padding-bottom:.2rem;margin:.9rem 0 .5rem}
                .cm-grid{border:1px solid #8a9199;border-radius:.375rem;overflow:hidden}
                .cm-grid .cm-fila{display:flex;align-items:stretch;border-top:1px solid #8a9199}
                .cm-grid .cm-fila:first-child{border-top:0}
                .cm-grid .cm-cab{background:#166534;color:#fff;font-size:.75rem;font-weight:600}
                .cm-grid .cm-cab>div{padding:.3rem .5rem}
                .cm-grid .cm-c{border-left:1px solid #8a9199;display:flex;align-items:center}
                .cm-grid .cm-c:first-child{border-left:0}
                .cm-grid input,.cm-grid select{border:0;border-radius:0;box-shadow:none;background-color:transparent;height:100%;min-height:2rem}
                .cm-grid input:focus,.cm-grid select:focus{box-shadow:inset 0 0 0 2px #16653480;background-color:#fff}
                .cm-grid .cm-cab .cm-c{border-left-color:#ffffff55}
              `}</style>
              {error && <div className="alert alert-danger py-1 small">{error}</div>}

              <div className="cm-sec mt-0">Documento</div>
              <div className="row g-2">
                <div className="col-6 col-sm-3">
                  <label className="form-label small fw-medium mb-1">Fecha</label>
                  <input type="date" className="form-control form-control-sm" required max={hoy()} value={gastoForm.fecha} onChange={(e) => setGastoForm({ ...gastoForm, fecha: e.target.value })} />
                </div>
                <div className="col-6 col-sm-3">
                  <label className="form-label small fw-medium mb-1">Tipo de documento</label>
                  <select className="form-select form-select-sm" value={gastoForm.tipoDocumento} onChange={(e) => setGastoForm({ ...gastoForm, tipoDocumento: e.target.value })}>
                    <option value="FACTURA">Factura</option>
                    <option value="CUENTA_COBRO">Cuenta de cobro</option>
                    <option value="RECIBO_CAJA">Recibo de caja menor</option>
                  </select>
                </div>
                <div className="col-6 col-sm-3">
                  <label className="form-label small fw-medium mb-1">{gastoForm.tipoDocumento === "CUENTA_COBRO" ? "N.° cuenta de cobro" : gastoForm.tipoDocumento === "RECIBO_CAJA" ? "N.° recibo" : "N.° factura"}</label>
                  <input className="form-control form-control-sm" maxLength={50} value={gastoForm.numeroFactura} onChange={(e) => setGastoForm({ ...gastoForm, numeroFactura: e.target.value })} />
                </div>
                <div className="col-6 col-sm-3">
                  <label className="form-label small fw-medium mb-1">Pagado con</label>
                  <select className="form-select form-select-sm" value={gastoForm.medioPago || "EFECTIVO"} onChange={(e) => setGastoForm({ ...gastoForm, medioPago: e.target.value })}>
                    <option value="EFECTIVO">Efectivo{caja?.efectivo !== null && caja?.efectivo !== undefined ? ` (${pesos(caja.efectivo)})` : ""}</option>
                    <option value="BANCO">Cuenta bancaria{caja?.banco !== null && caja?.banco !== undefined ? ` (${pesos(caja.banco)})` : ""}</option>
                  </select>
                </div>
                <div className="col-6 col-sm-3">
                  <label className="form-label small fw-medium mb-1">Total a pagar</label>
                  <div className="form-control form-control-sm fw-bold text-end" style={{ background: "#f0fdf4", color: "#166534", borderColor: "#86efac" }} title="Conceptos − retenciones">
                    {pesos(totalAPagar)}
                  </div>
                </div>
              </div>

              <div className="cm-sec">Proveedor</div>
              <div className="row g-2">
                <div className="col-12 col-sm-4">
                  <label className="form-label small fw-medium mb-1">NIT / C.C.</label>
                  <input className="form-control form-control-sm" list="cm-nits" maxLength={30} value={gastoForm.nit} onChange={(e) => elegirNit(e.target.value)} onBlur={(e) => elegirNit(e.target.value, true)} />
                  <datalist id="cm-nits">
                    {sugerencias.proveedores
                      .filter((p) => p.nit)
                      .map((p) => (
                        <option key={p.nit} value={p.nit}>
                          {p.proveedor}
                        </option>
                      ))}
                  </datalist>
                </div>
                <div className="col-12 col-sm-8">
                  <label className="form-label small fw-medium mb-1">Nombre o razón social</label>
                  <input className="form-control form-control-sm" list="cm-proveedores" maxLength={150} value={gastoForm.proveedor} onChange={(e) => elegirProveedor(e.target.value)} />
                  {nitDeOtro && (
                    <div className="small mt-1 text-danger">
                      El NIT {gastoForm.nit} ya es del proveedor «{nitDeOtro.proveedor}».{" "}
                      <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={() => setGastoForm((f) => ({ ...f, proveedor: nitDeOtro.proveedor }))}>
                        Usar ese proveedor
                      </button>
                    </div>
                  )}
                  {!nitDeOtro && esNuevo(sugerencias.proveedores.map((p) => p.proveedor), gastoForm.proveedor) && (
                    <div className="small mt-1" style={{ color: "#15803d" }}>+ Proveedor nuevo: se crea en el catálogo al guardar el gasto{gastoForm.nit ? "" : " (escribe su NIT)"}.</div>
                  )}
                  <datalist id="cm-proveedores">
                    {sugerencias.proveedores.map((p) => (
                      <option key={p.proveedor} value={p.proveedor}>
                        {p.nit ? `NIT ${p.nit}` : ""}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="cm-sec d-flex justify-content-between align-items-end">
                <span>Conceptos</span>
                <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-success text-capitalize fw-semibold d-flex align-items-center gap-1" style={{ fontSize: ".75rem", letterSpacing: 0 }} onClick={() => setGastoForm((f) => ({ ...f, conceptos: [...f.conceptos, { ...CONCEPTO_VACIO }] }))}>
                  <FiPlus /> Agregar concepto
                </button>
              </div>
              <div className="cm-grid">
                <div className="cm-fila cm-cab d-none d-sm-flex">
                  <div className="cm-c flex-grow-1">Concepto</div>
                  <div className="cm-c" style={{ width: 80 }}>Cant.</div>
                  <div className="cm-c" style={{ width: 130 }}>Valor unitario</div>
                  <div className="cm-c justify-content-end" style={{ width: 130 }}>Subtotal</div>
                  <div className="cm-c" style={{ width: 32 }} />
                </div>
                {gastoForm.conceptos.map((c, i) => (
                  <div key={i} className="cm-fila flex-wrap flex-sm-nowrap">
                    <div className="cm-c flex-grow-1" style={{ minWidth: 160 }}>
                      <input
                        className="form-control form-control-sm"
                        list="cm-conceptos"
                        required
                        maxLength={255}
                        placeholder={i === 0 ? "Ej.: transporte de insumos" : "Concepto"}
                        value={c.concepto}
                        onChange={(e) => setConcepto(i, { concepto: e.target.value })}
                      />
                      {esNuevo(sugerencias.conceptos, c.concepto) && (
                        <span className="badge rounded-1 fw-normal text-nowrap me-1" style={{ background: "#dcfce7", color: "#15803d" }} title="No está en el catálogo: se crea al guardar el gasto">
                          + Nuevo
                        </span>
                      )}
                    </div>
                    <div className="cm-c" style={{ width: 80 }}>
                      <input type="number" step="any" min="0.001" required className="form-control form-control-sm text-end" placeholder="Cant." value={c.cantidad} onChange={(e) => setConcepto(i, recalcular(c, "cantidad", e.target.value))} />
                    </div>
                    <div className="cm-c" style={{ width: 130 }}>
                      <input type="number" step="0.01" min="0.01" required className="form-control form-control-sm text-end" placeholder="$ 0" value={c.valorUnitario} onChange={(e) => setConcepto(i, recalcular(c, "valorUnitario", e.target.value))} />
                    </div>
                    <div className="cm-c" style={{ width: 130, background: "#f8fafc" }}>
                      <input type="number" step="0.01" min="0.01" required className="form-control form-control-sm text-end fw-semibold" placeholder="$ 0" title="Cantidad × valor unitario (si lo escribes, se calcula el valor unitario)" value={c.subtotal} onChange={(e) => setConcepto(i, recalcular(c, "subtotal", e.target.value))} />
                    </div>
                    <div className="cm-c justify-content-center" style={{ width: 32 }}>
                      <button
                        type="button"
                        className="btn btn-link btn-sm text-danger p-0"
                        title="Quitar concepto"
                        disabled={gastoForm.conceptos.length === 1}
                        onClick={() => setGastoForm((f) => ({ ...f, conceptos: f.conceptos.filter((_, j) => j !== i) }))}
                      >
                        <FiX />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <datalist id="cm-conceptos">
                {sugerencias.conceptos.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>

              <div className="cm-sec d-flex justify-content-between align-items-end">
                <span>Retenciones</span>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none text-success text-capitalize fw-semibold d-flex align-items-center gap-1"
                  style={{ fontSize: ".75rem", letterSpacing: 0 }}
                  onClick={() => setGastoForm((f) => ({ ...f, retenciones: [...f.retenciones, { tipo: "RETEFUENTE", descripcion: "", modo: "pct", porcentaje: "", valor: "" }] }))}
                >
                  <FiPlus /> Agregar retención
                </button>
              </div>
              {gastoForm.retenciones.length === 0 ? (
                <div className="small text-secondary">Sin retenciones.</div>
              ) : (
                <div className="cm-grid">
                  <div className="cm-fila cm-cab d-none d-sm-flex">
                    <div className="cm-c" style={{ width: 140 }}>Tipo</div>
                    <div className="cm-c flex-grow-1">Detalle</div>
                    <div className="cm-c" style={{ width: 100 }}>%</div>
                    <div className="cm-c justify-content-end" style={{ width: 130 }}>Valor</div>
                    <div className="cm-c" style={{ width: 32 }} />
                  </div>
                  {gastoForm.retenciones.map((x, i) => {
                    const setRet = (cambio) => setGastoForm((f) => ({ ...f, retenciones: f.retenciones.map((y, j) => (j === i ? { ...y, ...cambio } : y)) }));
                    const valor = valorRetencion(x, brutoForm);
                    return (
                      <div key={i} className="cm-fila flex-wrap flex-sm-nowrap">
                        <div className="cm-c" style={{ width: 140 }}>
                          <select className="form-select form-select-sm" value={x.tipo} onChange={(e) => setRet({ tipo: e.target.value })}>
                            {Object.entries(TIPOS_RETENCION).map(([k, t]) => (
                              <option key={k} value={k}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="cm-c flex-grow-1" style={{ minWidth: 120 }}>
                          <input className="form-control form-control-sm" maxLength={100} placeholder="Detalle (opcional)" value={x.descripcion} onChange={(e) => setRet({ descripcion: e.target.value })} />
                        </div>
                        <div className="cm-c" style={{ width: 100 }}>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            max="99.99"
                            className="form-control form-control-sm text-end"
                            placeholder="0"
                            value={x.modo === "pct" ? x.porcentaje : brutoForm > 0 && valor > 0 ? String(Math.round((valor / brutoForm) * 10000) / 100) : ""}
                            onChange={(e) => setRet({ modo: "pct", porcentaje: e.target.value })}
                          />
                          <span className="small text-secondary pe-2">%</span>
                        </div>
                        <div className="cm-c" style={{ width: 130 }}>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="form-control form-control-sm text-end text-danger"
                            placeholder="$ 0"
                            title="Escribe el porcentaje o el valor: el otro se calcula"
                            value={x.modo === "pct" ? (valor ? String(valor) : "") : x.valor}
                            onChange={(e) => setRet({ modo: "valor", valor: e.target.value })}
                          />
                        </div>
                        <div className="cm-c justify-content-center" style={{ width: 32 }}>
                          <button type="button" className="btn btn-link btn-sm text-danger p-0" title="Quitar retención" onClick={() => setGastoForm((f) => ({ ...f, retenciones: f.retenciones.filter((_, j) => j !== i) }))}>
                            <FiX />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Resumen */}
              <div className="d-flex justify-content-end mt-2">
                <div className="small rounded-2 px-3 py-2" style={{ background: "#f8fafc", border: "1px solid #e2e8f0", minWidth: "15rem" }}>
                  <div className="d-flex justify-content-between gap-3">
                    <span className="text-secondary">Subtotal</span>
                    <span>{pesos(brutoForm)}</span>
                  </div>
                  {gastoForm.retenciones.length > 0 && (
                    <div className="d-flex justify-content-between gap-3">
                      <span className="text-secondary">Retenciones</span>
                      <span className="text-danger">− {pesos(retencionesForm)}</span>
                    </div>
                  )}
                  <div className="d-flex justify-content-between gap-3 fw-bold border-top mt-1 pt-1" style={{ color: "#166534" }}>
                    <span>Total a pagar</span>
                    <span>{pesos(totalAPagar)}</span>
                  </div>
                </div>
              </div>

              <div className="row g-2">
                <div className="col-12 col-sm-7">
                  <div className="cm-sec">Observaciones</div>
                  <textarea className="form-control form-control-sm" rows={3} maxLength={500} placeholder="Opcional" value={gastoForm.observacion} onChange={(e) => setGastoForm({ ...gastoForm, observacion: e.target.value })} />
                </div>
                <div className="col-12 col-sm-5">
                  <div className="cm-sec">{gastoForm.uuid ? "Agregar soportes" : "Soportes"}</div>
                  <label
                    className="d-flex flex-column align-items-center justify-content-center text-center rounded-2 small text-secondary w-100"
                    style={{ border: "1.5px dashed #94a3b8", minHeight: "4.9rem", cursor: "pointer", background: gastoForm.archivos?.length ? "#f0fdf4" : "#fff" }}
                  >
                    <FiPaperclip className="mb-1" />
                    {gastoForm.archivos?.length ? (
                      <span style={{ color: "#166534" }}>{gastoForm.archivos.length} archivo(s): {gastoForm.archivos.map((f) => f.name).join(", ")}</span>
                    ) : (
                      <span>Foto o PDF de la factura (hasta 5)</span>
                    )}
                    <input type="file" multiple accept="image/*,application/pdf" className="d-none" onChange={(e) => setGastoForm({ ...gastoForm, archivos: Array.from(e.target.files || []).slice(0, 5) })} />
                  </label>
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2 mt-3 pt-2 border-top">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setGastoForm(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={ocupado}>
                  {ocupado ? "Guardando..." : "Guardar gasto"}
                </button>
              </div>
            </form>
          </ModalShell>
        )}

        {reembolsoForm && (
          <ModalShell title={`Reembolso de la legalización N.° ${reembolsoForm.numero}`} onClose={() => setReembolsoForm(null)} width="28rem">
            <form
              className="p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await accion(() => apiFetch(`/cajas-menores/legalizaciones/${reembolsoForm.uuid}/reembolsar`, { method: "POST", body: JSON.stringify({ destino: reembolsoForm.destino }) }))) setReembolsoForm(null);
              }}
            >
              <p className="small mb-2">
                Se repondrán <strong>{pesos(reembolsoForm.total)}</strong> al saldo de la caja.
              </p>
              <label className="form-label small fw-medium mb-1">¿A dónde llegó el dinero?</label>
              <select className="form-select form-select-sm" value={reembolsoForm.destino} onChange={(e) => setReembolsoForm({ ...reembolsoForm, destino: e.target.value })}>
                <option value="BANCO">Consignado a la cuenta bancaria</option>
                <option value="EFECTIVO">Entregado en efectivo</option>
              </select>
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setReembolsoForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={ocupado}>Marcar como reembolsada</button>
              </div>
            </form>
          </ModalShell>
        )}

        {movForm && (
          <ModalShell title="Retiro o consignación" onClose={() => setMovForm(null)} width="30rem">
            <form
              className="p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData();
                fd.append("tipo", movForm.tipo);
                fd.append("valor", movForm.valor);
                fd.append("fecha", movForm.fecha);
                if (movForm.observacion.trim()) fd.append("observacion", movForm.observacion.trim());
                if (movForm.archivo) fd.append("soportes", movForm.archivo);
                if (await accion(() => apiFetchFormData(`/cajas-menores/${cajaUuid}/movimientos`, fd))) setMovForm(null);
              }}
            >
              {error && <div className="alert alert-danger py-1 small">{error}</div>}
              <div className="row g-2">
                <div className="col-12">
                  <label className="form-label small fw-medium mb-1">Movimiento</label>
                  <select className="form-select form-select-sm" value={movForm.tipo} onChange={(e) => setMovForm({ ...movForm, tipo: e.target.value })}>
                    <option value="RETIRO">Retiro: de la cuenta bancaria a efectivo ({pesos(caja?.banco)} en la cuenta)</option>
                    <option value="CONSIGNACION">Consignación: del efectivo a la cuenta bancaria ({pesos(caja?.efectivo)} en efectivo)</option>
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label small fw-medium mb-1">Valor</label>
                  <input type="number" min="1" step="0.01" required className="form-control form-control-sm" value={movForm.valor} onChange={(e) => setMovForm({ ...movForm, valor: e.target.value })} />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-medium mb-1">Fecha</label>
                  <input type="date" required max={hoy()} className="form-control form-control-sm" value={movForm.fecha} onChange={(e) => setMovForm({ ...movForm, fecha: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-medium mb-1">Observación (opcional)</label>
                  <input className="form-control form-control-sm" maxLength={255} value={movForm.observacion} onChange={(e) => setMovForm({ ...movForm, observacion: e.target.value })} />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-medium mb-1">Comprobante (opcional)</label>
                  <input type="file" accept="image/*,application/pdf" className="form-control form-control-sm" onChange={(e) => setMovForm({ ...movForm, archivo: e.target.files?.[0] || null })} />
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setMovForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={ocupado}>Registrar</button>
              </div>
            </form>
          </ModalShell>
        )}

        {legalizarForm && (
          <ModalShell title="Nueva legalización" onClose={() => setLegalizarForm(null)} width="30rem">
            <form className="p-3" onSubmit={crearLegalizacion}>
              <p className="small mb-2">
                Se incluirán <strong>{seleccion.length || sinLegalizar.length}</strong> gastos por{" "}
                <strong>{pesos(seleccion.length ? totalSeleccion : sinLegalizar.reduce((s, g) => s + g.valor, 0))}</strong>
                {seleccion.length ? "" : " (los gastos sin legalizar que se ven en la lista)"}.
              </p>
              {sinLegalizar.some((g) => g.soportes.length === 0 && (!seleccion.length || seleccion.includes(g.uuid))) && (
                <div className="alert alert-warning py-1 small">Hay gastos sin soporte.</div>
              )}
              <label className="form-label small mb-1">Observación (opcional)</label>
              <input className="form-control form-control-sm" maxLength={255} value={legalizarForm.observacion} onChange={(e) => setLegalizarForm({ observacion: e.target.value })} />
              <div className="d-flex justify-content-end gap-2 mt-3">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setLegalizarForm(null)}>Cancelar</button>
                <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={ocupado}>Crear legalización</button>
              </div>
            </form>
          </ModalShell>
        )}
      </div>
    </RequirePermission>
  );
}
