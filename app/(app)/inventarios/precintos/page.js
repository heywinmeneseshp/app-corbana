"use client";

// Precintos de seguridad: almacenes con el protocolo (p. ej. contenedores), su estado, cerrar/abrir, y el histórico de
// aperturas y cierres. El protocolo se activa por almacén en Inventarios → Almacenes ("Usa precinto de seguridad").
import { useCallback, useEffect, useState } from "react";
import { FiAlertTriangle, FiList, FiLock, FiPlus, FiUnlock } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";
import PrecintoModal from "@/components/almacen/PrecintoModal";
import TrazabilidadPrecintoModal from "@/components/almacen/TrazabilidadPrecintoModal";
import ModalShell from "@/components/ModalShell";
import { useAbrirDesdeNotificacion } from "@/lib/abrirDesdeNotificacion";

const nombre = (u) => (u ? [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario : "—");
const fechaHora = (v) => (v ? new Date(v).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "—");

function EstadoPrecinto({ a }) {
  if (a.novedad)
    return (
      <span className="text-danger small">
        <FiAlertTriangle /> Abierto con novedad
      </span>
    );
  if (a.estado === "CERRADO")
    return (
      <span className="text-success small">
        <FiLock /> Sellado · {a.ultimoCierre?.serial}
      </span>
    );
  if (a.estado === "ABIERTO")
    return (
      <span className="text-warning-emphasis small">
        <FiUnlock /> Abierto
      </span>
    );
  return <span className="text-secondary small">Sin registro</span>;
}

export default function PrecintosPage() {
  const [almacenes, setAlmacenes] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [filtros, setFiltros] = useState({ almacenUuid: "", tipo: "", soloNovedades: false, fechaDesde: "", fechaHasta: "" });
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [modal, setModal] = useState(null); // { modo, almacen }
  const [trazabilidad, setTrazabilidad] = useState(null);
  const puedeRegistrar = hasPermission("inventario.almacenes.precinto_registrar");
  // Desde una notificación: filtra las novedades de ese almacén.
  useAbrirDesdeNotificacion((uuid) => setFiltros((f) => ({ ...f, almacenUuid: uuid, soloNovedades: true })));
  // Elegir otro almacén para cerrarlo con precinto por primera vez (el protocolo se activa con ese cierre).
  const [elegir, setElegir] = useState(null); // null | { lista, uuid }

  const abrirElegir = () => {
    setElegir({ lista: null, uuid: "" });
    apiFetch("/inventarios/almacenes/precintos/disponibles")
      .then((lista) => setElegir((e) => e && { ...e, lista }))
      .catch((e) => {
        setElegir(null);
        setError(e.message);
      });
  };

  const cargarAlmacenes = useCallback(() => {
    apiFetch("/inventarios/almacenes/precintos")
      .then(setAlmacenes)
      .catch((e) => setError(e.message));
  }, []);

  const cargarHistorico = useCallback(() => {
    const qs = new URLSearchParams(
      Object.entries({ ...filtros, soloNovedades: filtros.soloNovedades ? "true" : "" }).filter(([, v]) => v),
    ).toString();
    apiFetch(`/inventarios/almacenes/precintos/historico${qs ? `?${qs}` : ""}`)
      .then(setEventos)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [filtros]);

  useEffect(() => {
    cargarAlmacenes();
  }, [cargarAlmacenes]);
  useEffect(() => {
    cargarHistorico();
  }, [cargarHistorico]);

  const set = (k) => (e) => setFiltros((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  return (
    <RequirePermission anyOf={["inventario.almacenes.precinto_ver", "inventario.almacenes.precinto_registrar"]}>
      <div className="p-4 p-md-5">
        <div className="mb-4 d-flex flex-wrap justify-content-between align-items-start gap-2">
          <div>
            <h1 className="fw-bold h3 mb-1">Apertura de almacén</h1>
            <p className="text-secondary mb-0">Cierre y apertura de bodegas y almacenes con precinto de seguridad, con fotos y firma.</p>
          </div>
          {puedeRegistrar && (
            <button type="button" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-2" onClick={abrirElegir}>
              <FiPlus /> Cerrar un almacén con precinto
            </button>
          )}
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <div className="card border-0 shadow-sm rounded-4 overflow-hidden mb-4">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Almacén</th>
                  <th>Estado</th>
                  <th>Último registro</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {almacenes.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-secondary py-4">
                      Ningún almacén tiene precinto todavía. Usa «Cerrar un almacén con precinto» para sellar el primero.
                    </td>
                  </tr>
                )}
                {almacenes.map((a) => (
                  <tr key={a.uuid}>
                    <td className="fw-medium">{a.nombre}</td>
                    <td>
                      <EstadoPrecinto a={a} />
                    </td>
                    <td className="small text-secondary">
                      {a.ultimo ? `${a.ultimo.tipo === "CIERRE" ? "Cerró" : "Abrió"} ${nombre(a.ultimo.registradoPor)} · ${fechaHora(a.ultimo.realizadoEn)}` : "—"}
                    </td>
                    <td>
                      <div className="d-flex justify-content-end gap-2 flex-nowrap">
                        {puedeRegistrar && (
                          <button
                            type="button"
                            className="btn btn-sm btn-link p-1"
                            title={a.estado === "CERRADO" ? "Abrir: revisar el precinto" : "Cerrar con precinto"}
                            onClick={() => setModal({ modo: a.estado === "CERRADO" ? "abrir" : "cerrar", almacen: a })}
                          >
                            {a.estado === "CERRADO" ? <FiUnlock /> : <FiLock />}
                          </button>
                        )}
                        <button type="button" className="btn btn-sm btn-link p-1 text-secondary" title="Trazabilidad con fotos y firmas" onClick={() => setTrazabilidad(a)}>
                          <FiList />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <h2 className="h5 fw-bold mb-3">Histórico de aperturas y cierres</h2>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <select className="form-select form-select-sm" style={{ maxWidth: 220 }} value={filtros.almacenUuid} onChange={set("almacenUuid")}>
            <option value="">Todos los almacenes</option>
            {almacenes.map((a) => (
              <option key={a.uuid} value={a.uuid}>
                {a.nombre}
              </option>
            ))}
          </select>
          <select className="form-select form-select-sm" style={{ maxWidth: 160 }} value={filtros.tipo} onChange={set("tipo")}>
            <option value="">Cierres y aperturas</option>
            <option value="CIERRE">Solo cierres</option>
            <option value="APERTURA">Solo aperturas</option>
          </select>
          <input type="date" className="form-control form-control-sm" style={{ maxWidth: 160 }} value={filtros.fechaDesde} onChange={set("fechaDesde")} title="Desde" />
          <input type="date" className="form-control form-control-sm" style={{ maxWidth: 160 }} value={filtros.fechaHasta} onChange={set("fechaHasta")} title="Hasta" />
          <div className="form-check ms-1">
            <input className="form-check-input" type="checkbox" id="solo-novedades" checked={filtros.soloNovedades} onChange={set("soloNovedades")} />
            <label className="form-check-label small" htmlFor="solo-novedades">
              Solo novedades
            </label>
          </div>
        </div>
        <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0 align-middle small">
              <thead className="table-light">
                <tr>
                  <th>Fecha y hora</th>
                  <th>Almacén</th>
                  <th>Tipo</th>
                  <th>Precinto</th>
                  <th>Resultado</th>
                  <th>Quién</th>
                  <th>Observación</th>
                </tr>
              </thead>
              <tbody>
                {cargando && (
                  <tr>
                    <td colSpan={7} className="text-center text-secondary py-3">
                      Cargando…
                    </td>
                  </tr>
                )}
                {!cargando && eventos.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-secondary py-3">
                      No hay registros con estos filtros.
                    </td>
                  </tr>
                )}
                {!cargando &&
                  eventos.map((e) => (
                    <tr key={e.uuid} role="button" onClick={() => setTrazabilidad(e.almacen)} title="Ver con fotos y firmas">
                      <td className="text-nowrap">{fechaHora(e.realizadoEn)}</td>
                      <td>{e.almacen?.nombre}</td>
                      <td>{e.tipo === "CIERRE" ? "Cierre" : "Apertura"}</td>
                      <td className="fw-semibold">{e.serial}</td>
                      <td>
                        {e.tipo === "CIERRE" ? (
                          "—"
                        ) : e.resultado === "NOVEDAD" ? (
                          <span className="text-danger">
                            Novedad{e.serialEsperado && e.serialEsperado !== e.serial ? ` (esperado ${e.serialEsperado})` : ""}
                            {e.precintoRoto ? " · roto" : ""}
                          </span>
                        ) : (
                          <span className="text-success">Normal</span>
                        )}
                      </td>
                      <td>{nombre(e.registradoPor)}</td>
                      <td className="text-secondary">{e.observacion || "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {modal && (
          <PrecintoModal
            modo={modal.modo}
            almacen={modal.almacen}
            estado={modal.almacen}
            onClose={() => setModal(null)}
            onListo={() => {
              setModal(null);
              cargarAlmacenes();
              cargarHistorico();
            }}
          />
        )}
        {elegir && (
          <ModalShell title="Cerrar un almacén con precinto" onClose={() => setElegir(null)} width="30rem" height="auto">
            {elegir.lista === null ? (
              <div className="text-secondary small">Cargando almacenes…</div>
            ) : elegir.lista.length === 0 ? (
              <div className="text-secondary small">Todos tus almacenes ya están en la lista de precintos.</div>
            ) : (
              <>
                <label className="form-label small fw-medium mb-1">Almacén o bodega *</label>
                <select className="form-select form-select-sm rounded-3" value={elegir.uuid} onChange={(e) => setElegir({ ...elegir, uuid: e.target.value })}>
                  <option value="">Selecciona…</option>
                  {elegir.lista.map((a) => (
                    <option key={a.uuid} value={a.uuid}>
                      {a.nombre}
                      {a.codigo ? ` (${a.codigo})` : ""}
                    </option>
                  ))}
                </select>
                <div className="form-text small">Desde este cierre el almacén queda con el protocolo de precinto.</div>
              </>
            )}
            <div className="d-flex justify-content-end gap-2 mt-3">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setElegir(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-sm btn-brand"
                disabled={!elegir.uuid}
                onClick={() => {
                  const a = elegir.lista.find((x) => x.uuid === elegir.uuid);
                  setElegir(null);
                  setModal({ modo: "cerrar", almacen: { ...a, estado: null, ultimoCierre: null } });
                }}
              >
                Continuar
              </button>
            </div>
          </ModalShell>
        )}
        {trazabilidad && <TrazabilidadPrecintoModal almacen={trazabilidad} onClose={() => setTrazabilidad(null)} />}
      </div>
    </RequirePermission>
  );
}
