"use client";

import { useEffect, useState } from "react";
import { FiAlertTriangle, FiPlus, FiX } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import InfoModulo from "@/components/InfoModulo";
import { useAbrirDesdeNotificacion } from "@/lib/abrirDesdeNotificacion";
import { ESTADOS, Etiqueta, GRAVEDADES, TIPOS, fecha, tipoTexto } from "@/components/incidentes/comunes";
import ReporteModal from "@/components/incidentes/ReporteModal";
import DetalleModal from "@/components/incidentes/DetalleModal";

// Incidentes y accidentes: todos los usuarios reportan y ven los suyos (y los que investigan, donde tienen una acción o están en copia).
// La pestaña «Todos» sale con el permiso «Ver todos los incidentes» o el de investigarlos y cerrarlos.
const SIN_FILTROS = { buscar: "", tipo: "", gravedad: "", estado: "", desde: "", hasta: "" };

export default function IncidentesPage() {
  const [vista, setVista] = useState("mios");
  const [opciones, setOpciones] = useState(null);
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [version, setVersion] = useState(0); // sube para recargar la lista
  const [reporte, setReporte] = useState(null); // { incidente? }
  const [abierto, setAbierto] = useState(null); // { uuid, aviso? }

  useEffect(() => {
    apiFetch("/incidentes/opciones")
      .then((o) => {
        setOpciones(o);
        if (o.veTodos) setVista("todos");
      })
      .catch((e) => {
        setError(e.message);
        setCargando(false);
      });
  }, []);

  useEffect(() => {
    if (!opciones) return;
    let vigente = true;
    const t = setTimeout(
      () => {
        const q = new URLSearchParams({ vista });
        Object.entries(filtros).forEach(([k, v]) => v.trim() && q.set(k, v.trim()));
        apiFetch(`/incidentes?${q}`)
          .then((r) => {
            if (!vigente) return;
            setLista(r.items);
            setError("");
          })
          .catch((e) => vigente && setError(e.message))
          .finally(() => vigente && setCargando(false));
      },
      filtros.buscar ? 300 : 0,
    );
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [opciones, vista, filtros, version]);

  useAbrirDesdeNotificacion((uuid) => setAbierto({ uuid }));

  const poner = (k) => (e) => setFiltros((f) => ({ ...f, [k]: e.target.value }));
  const hayFiltros = Object.values(filtros).some(Boolean);
  const recargar = () => setVersion((v) => v + 1);

  return (
    <div className="px-2 px-md-3 py-2">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <FiAlertTriangle /> Incidentes y accidentes <InfoModulo titulo="Incidentes y accidentes" />
          </h1>
          <p className="text-secondary mb-0">Reporta lo que pasó, investiga la causa y haz seguimiento a las acciones.</p>
        </div>
        <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={!opciones} onClick={() => setReporte({})}>
          <FiPlus /> Reportar incidente
        </button>
      </div>

      {opciones?.veTodos && (
        <ul className="nav nav-tabs mb-3 small">
          {[
            ["todos", "Todos"],
            ["mios", "Los míos"],
          ].map(([id, label]) => (
            <li key={id} className="nav-item">
              <button type="button" className={`nav-link ${vista === id ? "active fw-medium" : "text-secondary"}`} onClick={() => setVista(id)}>{label}</button>
            </li>
          ))}
        </ul>
      )}

      <div className="card border-0 shadow-sm rounded-3 p-2 mb-2">
        <div className="row g-2 align-items-end">
          <div className="col-12 col-md-3">
            <label className="form-label small mb-1" htmlFor="f-buscar">Buscar</label>
            <input id="f-buscar" className="form-control form-control-sm" placeholder="Título, lugar, equipo o número" value={filtros.buscar} onChange={poner("buscar")} />
          </div>
          {[
            ["tipo", "Tipo", TIPOS],
            ["gravedad", "Gravedad", GRAVEDADES],
            ["estado", "Estado", ESTADOS],
          ].map(([k, rotulo, ops]) => (
            <div key={k} className="col-6 col-md">
              <label className="form-label small mb-1" htmlFor={`f-${k}`}>{rotulo}</label>
              <select id={`f-${k}`} className="form-select form-select-sm" value={filtros[k]} onChange={poner(k)}>
                <option value="">Todos</option>
                {ops.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </div>
          ))}
          <div className="col-6 col-md">
            <label className="form-label small mb-1" htmlFor="f-desde">Desde</label>
            <input id="f-desde" type="date" className="form-control form-control-sm" value={filtros.desde} onChange={poner("desde")} />
          </div>
          <div className="col-6 col-md">
            <label className="form-label small mb-1" htmlFor="f-hasta">Hasta</label>
            <input id="f-hasta" type="date" className="form-control form-control-sm" value={filtros.hasta} onChange={poner("hasta")} />
          </div>
          {hayFiltros && (
            <div className="col-6 col-md-auto">
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-1" onClick={() => setFiltros(SIN_FILTROS)}><FiX /> Limpiar</button>
            </div>
          )}
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="card border-0 shadow-sm rounded-3">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0 tabla-compacta">
            <thead className="table-light small text-secondary">
              <tr>
                <th className="fw-medium">N.°</th>
                <th className="fw-medium">Fecha</th>
                <th className="fw-medium">Tipo</th>
                <th className="fw-medium">Título</th>
                <th className="fw-medium">Lugar</th>
                <th className="fw-medium">Enviado a</th>
                <th className="fw-medium">Equipo</th>
                <th className="fw-medium">Reportó</th>
                <th className="fw-medium text-center">Acciones pendientes</th>
                <th className="fw-medium text-center">Gravedad</th>
                <th className="fw-medium text-center">Estado</th>
              </tr>
            </thead>
            <tbody>
              {lista.length === 0 && (
                <tr>
                  <td colSpan={11} className="text-center text-secondary small py-3">
                    {cargando ? "Cargando..." : hayFiltros ? "Ningún incidente coincide con los filtros." : vista === "todos" ? "No hay incidentes reportados." : "Aún no has reportado incidentes. Usa «Reportar incidente»."}
                  </td>
                </tr>
              )}
              {lista.map((i) => (
                <tr key={i.uuid} className="small" role="button" tabIndex={0} title="Ver el incidente" onClick={() => setAbierto({ uuid: i.uuid })} onKeyDown={(e) => e.key === "Enter" && setAbierto({ uuid: i.uuid })}>
                  <td className="fw-medium">{i.numero}</td>
                  <td className="text-nowrap">{[fecha(i.fecha), i.hora].filter(Boolean).join(" ")}</td>
                  <td>{tipoTexto(i.tipo)}</td>
                  <td>{i.titulo}</td>
                  <td>{i.lugar || "—"}</td>
                  <td>{i.destino?.nombre || "Todos"}</td>
                  <td>{i.equipo?.nombre || "—"}</td>
                  <td>{i.usuario?.nombre || "—"}</td>
                  <td className="text-center">{i.accionesPendientes || "—"}</td>
                  <td className="text-center"><Etiqueta lista={GRAVEDADES} id={i.gravedad} /></td>
                  <td className="text-center"><Etiqueta lista={ESTADOS} id={i.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {reporte && opciones && (
        <ReporteModal
          incidente={reporte.incidente}
          opciones={opciones}
          onClose={() => {
            if (reporte.incidente) setAbierto({ uuid: reporte.incidente.uuid });
            setReporte(null);
          }}
          onGuardado={(d, aviso) => {
            setReporte(null);
            if (d) setAbierto({ uuid: d.uuid, aviso }); // sin detalle: se envió a una finca que el usuario no gestiona
            recargar();
          }}
        />
      )}
      {abierto && opciones && (
        <DetalleModal
          key={abierto.uuid}
          uuid={abierto.uuid}
          aviso={abierto.aviso}
          opciones={opciones}
          onClose={() => setAbierto(null)}
          onCambio={recargar}
          onEditar={(incidente) => {
            setAbierto(null);
            setReporte({ incidente });
          }}
        />
      )}
    </div>
  );
}
