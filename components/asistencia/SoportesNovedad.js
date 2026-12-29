"use client";

import { useState } from "react";
import { FiPaperclip, FiTrash2, FiX } from "react-icons/fi";
import { apiFetch, apiFetchBlob, apiFetchFormData } from "@/lib/api";

// Soportes de una novedad de asistencia (incapacidad, permiso firmado...). Se guardan en Google Drive.
export const ACEPTA_SOPORTES = "image/*,application/pdf,.doc,.docx,.xls,.xlsx";

export async function subirSoportes(novedadUuid, archivos) {
  if (!archivos?.length) return null;
  const fd = new FormData();
  for (const a of archivos) fd.append("archivos", a);
  return apiFetchFormData(`/asistencia/novedades/${novedadUuid}/soportes`, fd);
}

// Abre la pestaña antes de descargar (si se abre después del await, el navegador la bloquea como ventana emergente).
export async function verSoporte(s) {
  const ventana = window.open("", "_blank");
  try {
    const blob = await apiFetchBlob(`/asistencia/novedades/soportes/${s.uuid}/archivo`);
    const url = URL.createObjectURL(blob);
    if (ventana) ventana.location.href = url;
    else window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    ventana?.close();
    throw e;
  }
}

// Selector de archivos nuevos (aún sin subir) con la lista de los elegidos.
export function ElegirSoportes({ archivos, onChange }) {
  return (
    <div>
      <label className="btn btn-outline-secondary btn-sm rounded-1 d-inline-flex align-items-center gap-1 mb-1">
        <FiPaperclip /> Adjuntar soporte
        <input
          type="file"
          multiple
          accept={ACEPTA_SOPORTES}
          hidden
          onChange={(e) => {
            const nuevos = [...(e.target.files || [])];
            e.target.value = "";
            onChange([...archivos, ...nuevos].slice(0, 10));
          }}
        />
      </label>
      {archivos.length > 0 && (
        <ul className="list-unstyled small mb-0">
          {archivos.map((a, i) => (
            <li key={`${a.name}-${i}`} className="d-flex align-items-center gap-2">
              <FiPaperclip className="text-secondary" /> {a.name}
              <button type="button" className="btn btn-link btn-sm p-0 text-secondary" onClick={() => onChange(archivos.filter((_, j) => j !== i))} title="Quitar">
                <FiX />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
        Imágenes, PDF, Word o Excel; hasta 10 archivos. Se guardan en Google Drive.
      </div>
    </div>
  );
}

// Soportes ya guardados: ver y (si puede) quitar.
export function ListaSoportes({ soportes, puedeQuitar, onCambio }) {
  const [error, setError] = useState("");
  if (!soportes?.length) return null;
  return (
    <div className="small">
      {error && <div className="text-danger">{error}</div>}
      {soportes.map((s) => (
        <div key={s.uuid} className="d-flex align-items-center gap-2">
          <button type="button" className="btn btn-link btn-sm p-0 d-inline-flex align-items-center gap-1" onClick={() => verSoporte(s).catch((e) => setError(e.message))}>
            <FiPaperclip /> {s.nombre || "Soporte"}
          </button>
          {puedeQuitar && (
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-danger"
              title="Quitar soporte"
              onClick={async () => {
                if (!confirm(`¿Quitar el soporte «${s.nombre || "archivo"}»?`)) return;
                try {
                  onCambio(await apiFetch(`/asistencia/novedades/soportes/${s.uuid}`, { method: "DELETE" }));
                } catch (e) {
                  setError(e.message);
                }
              }}
            >
              <FiTrash2 />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
