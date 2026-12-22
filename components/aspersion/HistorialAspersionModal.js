"use client";

import { useEffect, useState } from "react";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";

// Historial de cambios de una aspersión: quién cambió qué y cuándo (lo registra la API en cada cambio).
const ACCION = {
  CREADA: { texto: "Creada", color: "#166534" },
  EDITADA: { texto: "Editada", color: "#2563eb" },
  REPROGRAMADA: { texto: "Reprogramada", color: "#7c3aed" },
  REVISADA: { texto: "Revisada", color: "#7c3aed" },
  REVISION_QUITADA: { texto: "Revisión quitada", color: "#b45309" },
  AVISO_ENVIADO: { texto: "Aviso enviado", color: "#0891b2" },
  PREPARADA: { texto: "Preparada (insumos descontados)", color: "#0f766e" },
  PREPARACION_REVERTIDA: { texto: "Preparación revertida", color: "#b45309" },
  EJECUTADA: { texto: "Ejecutada", color: "#16a34a" },
  EJECUCION_REVERTIDA: { texto: "Ejecución revertida", color: "#dc2626" },
  CANCELADA: { texto: "Cancelada", color: "#dc2626" },
  ESTADO: { texto: "Cambio de estado", color: "#475569" },
  ELIMINADA: { texto: "Eliminada", color: "#dc2626" },
  INSUMO_AGREGADO: { texto: "Insumo agregado", color: "#2563eb" },
  INSUMO_CAMBIADO: { texto: "Cantidad de insumo cambiada", color: "#2563eb" },
  INSUMO_QUITADO: { texto: "Insumo quitado", color: "#b45309" },
};

function fechaHora(v) {
  if (!v) return "";
  const d = new Date(String(v).replace(" ", "T") + (String(v).endsWith("Z") ? "" : "Z"));
  return d.toLocaleString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function HistorialAspersionModal({ aspersion, onClose }) {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    apiFetch(`/aspersiones/${aspersion.uuid}/historial`)
      .then((d) => vivo && setFilas(d || []))
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [aspersion.uuid]);

  return (
    <ModalShell title={`Historial de cambios · ${aspersion.numero}`} size="xl" onClose={onClose}>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {!filas && !error && <div className="text-secondary small">Cargando...</div>}
      {filas && !filas.length && (
        <div className="text-secondary small">Sin cambios registrados. El historial se lleva desde el 22-12-2026: los cambios anteriores no quedaron guardados.</div>
      )}
      {filas && filas.length > 0 && (
        <div className="table-responsive">
          <table className="table table-sm align-middle small mb-0">
            <thead className="table-light">
              <tr>
                <th style={{ width: 130 }}>Fecha</th>
                <th style={{ width: 130 }}>Usuario</th>
                <th style={{ width: 170 }}>Acción</th>
                <th>Qué cambió</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => {
                const a = ACCION[f.accion] || { texto: f.accion, color: "#475569" };
                return (
                  <tr key={f.id}>
                    <td className="text-nowrap">{fechaHora(f.fecha)}</td>
                    <td>{f.usuario}</td>
                    <td>
                      <span className="badge rounded-1 fw-medium" style={{ background: `${a.color}1a`, color: a.color }}>{a.texto}</span>
                    </td>
                    <td>
                      {f.cambios.length === 0 && <span className="text-secondary">—</span>}
                      {f.cambios.map((c, i) => (
                        <div key={i}>
                          <span className="fw-semibold">{c.campo}:</span>{" "}
                          {f.accion === "CREADA" ? (
                            <span>{c.nuevo}</span>
                          ) : (
                            <>
                              <span className="text-secondary text-decoration-line-through">{c.anterior}</span> → <span>{c.nuevo}</span>
                            </>
                          )}
                        </div>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
}
