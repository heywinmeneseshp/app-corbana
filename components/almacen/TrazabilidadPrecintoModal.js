"use client";

// Trazabilidad del precinto de un almacén: cada cierre y apertura con serial, quién, cuándo (hora real en campo), novedades,
// fotos (se amplían en la misma pantalla) y la firma.
import { useEffect, useState } from "react";
import ModalShell from "@/components/ModalShell";
import { FotoSello } from "@/components/aspersion/SelloDronModal";
import { rutaArchivoPrecinto } from "@/components/almacen/PrecintoModal";
import { apiFetch } from "@/lib/api";

const nombre = (u) => (u ? [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario : "—");
const fechaHora = (v) => (v ? new Date(v).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "—");

export default function TrazabilidadPrecintoModal({ almacen, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch(`/inventarios/almacenes/${almacen.uuid}/precinto`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [almacen.uuid]);

  return (
    <ModalShell title={`Precinto · ${almacen.nombre}`} onClose={onClose} width="52rem" height="auto">
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {!data && !error && <div className="text-secondary small">Cargando…</div>}
      {data && data.eventos.length === 0 && <div className="text-secondary small">Todavía no hay cierres ni aperturas registrados.</div>}
      {data?.eventos.map((e) => (
        <div key={e.uuid} className={`border rounded-3 p-2 mb-2 small ${e.resultado === "NOVEDAD" ? "border-danger" : ""}`}>
          <div className="d-flex flex-wrap justify-content-between gap-2">
            <div>
              <span className={`badge me-2 ${e.tipo === "CIERRE" ? "bg-secondary-subtle text-secondary-emphasis" : "bg-primary-subtle text-primary-emphasis"}`}>
                {e.tipo === "CIERRE" ? "Cierre" : "Apertura"}
              </span>
              Precinto <strong>{e.serial}</strong>
              {e.tipo === "APERTURA" && (
                <span className={e.resultado === "NOVEDAD" ? "text-danger fw-semibold ms-2" : "text-success ms-2"}>
                  {e.resultado === "NOVEDAD" ? "Con novedad" : "Normal"}
                </span>
              )}
            </div>
            <div className="text-secondary">
              {nombre(e.registradoPor)} · {fechaHora(e.realizadoEn)}
            </div>
          </div>
          {e.tipo === "APERTURA" && e.resultado === "NOVEDAD" && (
            <div className="text-danger mt-1">
              {e.serialEsperado ? `Esperado: ${e.serialEsperado}. ` : "Sin cierre previo. "}
              {e.precintoRoto ? "Precinto roto o manipulado. " : ""}
            </div>
          )}
          {e.observacion && <div className="mt-1">Observación: {e.observacion}</div>}
          <div className="d-flex flex-wrap align-items-end gap-2 mt-2">
            {Array.from({ length: e.fotos || 1 }, (_, i) => (
              <div key={i} style={{ width: 120 }}>
                <FotoSello uuid={e.uuid} indice={i} ruta={rutaArchivoPrecinto(e.uuid, { indice: i })} />
              </div>
            ))}
            {e.tieneFirma && (
              <div style={{ width: 140 }} className="ms-auto text-center">
                <FotoSello uuid={e.uuid} titulo="Firma" ruta={rutaArchivoPrecinto(e.uuid, { firma: true })} />
              </div>
            )}
          </div>
        </div>
      ))}
    </ModalShell>
  );
}
