"use client";

// Comprobantes de aspersión → pestaña Indicadores: áreas asperjadas, ciclos por finca y productividad de aspersión.
// Filtros: año, hasta qué semana y finca.
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import SemanaAutocomplete from "@/components/SemanaAutocomplete";
import AreasAsperjadasSemana from "@/components/reportes/AreasAsperjadasSemana";
import CiclosPorFinca from "@/components/reportes/CiclosPorFinca";
import ProductividadSanidad from "@/components/reportes/ProductividadSanidad";

export default function IndicadoresAspersion({ onVerCiclos }) {
  const anioActual = new Date().getFullYear();
  const [anio, setAnio] = useState(anioActual);
  const [semanas, setSemanas] = useState([]);
  const [semanaUuid, setSemanaUuid] = useState("");
  const [fincas, setFincas] = useState([]);
  const [fincaUuid, setFincaUuid] = useState("");

  useEffect(() => {
    apiFetch("/fincas?limit=100")
      .then((r) => setFincas((r?.items || []).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))))
      .catch(() => {});
  }, []);
  useEffect(() => {
    apiFetch(`/semanas?anio=${anio}&limit=100`)
      .then((r) => setSemanas((r?.items || []).sort((a, b) => a.numeroSemana - b.numeroSemana)))
      .catch(() => {});
  }, [anio]);

  const hastaSemana = semanas.find((s) => s.uuid === semanaUuid)?.numeroSemana;
  const filtros = { anio, hastaSemana, fincaUuid };
  return (
    <>
      <div className="d-flex flex-wrap align-items-end gap-2">
        <div>
          <label className="form-label small mb-1">Año</label>
          <select
            className="form-select form-select-sm"
            value={anio}
            onChange={(e) => {
              setAnio(Number(e.target.value));
              setSemanaUuid("");
            }}
          >
            {[0, 1, 2, 3].map((i) => (
              <option key={i} value={anioActual - i}>
                {anioActual - i}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="form-label small mb-1">Hasta la semana</label>
          <SemanaAutocomplete semanas={semanas} value={semanaUuid} onChange={setSemanaUuid} placeholder="Actual" width={150} limit={60} />
        </div>
        <div>
          <label className="form-label small mb-1">Finca</label>
          <select className="form-select form-select-sm" value={fincaUuid} onChange={(e) => setFincaUuid(e.target.value)}>
            <option value="">Todas</option>
            {fincas.map((f) => (
              <option key={f.uuid} value={f.uuid}>
                {f.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>
      <AreasAsperjadasSemana {...filtros} />
      <CiclosPorFinca {...filtros} onVerDetalles={onVerCiclos} />
      <ProductividadSanidad vista="aspersion" {...filtros} />
    </>
  );
}
