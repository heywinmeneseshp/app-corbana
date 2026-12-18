"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import ModalShell from "@/components/ModalShell";
import { ESTADOS, Etiqueta, GRAVEDADES, fecha, tipoTexto } from "./comunes";

// Historial de incidentes de un equipo (solo lo básico; el detalle se abre en Incidentes y accidentes).
export default function IncidentesEquipoModal({ equipo, onClose }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    apiFetch(`/incidentes/equipo/${equipo.uuid}`).then(setLista).catch((e) => setError(e.message));
  }, [equipo.uuid]);
  return (
    <ModalShell title={`Incidentes — ${equipo.nombre}`} onClose={onClose} width="52rem">
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {!lista && !error && <div className="small text-secondary">Cargando...</div>}
      {lista?.length === 0 && <div className="small text-secondary">Este equipo no tiene incidentes.</div>}
      {lista?.length > 0 && (
        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0 tabla-compacta">
            <thead className="table-light small text-secondary">
              <tr>
                {["N.°", "Fecha", "Tipo", "Título", "Finca", "Gravedad", "Estado"].map((t) => <th key={t} className="fw-medium">{t}</th>)}
              </tr>
            </thead>
            <tbody>
              {lista.map((i) => (
                <tr key={i.uuid} className="small">
                  <td className="fw-medium">{i.numero}</td>
                  <td className="text-nowrap">{[fecha(i.fecha), i.hora].filter(Boolean).join(" ")}</td>
                  <td>{tipoTexto(i.tipo)}</td>
                  <td>{i.titulo}</td>
                  <td>{i.finca || "—"}</td>
                  <td><Etiqueta lista={GRAVEDADES} id={i.gravedad} /></td>
                  <td><Etiqueta lista={ESTADOS} id={i.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
}
