"use client";

// Maestro de transportadoras: vienen de Logística (app-banarica) con «Sincronizar con Logística»; no se crean a mano.
// La transportadora de cada finca se asigna en Proyección → Contenedores por transportadora.
import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";

export default function TransportadorasPage() {
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [sincronizando, setSincronizando] = useState(false);
  const [buscar, setBuscar] = useState("");
  const puedeSincronizar = hasPermission("transportadora.sincronizar");

  const cargar = useCallback(() => {
    apiFetch("/transportadoras")
      .then(setItems)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const sincronizar = async () => {
    setSincronizando(true);
    setError("");
    setAviso("");
    try {
      const r = await apiFetch("/transportadoras/sincronizar", { method: "POST" });
      setAviso(`Sincronizado: ${r.creadas} nueva(s), ${r.actualizadas} actualizada(s)${r.inactivas ? `, ${r.inactivas} bloqueada(s) en Logística` : ""}.`);
      cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setSincronizando(false);
    }
  };

  const t = buscar.trim().toLowerCase();
  const visibles = items.filter((x) => !t || x.nombre.toLowerCase().includes(t) || String(x.consecutivo || "").toLowerCase().includes(t));

  return (
    <RequirePermission code="transportadora.ver">
      <div className="px-2 px-md-3 py-2">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-4">
          <div>
            <h1 className="fw-bold h3 mb-1">Transportadoras</h1>
            <p className="text-secondary mb-0">Se sincronizan desde Logística. La transportadora de cada finca se asigna en Proyección → Contenedores por transportadora.</p>
          </div>
          {puedeSincronizar && (
            <button type="button" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-2" onClick={sincronizar} disabled={sincronizando}>
              <FiRefreshCw /> {sincronizando ? "Sincronizando…" : "Sincronizar con Logística"}
            </button>
          )}
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {aviso && <div className="alert alert-success py-2 small">{aviso}</div>}
        <input className="form-control form-control-sm rounded-3 mb-3" style={{ maxWidth: 320 }} placeholder="Buscar por nombre o consecutivo..." value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="table-responsive">
            <table className="table table-hover mb-0 align-middle">
              <thead className="table-light">
                <tr>
                  <th>Consecutivo</th>
                  <th>Transportadora</th>
                  <th>Contacto</th>
                  <th>Fincas asignadas</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {cargando && (
                  <tr>
                    <td colSpan={5} className="text-center text-secondary py-4">Cargando...</td>
                  </tr>
                )}
                {!cargando && visibles.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-secondary py-4">
                      {items.length ? "Ninguna coincide con la búsqueda." : "Todavía no hay transportadoras. Usa «Sincronizar con Logística»."}
                    </td>
                  </tr>
                )}
                {visibles.map((x) => (
                  <tr key={x.uuid}>
                    <td className="small text-secondary">{x.consecutivo || "—"}</td>
                    <td className="fw-medium">{x.nombre}</td>
                    <td className="small text-secondary">{[x.telefono, x.email].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="small">{x.fincas.length ? x.fincas.map((f) => f.nombre).join(", ") : <span className="text-secondary">—</span>}</td>
                    <td>
                      <span className={`badge ${x.estado ? "bg-success-subtle text-success-emphasis" : "bg-secondary-subtle text-secondary-emphasis"}`}>{x.estado ? "Activa" : "Bloqueada"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </RequirePermission>
  );
}
