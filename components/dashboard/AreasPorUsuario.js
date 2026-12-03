"use client";

import { useEffect, useState } from "react";
import { FiInfo, FiSettings, FiUsers } from "react-icons/fi";
import { apiFetch } from "@/lib/api";

const ha = (n) => (n == null ? "—" : Number(n).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const pct = (n) => (n == null ? "—" : `${Number(n).toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);

function Celda({ valor, porcentaje, color }) {
  return (
    <td className="text-end" style={{ minWidth: 130 }}>
      <div className="fw-semibold">{ha(valor)}</div>
      <div className="d-flex align-items-center justify-content-end gap-1" style={{ fontSize: "0.7rem" }}>
        <div style={{ width: 50, height: 4, background: "#e5e7eb", borderRadius: 2 }}>
          <div style={{ width: `${Math.min(100, porcentaje || 0)}%`, height: 4, background: color, borderRadius: 2 }} />
        </div>
        <span className="text-secondary">{pct(porcentaje)}</span>
      </div>
    </td>
  );
}

// Inicio: áreas de las fincas asignadas a cada usuario (bruta, fumigación y producción) y su % sobre el total de las fincas.
export default function AreasPorUsuario() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  // Usuarios que se ven en la tabla (se recuerda en este navegador); null = todos.
  const [visibles, setVisibles] = useState(null);
  const [config, setConfig] = useState(false);
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem("areasPorUsuario.visibles") || "null");
      if (Array.isArray(g)) setVisibles(g); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {
      /* sin preferencias */
    }
  }, []);
  const guardarVisibles = (lista) => {
    setVisibles(lista);
    try {
      if (lista === null) localStorage.removeItem("areasPorUsuario.visibles");
      else localStorage.setItem("areasPorUsuario.visibles", JSON.stringify(lista));
    } catch {
      /* sin almacenamiento */
    }
  };
  useEffect(() => {
    apiFetch("/fincas/areas-por-usuario")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);
  if (error) return null;
  if (!data) return null;
  const t = data.total;
  const esVisible = (u) => visibles === null || visibles.includes(u.uuid);
  const filas = data.items.filter(esVisible);
  const alternar = (uuid) => {
    const actual = visibles === null ? data.items.map((u) => u.uuid) : visibles;
    const nueva = actual.includes(uuid) ? actual.filter((x) => x !== uuid) : [...actual, uuid];
    guardarVisibles(nueva.length === data.items.length ? null : nueva);
  };
  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 mt-3">
      <div className="d-flex align-items-center gap-2 mb-2">
        <FiUsers className="text-success" />
        <span className="fw-semibold">Áreas por usuario</span>
        <FiInfo
          className="text-secondary"
          style={{ cursor: "help" }}
          title="Suma de las áreas de las fincas asignadas a cada usuario (lotes activos): bruta, de fumigación y en producción (la última registrada). El % es sobre el total de las fincas propias activas; si dos usuarios comparten una finca, cuenta para ambos. Los usuarios sin fincas asignadas ven todas y no aparecen."
        />
        <span className="text-secondary small ms-auto">
          Total {t.fincas} fincas: {ha(t.bruta)} ha brutas · {ha(t.fumigacion)} ha fumigación · {ha(t.produccion)} ha producción
        </span>
        <div className="position-relative">
          <button type="button" className={`btn btn-link btn-sm p-0 border-0 text-decoration-none ${visibles === null ? "text-secondary" : "text-warning"}`} onClick={() => setConfig((v) => !v)} title="Elegir los usuarios que se ven en la tabla">
            <FiSettings />
            {visibles !== null && <span className="ms-1 small">{filas.length}/{data.items.length}</span>}
          </button>
          {config && (
            <div className="card shadow position-absolute end-0 p-2 small" style={{ zIndex: 30, top: "110%", width: 280 }}>
              <div className="d-flex align-items-center justify-content-between mb-1">
                <span className="fw-semibold">Usuarios visibles</span>
                <button type="button" className="btn-close" style={{ fontSize: "0.6rem" }} onClick={() => setConfig(false)} />
              </div>
              <div className="d-flex gap-2 mb-1 border-bottom pb-1">
                <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none" onClick={() => guardarVisibles(null)}>
                  Todos
                </button>
                <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none" onClick={() => guardarVisibles([])}>
                  Ninguno
                </button>
              </div>
              <div style={{ maxHeight: 300, overflowY: "auto" }}>
                {data.items.map((u) => (
                  <label key={u.uuid} className="d-flex align-items-center gap-2 py-1 mb-0" style={{ cursor: "pointer" }}>
                    <input type="checkbox" className="form-check-input m-0" checked={esVisible(u)} onChange={() => alternar(u.uuid)} />
                    <span className="text-truncate">{u.nombre}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {filas.length === 0 ? (
        <div className="small text-secondary">{data.items.length === 0 ? "Ningún usuario tiene fincas asignadas." : "No hay usuarios seleccionados: elígelos con la tuerca."}</div>
      ) : (
        <div className="table-responsive" style={{ maxHeight: 420 }}>
          <table className="table table-sm table-hover align-middle mb-0 small">
            <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
              <tr>
                <th>Usuario</th>
                <th>Fincas</th>
                <th className="text-end">Área bruta (ha)</th>
                <th className="text-end">Área fumigación (ha)</th>
                <th className="text-end">Área producción (ha)</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((u) => (
                <tr key={u.uuid}>
                  <td className="fw-medium text-nowrap">{u.nombre}</td>
                  <td className="text-secondary" style={{ maxWidth: 360 }} title={u.fincas.join(", ")}>
                    <span className="badge text-bg-light border me-1">{u.fincas.length}</span>
                    {u.fincas.join(", ")}
                  </td>
                  <Celda valor={u.bruta} porcentaje={u.pctBruta} color="#16a34a" />
                  <Celda valor={u.fumigacion} porcentaje={u.pctFumigacion} color="#2563eb" />
                  <Celda valor={u.produccion} porcentaje={u.pctProduccion} color="#b45309" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
