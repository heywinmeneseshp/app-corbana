"use client";

// Comprobantes de aspersión → pestaña Ciclos: histórico donde cada comprobante es un ciclo de su finca, con la fecha
// programada de su última aspersión y el intervalo en días desde el ciclo anterior de la misma finca.
import { useEffect, useMemo, useState } from "react";
import { FiInfo } from "react-icons/fi";
import { apiFetch } from "@/lib/api";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
// Mes 01 (enero) a 12 (diciembre); día 01 (lunes) a 07 (domingo).
const dosDigitos = (i) => (i >= 0 ? String(i + 1).padStart(2, "0") : "—");
const numeroMes = (m) => dosDigitos(MESES.indexOf(m));
const numeroDia = (d) => dosDigitos(DIAS.indexOf(d));

const MEDIO_LABEL = { AVION: "Avión", DRON: "Dron", TERRESTRE: "Terrestre" };

const ha = (n) =>
  Number(n).toLocaleString("es-CO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const fechaCorta = (f) => {
  const [a, m, d] = String(f).split("-");
  return `${d}/${m}/${a}`;
};

export default function CiclosAspersion() {
  const anioActual = new Date().getFullYear();
  const [anio, setAnio] = useState(String(anioActual));
  const [fincaUuid, setFincaUuid] = useState("");
  const [todos, setTodos] = useState(null);
  const [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);

  // Se trae el histórico completo una vez (el índice y el intervalo se calculan sobre todo el histórico) y se filtra aquí.
  useEffect(() => {
    apiFetch("/comprobantes-aspersion/ciclos")
      .then((r) => setTodos(r || []))
      .catch((err) => setError(err.message));
  }, []);

  const fincas = useMemo(() => {
    const m = new Map((todos || []).map((c) => [c.fincaUuid, c.finca]));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], "es"));
  }, [todos]);
  const anios = useMemo(
    () =>
      [...new Set([anioActual, ...(todos || []).map((c) => c.anio)])].sort(
        (a, b) => b - a,
      ),
    [todos, anioActual],
  );
  const filas = (todos || []).filter(
    (c) =>
      (!anio || String(c.anio) === anio) &&
      (!fincaUuid || c.fincaUuid === fincaUuid),
  );
  const POR_PAGINA = 50;
  const paginas = Math.max(1, Math.ceil(filas.length / POR_PAGINA));
  const paginaActual = Math.min(pagina, paginas);
  const visibles = filas.slice(
    (paginaActual - 1) * POR_PAGINA,
    paginaActual * POR_PAGINA,
  );
  const totalHa = filas.reduce((a, c) => a + c.hectareas, 0);
  const intervalos = filas.map((c) => c.intervalo).filter((n) => n != null);
  const intervaloProm = intervalos.length
    ? intervalos.reduce((a, n) => a + n, 0) / intervalos.length
    : null;

  const caja = { boxShadow: "0 1px 3px rgba(0,0,0,.06)" };
  return (
    <>
      <div className="card border-0 rounded-2 mb-3" style={caja}>
        <div className="card-body p-3">
          <div className="d-flex flex-wrap align-items-end gap-2">
            <div>
              <label className="form-label small mb-1">Año</label>
              <select
                className="form-select form-select-sm"
                value={anio}
                onChange={(e) => {
                  setAnio(e.target.value);
                  setPagina(1);
                }}
              >
                <option value="">Todos</option>
                {anios.map((a) => (
                  <option key={a} value={String(a)}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label small mb-1">Finca</label>
              <select
                className="form-select form-select-sm"
                value={fincaUuid}
                onChange={(e) => {
                  setFincaUuid(e.target.value);
                  setPagina(1);
                }}
              >
                <option value="">Todas</option>
                {fincas.map(([uuid, nombre]) => (
                  <option key={uuid} value={uuid}>
                    {nombre}
                  </option>
                ))}
              </select>
            </div>
            <FiInfo
              className="text-secondary mb-2"
              style={{ cursor: "help" }}
              title="Cada comprobante de aspersión (sin los anulados) es un ciclo de su finca. Si el comprobante tiene varias aspersiones, se toma la fecha programada de la última. El índice es el número de ciclo de la finca en todo el histórico y el intervalo son los días desde su ciclo anterior."
            />
            {todos && (
              <span className="small text-secondary ms-auto">
                {filas.length} ciclo(s) · {ha(totalHa)} ha
                {intervaloProm != null
                  ? ` · intervalo promedio ${intervaloProm.toFixed(1)} días`
                  : ""}
              </span>
            )}
          </div>
        </div>
      </div>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      <div className="card border-0 rounded-2 overflow-hidden" style={caja}>
        <div className="table-responsive">
          <table
            className="table table-sm table-hover mb-0 align-middle text-center text-nowrap tabla-tarjetas-movil"
            style={{ fontSize: "0.72rem" }}
          >
            <thead>
              <tr
                className="table-light text-secondary"
                style={{ borderBottom: "1px solid #e9ecef" }}
              >
                <th className="fw-medium" title="Número de ciclo de la finca">
                  #
                </th>
                <th className="fw-medium text-nowrap">Semana</th>
                <th className="fw-medium">Mes</th>
                <th className="fw-medium">Fecha</th>
                <th className="fw-medium">Día</th>
                <th className="fw-medium">Finca</th>
                <th
                  className="fw-medium"
                  title="Insumo principal + secundarios de la receta"
                >
                  Insumos
                </th>
                <th className="fw-medium text-nowrap">Ha aplicadas</th>
                <th
                  className="fw-medium"
                  title="Días desde el ciclo anterior de la misma finca"
                >
                  Intervalo (días)
                </th>
                <th className="fw-medium">Medio</th>
                <th className="fw-medium">Comprobante</th>
              </tr>
            </thead>
            <tbody>
              {!todos && !error && (
                <tr>
                  <td colSpan={11} className="text-secondary py-3 small">
                    Cargando...
                  </td>
                </tr>
              )}
              {todos && filas.length === 0 && (
                <tr>
                  <td colSpan={11} className="text-secondary py-3 small">
                    No hay ciclos con estos filtros.
                  </td>
                </tr>
              )}
              {visibles.map((c) => (
                <tr key={`${c.uuid}-${c.fincaUuid}`}>
                  <td data-label="Ciclo #" className="fw-semibold">{c.indice}</td>
                  <td data-label="Semana" className="text-nowrap">{c.semana || "—"}</td>
                  <td data-label="Mes" data-solo-escritorio title={c.mes}>{numeroMes(c.mes)}</td>
                  <td data-label="Fecha" className="text-nowrap">{fechaCorta(c.fecha)}</td>
                  <td data-label="Día" data-solo-escritorio title={c.dia}>{numeroDia(c.dia)}</td>
                  <td data-label="Finca" className="text-nowrap">{c.finca}</td>
                  <td data-label="Insumos" data-ancho>
                    {[c.insumoPrincipal, c.insumosSecundarios]
                      .filter(Boolean)
                      .join(", ")
                      .split(", ")
                      .filter(Boolean)
                      .join(" + ") || "—"}
                  </td>
                  <td data-label="Ha aplicadas" className="text-nowrap">{ha(c.hectareas)}</td>
                  <td data-label="Intervalo (días)">{c.intervalo ?? "—"}</td>
                  <td data-label="Medio">{MEDIO_LABEL[c.medio] || "—"}</td>
                  <td data-label="Comprobante"
                    className="text-nowrap"
                    title={
                      c.aspersiones
                        ? `Aspersiones: ${c.aspersiones}`
                        : undefined
                    }
                  >
                    {c.numero}
                    {c.estado === "BORRADOR" && (
                      <span className="badge text-bg-warning ms-1">
                        Borrador
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-3">
        <span className="small text-secondary">
          Página {paginaActual} de {paginas} ({filas.length} ciclo(s))
        </span>
        {paginas > 1 && (
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary rounded-3"
              disabled={paginaActual <= 1}
              onClick={() => setPagina(paginaActual - 1)}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary rounded-3"
              disabled={paginaActual >= paginas}
              onClick={() => setPagina(paginaActual + 1)}
            >
              Siguiente
            </button>
          </div>
        )}
      </div>
    </>
  );
}
