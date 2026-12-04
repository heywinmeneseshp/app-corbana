"use client";

// Comprobantes de aspersión → pestaña Ciclos: histórico donde cada comprobante es un ciclo de su finca, con la fecha
// programada de su última aspersión y el intervalo en días desde el ciclo anterior de la misma finca.
import { useEffect, useMemo, useState } from "react";
import { FiInfo } from "react-icons/fi";
import { apiFetch } from "@/lib/api";

const ha = (n) => Number(n).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fechaCorta = (f) => {
  const [a, m, d] = String(f).split("-");
  return `${d}/${m}/${a}`;
};

function Dato({ valor, texto }) {
  return (
    <span className="rounded-3 px-2 py-1 small" style={{ background: "#f0fdf4", color: "#166534" }}>
      <span className="fw-bold">{valor}</span> {texto}
    </span>
  );
}

export default function CiclosAspersion() {
  const anioActual = new Date().getFullYear();
  const [anio, setAnio] = useState(String(anioActual));
  const [fincaUuid, setFincaUuid] = useState("");
  const [todos, setTodos] = useState(null);
  const [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);

  // Se trae el histórico completo una vez (el índice y el intervalo se calculan sobre todo el histórico) y se filtra aquí.
  useEffect(() => {
    apiFetch("/comprobantes-aspersion/ciclos")
      .then((r) => setTodos(r || []))
      .catch((err) => setError(err.message));
  }, []);

  const fincas = useMemo(() => {
    const m = new Map((todos || []).map((c) => [c.fincaUuid, c.finca]));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "es"));
  }, [todos]);
  const anios = useMemo(() => [...new Set([anioActual, ...(todos || []).map((c) => c.anio)])].sort((a, b) => b - a), [todos, anioActual]);
  const filas = (todos || []).filter((c) => (!anio || String(c.anio) === anio) && (!fincaUuid || c.fincaUuid === fincaUuid));
  const POR_PAGINA = 100;
  const paginas = Math.max(1, Math.ceil(filas.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas);
  const visibles = filas.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);
  const totalHa = filas.reduce((a, c) => a + c.hectareas, 0);
  const intervalos = filas.map((c) => c.intervalo).filter((n) => n != null);
  const intervaloProm = intervalos.length ? intervalos.reduce((a, n) => a + n, 0) / intervalos.length : null;

  return (
    <div className="card border-0 rounded-2" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
      <div className="card-body p-3">
        <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
          <div>
            <label className="form-label small mb-1">Año</label>
            <select className="form-select form-select-sm" value={anio} onChange={(e) => {
              setAnio(e.target.value);
              setPagina(1);
            }}>
              <option value="">Todos</option>
              {anios.map((a) => (
                <option key={a} value={String(a)}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label small mb-1">Finca</label>
            <select className="form-select form-select-sm" value={fincaUuid} onChange={(e) => {
              setFincaUuid(e.target.value);
              setPagina(1);
            }}>
              <option value="">Todas</option>
              {fincas.map(([uuid, nombre]) => (
                <option key={uuid} value={uuid}>
                  {nombre}
                </option>
              ))}
            </select>
          </div>
          <FiInfo
            className="text-secondary mb-2"
            style={{ cursor: "help" }}
            title="Cada comprobante de aspersión (sin los anulados) es un ciclo de su finca. Si el comprobante tiene varias aspersiones, se toma la fecha programada de la última. El índice es el número de ciclo de la finca en todo el histórico y el intervalo son los días desde su ciclo anterior."
          />
          {todos && (
            <div className="d-flex flex-wrap gap-2 ms-auto">
              <Dato valor={filas.length} texto="ciclos" />
              <Dato valor={ha(totalHa)} texto="ha asperjadas" />
              {intervaloProm != null && <Dato valor={intervaloProm.toFixed(1)} texto="días de intervalo promedio" />}
            </div>
          )}
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {!todos && !error && <div className="small text-secondary">Cargando...</div>}
        {todos && (
          <div className="rounded-3 border" style={{ overflow: "clip" }}>
            <table className="table table-sm align-middle mb-0 text-center tabla-ciclos" style={{ fontSize: "0.78rem", lineHeight: 1.3 }}>
              <thead style={{ position: "sticky", top: 0, zIndex: 1 }}>
                <tr>
                  <th title="Número de ciclo de la finca">#</th>
                  <th>Semana</th>
                  <th>Mes</th>
                  <th>Fecha</th>
                  <th>Día</th>
                  <th>Finca</th>
                  <th title="Insumo principal + secundarios de la receta">Insumos</th>
                  <th>Hectáreas</th>
                  <th title="Días desde el ciclo anterior de la misma finca">Intervalo</th>
                  <th>Comprobante</th>
                </tr>
              </thead>
              <tbody>
                {filas.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-secondary py-4">
                      No hay ciclos con estos filtros.
                    </td>
                  </tr>
                )}
                {visibles.map((c, i) => {
                  // Franjas por semana: todas las filas de una semana con el mismo fondo.
                  const cambioSemana = i > 0 && visibles[i - 1].semana !== c.semana;
                  const insumos = [c.insumoPrincipal, c.insumosSecundarios].filter(Boolean).join(", ").split(", ").filter(Boolean);
                  return (
                    <tr key={`${c.uuid}-${c.fincaUuid}`} style={{ borderTop: cambioSemana ? "2px solid #cbd5e1" : undefined }}>
                      <td>
                        <span className="badge rounded-pill" style={{ background: "#ecfdf5", color: "#166534", minWidth: 26 }}>
                          {c.indice}
                        </span>
                      </td>
                      <td className="text-nowrap fw-semibold">{c.semana || "—"}</td>
                      <td className="text-secondary">{c.mes}</td>
                      <td className="text-nowrap">
                        {fechaCorta(c.fecha)}
                      </td>
                      <td className="text-secondary">{c.dia}</td>
                      <td className="text-nowrap fw-semibold">{c.finca}</td>
                      <td>
                        {insumos.length === 0
                          ? "—"
                          : insumos.map((n, k) => (
                              <span key={n}>
                                {k > 0 && <span className="text-secondary mx-1">+</span>}
                                <span className={k === 0 ? "fw-semibold" : ""} style={{ color: k === 0 ? "#1e3a8a" : "#475569" }}>
                                  {n}
                                </span>
                              </span>
                            ))}
                      </td>
                      <td className="fw-semibold">{ha(c.hectareas)}</td>
                      <td>
                        {c.intervalo == null ? (
                          <span className="text-secondary">—</span>
                        ) : (
                          <span className="badge rounded-pill text-bg-light border" style={{ minWidth: 52 }}>
                            {c.intervalo} días
                          </span>
                        )}
                      </td>
                      <td className="text-nowrap" title={c.aspersiones ? `Aspersiones: ${c.aspersiones}` : undefined}>
                        <span className="text-secondary">{c.numero}</span>
                        {c.estado === "BORRADOR" && (
                          <span className="badge rounded-pill ms-1" style={{ background: "#fef3c7", color: "#92400e", fontWeight: 500 }}>
                            Borrador
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {todos && paginas > 1 && (
          <div className="d-flex align-items-center justify-content-end gap-2 mt-2 small">
            <span className="text-secondary">
              {(paginaActual - 1) * POR_PAGINA + 1}–{Math.min(paginaActual * POR_PAGINA, filas.length)} de {filas.length}
            </span>
            <button type="button" className="btn btn-sm btn-outline-secondary py-0" disabled={paginaActual === 1} onClick={() => setPagina(paginaActual - 1)}>
              Anterior
            </button>
            <span>
              Página {paginaActual} de {paginas}
            </span>
            <button type="button" className="btn btn-sm btn-outline-secondary py-0" disabled={paginaActual === paginas} onClick={() => setPagina(paginaActual + 1)}>
              Siguiente
            </button>
          </div>
        )}
        <style jsx>{`
          .tabla-ciclos :global(thead th) {
            background: #166534;
            color: #fff;
            font-weight: 600;
            white-space: nowrap;
            padding: 0.3rem 0.5rem;
          }
          .tabla-ciclos :global(tbody td) {
            padding: 0.15rem 0.5rem;
            white-space: nowrap;
          }
          .tabla-ciclos :global(tbody tr:hover td) {
            background: #f0fdf4;
          }
        `}</style>
      </div>
    </div>
  );
}
