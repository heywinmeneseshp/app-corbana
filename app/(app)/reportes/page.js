"use client";

import { useEffect, useState } from "react";
import { FiDownload, FiFilter } from "react-icons/fi";
import { apiFetch, apiFetchBlob } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";

// Descargas semanales de racimos (la pestaña de Precipitaciones se quitó por pedido; la precipitación se consulta en su módulo).
export default function ReportesPage() {
  const [puedeVerRacimos, setPuedeVerRacimos] = useState(null);

  useEffect(() => {
    setPuedeVerRacimos(hasPermission("racimo_movimiento.ver"));
  }, []);

  return (
    <RequirePermission code="menu.reportes">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4">
          <h1 className="fw-bold h3 mb-1">Descargas</h1>
          <p className="text-secondary mb-0">Descargas semanales de racimos.</p>
        </div>
        {puedeVerRacimos === false ? (
          <div className="alert alert-secondary small">No tienes permiso para ver las descargas de racimos.</div>
        ) : puedeVerRacimos ? (
          <ReporteSemanalRacimos />
        ) : null}
      </div>
    </RequirePermission>
  );
}

const FORMATOS_RACIMOS = [
  { tipo: "EMBOLSE", label: "Embolse", archivo: "embolsados" },
  { tipo: "REPIQUE", label: "Repique", archivo: "repicados" },
  { tipo: "RECUSE", label: "Recusados", archivo: "recusados" },
  { tipo: "PROCESADO", label: "Procesado", archivo: "procesados" },
];

function ReporteSemanalRacimos() {
  const [semanas, setSemanas] = useState([]);
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [semanaUuid, setSemanaUuid] = useState("");
  const [fincas, setFincas] = useState([]);
  const [fincaUuid, setFincaUuid] = useState(""); // vacío = todas
  const [descargando, setDescargando] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/fincas?limit=100")
      .then((res) => setFincas(res.items || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch(`/semanas?limit=55&anio=${anio}`)
      .then((res) => setSemanas(res.items))
      .catch((err) => setError(err.message));
  }, [anio]);

  async function descargar(tipo, archivo) {
    if (!semanaUuid) {
      setError("Selecciona primero la semana a descargar.");
      return;
    }
    setError("");
    setDescargando(tipo);
    try {
      const params = new URLSearchParams({ semanaUuid, tipo });
      if (fincaUuid) params.set("fincaUuid", fincaUuid);
      const blob = await apiFetchBlob(`/racimo-movimientos/exportar-semanal?${params.toString()}`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const nombreFinca = fincas.find((f) => f.uuid === fincaUuid)?.nombre;
      const codigoSemana = semanas.find((s) => s.uuid === semanaUuid)?.codigo || semanaUuid;
      a.download = `registro-${archivo}-${codigoSemana}${nombreFinca ? `-${nombreFinca}` : ""}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setDescargando("");
    }
  }

  return (
    <div className="card border-0 shadow-sm rounded-4 p-4">
      <p className="text-secondary mb-4">
        Descarga semanal en el formato exacto que espera el sistema externo (Semana, Año, Finca, Lote, Edad,
        Novedad, Cantidad). La Edad se calcula como la diferencia entre la semana descargada y la semana de embolse
        de cada cohorte, más uno.
      </p>

      <div className="row g-2 align-items-end mb-4">
        <div className="col-6 col-md-3">
          <label className="form-label small fw-medium">Año</label>
          <input
            type="number"
            className="form-control rounded-3"
            value={anio}
            onChange={(e) => setAnio(Number(e.target.value))}
          />
        </div>
        <div className="col-6 col-md-4">
          <label className="form-label small fw-medium">Semana a descargar</label>
          <select className="form-select rounded-3" value={semanaUuid} onChange={(e) => setSemanaUuid(e.target.value)}>
            <option value="">Selecciona una semana</option>
            {semanas.map((s) => (
              <option key={s.uuid} value={s.uuid}>
                {s.codigo}
              </option>
            ))}
          </select>
        </div>
        <div className="col-12 col-md-5">
          <label className="form-label small fw-medium">Finca</label>
          <select className="form-select rounded-3" value={fincaUuid} onChange={(e) => setFincaUuid(e.target.value)}>
            <option value="">Todas</option>
            {fincas.map((f) => (
              <option key={f.uuid} value={f.uuid}>
                {f.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="row g-3">
        {FORMATOS_RACIMOS.map((f) => (
          <div className="col-6 col-md-3" key={f.tipo}>
            <button
              type="button"
              className="btn btn-outline-success btn-sm rounded-3 w-100 d-flex align-items-center justify-content-center gap-2"
              disabled={!semanaUuid || descargando === f.tipo}
              onClick={() => descargar(f.tipo, f.archivo)}
            >
              <FiDownload /> {descargando === f.tipo ? "Descargando..." : f.label}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
