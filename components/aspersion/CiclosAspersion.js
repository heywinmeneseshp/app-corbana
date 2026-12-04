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

export default function CiclosAspersion() {
  const anioActual = new Date().getFullYear();
  const [anio, setAnio] = useState(String(anioActual));
  const [fincaUuid, setFincaUuid] = useState("");
  const [todos, setTodos] = useState(null);
  const [error, setError] = useState("");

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
  const totalHa = filas.reduce((a, c) => a + c.hectareas, 0);
  const intervalos = filas.map((c) => c.intervalo).filter((n) => n != null);
  const intervaloProm = intervalos.length ? intervalos.reduce((a, n) => a + n, 0) / intervalos.length : null;

  return (
    <div className="card border-0 rounded-2" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
      <div className="card-body p-3">
        <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
          <div>
            <label className="form-label small mb-1">Año</label>
            <select className="form-select form-select-sm" value={anio} onChange={(e) => setAnio(e.target.value)}>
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
            <select className="form-select form-select-sm" value={fincaUuid} onChange={(e) => setFincaUuid(e.target.value)}>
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
            <span className="text-secondary small ms-auto mb-1">
              {filas.length} ciclo(s) · {ha(totalHa)} ha{intervaloProm != null ? ` · intervalo promedio ${intervaloProm.toFixed(1)} días` : ""}
            </span>
          )}
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {!todos && !error && <div className="small text-secondary">Cargando...</div>}
        {todos && (
          <div className="table-responsive" style={{ maxHeight: "65vh" }}>
            <table className="table table-sm table-hover align-middle mb-0 small">
              <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
                <tr>
                  <th className="text-center">Índice</th>
                  <th>Semana</th>
                  <th>Mes</th>
                  <th>Fecha</th>
                  <th>Día</th>
                  <th>Finca</th>
                  <th title="Insumo principal + secundarios de la receta">Insumos</th>
                  <th className="text-end">Hectáreas</th>
                  <th className="text-end" title="Días desde el ciclo anterior de la misma finca">Intervalo (días)</th>
                  <th>Comprobante</th>
                </tr>
              </thead>
              <tbody>
                {filas.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center text-secondary py-3">
                      No hay ciclos con estos filtros.
                    </td>
                  </tr>
                )}
                {filas.map((c) => (
                  <tr key={`${c.uuid}-${c.fincaUuid}`}>
                    <td className="text-center fw-semibold">{c.indice}</td>
                    <td className="text-nowrap">{c.semana || "—"}</td>
                    <td>{c.mes}</td>
                    <td className="text-nowrap">{fechaCorta(c.fecha)}</td>
                    <td>{c.dia}</td>
                    <td className="text-nowrap fw-medium">{c.finca}</td>
                    <td>{[c.insumoPrincipal, c.insumosSecundarios].filter(Boolean).join(", ").split(", ").filter(Boolean).join(" + ") || "—"}</td>
                    <td className="text-end">{ha(c.hectareas)}</td>
                    <td className="text-end">{c.intervalo ?? "—"}</td>
                    <td className="text-nowrap" title={c.aspersiones ? `Aspersiones: ${c.aspersiones}` : undefined}>
                      {c.numero}
                      {c.estado === "BORRADOR" && <span className="badge text-bg-warning ms-1">Borrador</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
