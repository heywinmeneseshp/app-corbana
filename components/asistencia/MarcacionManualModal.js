"use client";

import { useState } from "react";
import { FiSave } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";
import { hasPermission } from "@/lib/auth";

export const puedeMarcarManual = () => hasPermission("asistencia.novedades.gestionar") || hasPermission("asistencia.marcacion_manual");

// Entrada y/o salida ingresadas a mano para quien olvidó marcar. Quedan identificadas como manuales, con el motivo y quién las ingresó.
export default function MarcacionManualModal({ colaborador, fecha, conEntrada = false, conSalida = false, entradaSugerida = true, onClose }) {
  const [f, setF] = useState({ entrada: conEntrada || !entradaSugerida ? "" : "07:00", salida: "", motivo: "" });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const campo = (k, v) => setF((x) => ({ ...x, [k]: v }));

  async function guardar(e) {
    e.preventDefault();
    setError("");
    if (!f.entrada && !f.salida) return setError("Indica la hora de entrada, de salida o ambas.");
    setGuardando(true);
    try {
      await apiFetch("/asistencia/marcaciones/manual", {
        method: "POST",
        body: JSON.stringify({ colaboradorUuid: colaborador.uuid, fecha, entrada: f.entrada || null, salida: f.salida || null, motivo: f.motivo }),
      });
      onClose(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalShell title={`Marcación manual — ${colaborador.nombre}`} onClose={() => !guardando && onClose(false)} width="30rem" height="auto">
      <form onSubmit={guardar} className="row g-2">
        <div className="col-12 small text-secondary">
          Día <b>{fecha}</b>. La marcación queda registrada como <b>manual</b>, con el motivo y tu usuario.
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium mb-1">Entrada</label>
          <input type="time" className="form-control form-control-sm" value={f.entrada} disabled={conEntrada} onChange={(e) => campo("entrada", e.target.value)} />
          {conEntrada && <div className="text-secondary" style={{ fontSize: "0.7rem" }}>Ya tiene entrada ese día</div>}
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium mb-1">Salida</label>
          <input type="time" className="form-control form-control-sm" value={f.salida} disabled={conSalida} onChange={(e) => campo("salida", e.target.value)} />
          {conSalida && <div className="text-secondary" style={{ fontSize: "0.7rem" }}>Ya tiene salida ese día</div>}
        </div>
        <div className="col-12">
          <label className="form-label small fw-medium mb-1">Motivo</label>
          <input className="form-control form-control-sm" maxLength={255} required minLength={3} placeholder="Ej.: olvidó marcar, celular sin batería" value={f.motivo} onChange={(e) => campo("motivo", e.target.value)} />
        </div>
        {error && <div className="col-12 small text-danger">{error}</div>}
        <div className="col-12 d-flex justify-content-end gap-2 mt-2">
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => onClose(false)} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={guardando}>
            <FiSave /> {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// Marca junto a una hora ingresada a mano: muestra quién la ingresó y el motivo.
export function MarcaManual({ manual }) {
  if (!manual) return null;
  const t = `Ingreso manual${manual.por ? ` por ${manual.por}` : ""}${manual.registrada ? ` el ${new Date(manual.registrada).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "short", timeStyle: "short" })}` : ""}${manual.motivo ? ` · ${manual.motivo}` : ""}`;
  return (
    <span className="badge rounded-pill ms-1 fw-semibold" style={{ background: "#fef3c7", color: "#92400e", fontSize: "0.62rem" }} title={t}>
      Manual
    </span>
  );
}
