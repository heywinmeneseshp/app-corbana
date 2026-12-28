"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiBarChart2,
  FiCalendar,
  FiCamera,
  FiAlertCircle,
  FiClock,
  FiCoffee,
  FiFileText,
  FiLogIn,
  FiLogOut,
  FiMapPin,
  FiSearch,
  FiSettings,
  FiShield,
  FiTrash2,
  FiUserCheck,
  FiUserPlus,
  FiUsers,
} from "react-icons/fi";
import { CLASE_TABLA, Cargando, Encabezado, ESTILO_TABLA, Etiqueta, Indicador, Paginacion, PanelFiltros, Persona, Pestanas, Tarjeta, Vacio } from "@/components/asistencia/ui";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import { esAdministrador } from "@/lib/laborEstados";
import AlertasConfigModal from "@/components/asistencia/AlertasConfigModal";
import HorasSemanales from "@/components/asistencia/HorasSemanales";
import InformesAsistencia from "@/components/asistencia/InformesAsistencia";
import RegistrarColaboradorModal from "@/components/asistencia/RegistrarColaboradorModal";
import InfoTooltip from "@/components/reportes/InfoTooltip";
import MarcarAsistenciaModal from "@/components/asistencia/MarcarAsistenciaModal";
import ProbarRostroModal from "@/components/asistencia/ProbarRostroModal";
import JornadasAsistencia from "@/components/asistencia/JornadasAsistencia";
import LugaresModal from "@/components/asistencia/LugaresModal";
import {
  EtiquetaLugar,
  SelectorUbicacion,
  aParametros,
  nombreUbicacion,
} from "@/components/asistencia/ubicaciones";
import MiRegistro from "@/components/asistencia/MiRegistro";
import SolicitudesRostroModal from "@/components/asistencia/SolicitudesRostroModal";

// `ubicacion`: "f:<uuid>" (finca) o "l:<uuid>" (oficina u otro lugar).
const FILTROS_VACIOS = {
  ubicacion: "",
  search: "",
  alerta: "",
  tipo: "",
  desde: "",
  hasta: "",
};

const formatoHora = (iso) => new Date(iso).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", timeZone: "America/Bogota" });
const formatoDia = (iso) => new Date(iso).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Bogota" });
const hoyBogota = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
const ayerBogota = () => new Date(Date.now() - 29 * 3600000).toISOString().slice(0, 10);

// Asistencia: marcaciones de entrada/salida de los colaboradores, verificadas por reconocimiento facial desde la app de
// campo o desde aquí con la webcam (no se guardan fotos). Misma estética de filtros y tabla que el resto de módulos.
// `modulo`: "SANIDAD_VEGETAL" en Sanidad Vegetal → Colaboradores (solo la asistencia de esos colaboradores; con su permiso de ver).
export default function AsistenciaVista({ modulo = null }) {
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [aplicados, setAplicados] = useState(FILTROS_VACIOS);
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState({ items: [], meta: null });
  const [fincas, setFincas] = useState([]);
  const [lugares, setLugares] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // "marcar" | "probar" | "lugares" | "solicitudes"
  const [solicitudesN, setSolicitudesN] = useState(0);
  // Sin «Ver asistencia» (solo marca): la API devuelve únicamente lo suyo; aquí se ocultan los filtros de otras personas.
  const veTodo =
    hasPermission("asistencia.ver") ||
    Boolean(modulo && hasPermission("sanidad_vegetal.colaboradores.ver"));
  const puedeMarcar =
    hasPermission("asistencia.marcar") ||
    hasPermission("asistencia.marcar_cuadrilla") ||
    hasPermission("asistencia.registrar");
  // «Registrar asistencia» sin «Ver asistencia» ni marcar lo propio: solo la pantalla para marcar y para colaboradores nuevos.
  const soloRegistra = hasPermission("asistencia.registrar") && !veTodo && !hasPermission("asistencia.marcar") && !hasPermission("asistencia.marcar_cuadrilla");
  const puedeAprobar = hasPermission("asistencia.aprobar_rostro");
  const [tab, setTab] = useState("marcaciones"); // "marcaciones" | "jornadas"
  // Indicadores del día (quien ve todo): en sitio ahora, incompletas de ayer, fuera del perímetro y novedades de hoy.
  const [resumenHoy, setResumenHoy] = useState(null);
  useEffect(() => {
    if (!veTodo || soloRegistra) return;
    const qs = (dia) => `/asistencia/jornadas?desde=${dia}&hasta=${dia}&limit=200${modulo ? `&modulo=${modulo}` : ""}`;
    Promise.all([apiFetch(qs(hoyBogota())), apiFetch(qs(ayerBogota()))])
      .then(([h, a]) => {
        const hoyItems = h.items || [];
        const fuera = hoyItems.filter((j) => j.tramos?.some((t) => t.entradaGps?.fueraDelArea || t.salidaGps?.fueraDelArea)).length;
        setResumenHoy({
          presentes: hoyItems.filter((j) => j.enCurso).length,
          jornadas: hoyItems.filter((j) => j.tramos?.length).length,
          fuera,
          novedades: hoyItems.filter((j) => j.novedad).length,
          incompletasAyer: (a.items || []).filter((j) => j.incompleta && !j.enCurso && !j.novedad).length,
        });
      })
      .catch(() => {});
  }, [veTodo, soloRegistra, modulo]);

  useEffect(() => {
    apiFetch("/fincas?limit=100")
      .then(({ items }) => setFincas(items))
      .catch(() => {});
    cargarLugares();
    contarSolicitudes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function contarSolicitudes() {
    if (puedeAprobar)
      apiFetch("/asistencia/rostros/solicitudes")
        .then((l) => setSolicitudesN(l.length))
        .catch(() => {});
  }

  function cargarLugares() {
    apiFetch("/asistencia/lugares")
      .then(setLugares)
      .catch(() => {});
  }

  const cargar = useCallback(async () => {
    if (soloRegistra) return; // solo marca: no consulta marcaciones
    setCargando(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(pagina), limit: "50" });
      const { ubicacion, ...resto } = aplicados;
      for (const [k, v] of Object.entries({
        ...resto,
        ...aParametros(ubicacion),
      }))
        if (v) qs.set(k, v);
      if (modulo) qs.set("modulo", modulo);
      setDatos(await apiFetch(`/asistencia?${qs}`));
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }, [aplicados, pagina, modulo, soloRegistra]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function eliminar(m) {
    if (
      !window.confirm(
        `¿Eliminar la marcación de ${m.colaborador?.nombre || "este colaborador"}?`,
      )
    )
      return;
    try {
      await apiFetch(`/asistencia/${m.uuid}`, { method: "DELETE" });
      cargar();
    } catch (err) {
      setError(err.message);
    }
  }

  const cambiar = (campo, valor) =>
    setFiltros((f) => ({ ...f, [campo]: valor }));
  // Filtra a medida que se escribe: espera a que deje de teclear para no consultar por cada letra.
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
  const limpiar = () => {
    setFiltros(FILTROS_VACIOS);
    setPagina(1);
    setAplicados(FILTROS_VACIOS);
  };

  const { items, meta } = datos;

  const hoy = hoyBogota();
  const filtrosActivos = Object.values(filtros).some(Boolean);
  const pestanas = [
    { id: "marcaciones", texto: "Marcaciones", icono: FiClock },
    { id: "jornadas", texto: "Jornadas", icono: FiCalendar, contador: resumenHoy?.incompletasAyer, tonoContador: "ambar" },
    { id: "horas", texto: "Promedio de horas", icono: FiBarChart2 },
    ...(veTodo ? [{ id: "informes", texto: "Informes", icono: FiFileText }] : []),
  ];

  return (
    <div>
      <Encabezado
        grande={!modulo}
        icono={FiUserCheck}
        titulo={modulo ? "Asistencia de Sanidad Vegetal" : veTodo ? "Asistencia" : "Mi asistencia"}
        subtitulo={
          modulo
            ? "Entradas, salidas y jornadas de los colaboradores de Sanidad Vegetal."
            : veTodo
              ? "Entradas y salidas verificadas con el rostro, desde la app de campo o desde aquí con la cámara."
              : "Solo ves tus entradas y salidas."
        }
      >
        {puedeAprobar && (
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setModal("solicitudes")} title="Nuevos registros de rostro por aprobar">
            <FiShield /> Solicitudes
            {solicitudesN > 0 && <span className="badge rounded-pill text-bg-warning">{solicitudesN}</span>}
          </button>
        )}
        {hasPermission("asistencia.lugares") && (
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setModal("lugares")} title="Oficinas y otros lugares donde se marca">
            <FiMapPin /> Lugares
          </button>
        )}
        {hasPermission("asistencia.marcar_cuadrilla") && (
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setModal("probar")}>
            <FiUserCheck /> Probar rostro
          </button>
        )}
        {hasPermission("asistencia.registrar") && (
          <>
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setModal("nuevoColaborador")}>
              <FiUserPlus /> Nuevo colaborador
            </button>
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setModal("rostroNuevo")}>
              <FiCamera /> Registrar rostro
            </button>
          </>
        )}
        {puedeMarcar && (
          <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setModal("marcar")}>
            <FiCamera /> Marcar asistencia
          </button>
        )}
        {esAdministrador() && (
          <button type="button" className="btn btn-link btn-sm text-secondary p-1 d-flex align-items-center border-0" title="Destinatarios de alertas e informes por correo" aria-label="Configurar alertas" onClick={() => setModal("alertas")}>
            <FiSettings size={18} />
          </button>
        )}
      </Encabezado>

      {veTodo && !soloRegistra && resumenHoy && (
        <div className="row g-2 mb-3">
          <div className="col-6 col-lg-3">
            <Indicador icono={FiUsers} tono="verde" titulo="En sitio ahora" valor={resumenHoy.presentes} detalle={`${resumenHoy.jornadas} marcaron hoy`} onClick={() => setTab("jornadas")} />
          </div>
          <div className="col-6 col-lg-3">
            <Indicador icono={FiAlertCircle} tono="ambar" titulo="Incompletas de ayer" valor={resumenHoy.incompletasAyer} detalle="Sin entrada o sin salida" onClick={() => setTab("jornadas")} />
          </div>
          <div className="col-6 col-lg-3">
            <Indicador icono={FiAlertTriangle} tono="rojo" titulo="Fuera del perímetro hoy" valor={resumenHoy.fuera} detalle="Marcaron lejos del sitio" onClick={() => { cambiar("alerta", "FUERA"); cambiar("desde", hoy); cambiar("hasta", hoy); setTab("marcaciones"); }} />
          </div>
          <div className="col-6 col-lg-3">
            <Indicador icono={FiCoffee} tono="violeta" titulo="Con novedad hoy" valor={resumenHoy.novedades} detalle="Vacaciones, incapacidad, permiso..." />
          </div>
        </div>
      )}

      {puedeMarcar && !modulo && !soloRegistra && <MiRegistro fincas={fincas} lugares={lugares} />}

      {soloRegistra ? (
        <Tarjeta>
          <Vacio icono={FiCamera} texto={<>Usa <strong>Marcar asistencia</strong> para registrar entradas y salidas. Para alguien que llega por primera vez, usa <strong>Nuevo colaborador</strong>; si ya existe pero no tiene rostro, <strong>Registrar rostro</strong>.</>} />
        </Tarjeta>
      ) : (
      <>
      <Pestanas items={pestanas} valor={tab} onChange={setTab} />

      {tab === "informes" ? (
        <InformesAsistencia fincas={fincas} lugares={lugares} modulo={modulo} />
      ) : tab === "horas" ? (
        <HorasSemanales fincas={fincas} lugares={lugares} veTodo={veTodo} modulo={modulo} />
      ) : tab === "jornadas" ? (
        <JornadasAsistencia fincas={fincas} lugares={lugares} veTodo={veTodo} modulo={modulo} />
      ) : (
        <>
          <PanelFiltros hayFiltros={filtrosActivos} onLimpiar={limpiar}>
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
              <label className="form-label small fw-medium mb-1">Tipo</label>
              <select className="form-select form-select-sm rounded-3" value={filtros.tipo} onChange={(e) => cambiar("tipo", e.target.value)}>
                <option value="">Entradas y salidas</option>
                <option value="ENTRADA">Solo entradas</option>
                <option value="SALIDA">Solo salidas</option>
              </select>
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
          </PanelFiltros>

          {error && <div className="alert alert-danger py-2 small">{error}</div>}

          <Tarjeta>
            {cargando ? (
              <Cargando texto="Cargando marcaciones..." />
            ) : items.length === 0 ? (
              <Vacio icono={FiClock} texto="No hay marcaciones para estos filtros." />
            ) : (
              <div className="table-responsive">
                <table className={CLASE_TABLA} style={ESTILO_TABLA}>
                  <thead>
                    <tr>
                      <th className="ps-3">Colaborador</th>
                      <th>Tipo</th>
                      <th>Fecha y hora</th>
                      <th>Sitio</th>
                      <th className="text-center text-nowrap">
                        Parecido{" "}
                        <InfoTooltip
                          fijo
                          titulo="Qué significa este número"
                          texto={
                            <>
                              <div className="fw-semibold text-dark mb-1">Distancia entre rostros</div>
                              <p className="mb-2">
                                Compara el rostro que marcó con el rostro registrado del colaborador. <strong>Mientras más bajo, más parecido</strong>; no es un porcentaje.
                              </p>
                              <ul className="mb-2 ps-3">
                                <li>Hasta 0.40: coincidencia muy buena.</li>
                                <li>0.40 a 0.50: coincide, con menos margen (poca luz o la cara de lado).</li>
                                <li>Más de 0.50: no se acepta y la marcación no se registra.</li>
                              </ul>
                              <p className="mb-0">Además, la persona reconocida debe parecerse claramente más que la segunda más parecida; si no, se rechaza.</p>
                            </>
                          }
                        />
                      </th>
                      <th>Ubicación GPS</th>
                      <th>Marcó</th>
                      {hasPermission("asistencia.eliminar") && <th className="text-end pe-3"></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((m) => {
                      const sinGps = m.lat == null || m.lng == null;
                      const parecido = m.distancia;
                      return (
                        <tr key={m.uuid}>
                          <td className="ps-3" style={{ maxWidth: 260 }}>
                            <Persona nombre={m.colaborador?.nombre} detalle={m.colaborador?.cargo} />
                          </td>
                          <td>
                            {m.tipo === "ENTRADA" ? (
                              <Etiqueta tono="verde" icono={FiLogIn}>Entrada</Etiqueta>
                            ) : (
                              <Etiqueta tono="ambar" icono={FiLogOut}>Salida</Etiqueta>
                            )}
                          </td>
                          <td className="text-nowrap">
                            <div className="fw-semibold" style={{ color: "#0f172a" }}>{formatoHora(m.fechaHora)}</div>
                            <div className="text-secondary" style={{ fontSize: "0.72rem" }}>{formatoDia(m.fechaHora)}</div>
                          </td>
                          <td>
                            <div className="d-flex align-items-center flex-wrap gap-1">
                              <span>{nombreUbicacion(m)}</span>
                              {m.lugar && <EtiquetaLugar tipo={m.lugar.tipo} />}
                            </div>
                          </td>
                          <td className="text-center">
                            {parecido != null ? (
                              <span className="fw-semibold" style={{ color: parecido <= 0.4 ? "#15803d" : "#b45309" }} title="Distancia facial: menor es más parecido">
                                {parecido.toFixed(2)}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>
                            {sinGps ? (
                              <Etiqueta tono="gris" icono={FiAlertCircle}>Sin GPS</Etiqueta>
                            ) : (
                              <div className="d-flex align-items-center gap-1 flex-wrap">
                                <a href={`https://www.google.com/maps?q=${m.lat},${m.lng}`} target="_blank" rel="noreferrer" className="text-decoration-none d-inline-flex align-items-center gap-1">
                                  <FiMapPin size={12} /> Ver mapa
                                </a>
                                {m.fueraDelArea && <Etiqueta tono="rojo" icono={FiAlertTriangle} title="Marcó fuera del perímetro de la finca o lugar">Fuera</Etiqueta>}
                              </div>
                            )}
                          </td>
                          <td className="text-secondary">{m.marcadoPor || "—"}</td>
                          {hasPermission("asistencia.eliminar") && (
                            <td className="text-end pe-3">
                              <button type="button" className="btn btn-sm btn-link p-1 d-inline-flex" style={{ color: "#dc2626" }} title="Eliminar" onClick={() => eliminar(m)}>
                                <FiTrash2 />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Paginacion meta={meta} pagina={pagina} setPagina={setPagina} />
          </Tarjeta>
        </>
      )}

      </>
      )}

      {(modal === "nuevoColaborador" || modal === "rostroNuevo") && (
        <RegistrarColaboradorModal modo={modal === "nuevoColaborador" ? "nuevo" : "rostro"} onClose={() => setModal(null)} />
      )}
      {modal === "marcar" && (
        <MarcarAsistenciaModal
          onClose={() => setModal(null)}
          onCambio={cargar}
        />
      )}
      {modal === "probar" && (
        <ProbarRostroModal onClose={() => setModal(null)} />
      )}
      {modal === "alertas" && <AlertasConfigModal onClose={() => setModal(null)} />}
      {modal === "lugares" && (
        <LugaresModal onClose={() => setModal(null)} onCambio={cargarLugares} />
      )}
      {modal === "solicitudes" && (
        <SolicitudesRostroModal
          onClose={() => setModal(null)}
          onCambio={contarSolicitudes}
        />
      )}
    </div>
  );
}
