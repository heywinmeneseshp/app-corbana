"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

// Cambios del área bruta y del área de fumigación de los lotes de una finca: quién la cambió, cuándo y de cuánto a cuánto.
// (El área en producción tiene su propio histórico semanal, debajo.)
const CAMPO = { BRUTA: "Área bruta", FUMIGACION: "Área de fumigación" };
const n = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("es-CO", { maximumFractionDigits: 2 }));
function fechaHora(v) {
  const d = new Date(String(v).replace(" ", "T") + (String(v).endsWith("Z") ? "" : "Z"));
  return d.toLocaleString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function CambiosAreaLotes({ fincaUuid, filtroLote }) {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    apiFetch(`/lotes/historial-areas?fincaUuid=${fincaUuid}`)
      .then((d) => vivo && setFilas(d || []))
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [fincaUuid]);

  const visibles = (filas || []).filter((f) => !filtroLote || f.loteUuid === filtroLote);
  return (
    <div className="mb-4">
      <h3 className="h6 fw-semibold mb-1">Cambios de área bruta y de fumigación</h3>
      <p className="text-secondary small mb-2">Se registran desde el 22-12-2026; los cambios anteriores no quedaron guardados.</p>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {!filas && !error && <div className="text-secondary small">Cargando...</div>}
      {filas && !visibles.length && <div className="text-secondary small">Sin cambios registrados.</div>}
      {visibles.length > 0 && (
        <div className="table-responsive" style={{ maxHeight: 260, overflowY: "auto" }}>
          <table className="table table-sm table-bordered align-middle small mb-0">
            <thead className="table-light" style={{ position: "sticky", top: 0 }}>
              <tr>
                <th>Fecha</th>
                <th>Lote</th>
                <th>Área</th>
                <th className="text-end">Anterior</th>
                <th className="text-end">Nueva</th>
                <th>Usuario</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.id}>
                  <td className="text-nowrap">{fechaHora(f.fecha)}</td>
                  <td>Lote {f.lote}</td>
                  <td>{CAMPO[f.campo] || f.campo}</td>
                  <td className="text-end text-secondary">{n(f.anterior)}</td>
                  <td className="text-end fw-semibold">{n(f.nuevo)}</td>
                  <td>{f.usuario || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
