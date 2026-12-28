"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import ModalShell from "@/components/ModalShell";

// Días que debe trabajar cada colaborador (para el ausentismo de los informes) y si marca asistencia. Se puede cambiar a uno o a
// varios a la vez: se marcan en la lista y se aplica el patrón elegido. Por defecto, lunes a sábado.
const DIAS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const PREDETERMINADO = "1111110";
const texto = (p) => (p === PREDETERMINADO ? "Lunes a sábado" : p === "1111100" ? "Lunes a viernes" : p.split("").map((d, k) => (d === "1" ? DIAS[k] : null)).filter(Boolean).join(", ") || "Ninguno");

export default function DiasLaboralesModal({ modulo, onClose }) {
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [buscar, setBuscar] = useState("");
  const [sitio, setSitio] = useState("");
  const [seleccion, setSeleccion] = useState(new Set());
  const [patron, setPatron] = useState(PREDETERMINADO);
  const [guardando, setGuardando] = useState(false);
  const [cambio, setCambio] = useState(false);
  const [aviso, setAviso] = useState("");

  const cargar = () => {
    setCargando(true);
    apiFetch(`/asistencia/dias-laborales${modulo ? `?modulo=${modulo}` : ""}`)
      .then(setLista)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  };
  useEffect(() => {
    Promise.resolve().then(cargar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modulo]);

  const sitios = useMemo(() => [...new Set(lista.map((c) => c.sitio || "Sin sitio"))].sort(), [lista]);
  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return lista.filter((c) => (!sitio || (c.sitio || "Sin sitio") === sitio) && (!q || `${c.nombre} ${c.documento || ""} ${c.cargo || ""}`.toLowerCase().includes(q)));
  }, [lista, buscar, sitio]);
  const todosVisibles = visibles.length > 0 && visibles.every((c) => seleccion.has(c.uuid));

  const alternar = (uuid) =>
    setSeleccion((s) => {
      const n = new Set(s);
      if (n.has(uuid)) n.delete(uuid);
      else n.add(uuid);
      return n;
    });
  const alternarVisibles = () =>
    setSeleccion((s) => {
      const n = new Set(s);
      visibles.forEach((c) => (todosVisibles ? n.delete(c.uuid) : n.add(c.uuid)));
      return n;
    });

  async function aplicar(body, mensaje) {
    if (!seleccion.size) return;
    setGuardando(true);
    setError("");
    try {
      const r = await apiFetch("/asistencia/dias-laborales", { method: "PUT", body: JSON.stringify({ colaboradorUuids: [...seleccion], ...body }) });
      setAviso(`${mensaje}: ${r.actualizados} colaborador(es).`);
      setCambio(true);
      setSeleccion(new Set());
      cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalShell title="Días laborales de los colaboradores" onClose={() => onClose(cambio)} width="52rem">
      <p className="small text-secondary">
        Los días marcados son los que cada colaborador debe trabajar; si no marca ni tiene novedad ese día, cuenta como ausencia sin justificar. Los festivos no cuentan. Quien
        tiene «No marca asistencia» no aparece en el ausentismo.
      </p>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {aviso && <div className="alert alert-success py-2 small">{aviso}</div>}

      <div className="border rounded-3 p-2 mb-3 bg-light">
        <div className="small fw-semibold mb-1">Aplicar a los {seleccion.size} seleccionado(s)</div>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="btn-group btn-group-sm">
            {DIAS.map((d, k) => (
              <button
                key={d}
                type="button"
                className={`btn btn-sm rounded-1 ${patron[k] === "1" ? "btn-success" : "btn-outline-secondary"}`}
                onClick={() => setPatron((p) => p.slice(0, k) + (p[k] === "1" ? "0" : "1") + p.slice(k + 1))}
              >
                {d}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-sm btn-link" onClick={() => setPatron(PREDETERMINADO)}>
            Lu–Sá
          </button>
          <button type="button" className="btn btn-sm btn-link" onClick={() => setPatron("1111100")}>
            Lu–Vi
          </button>
          <button type="button" className="btn btn-sm btn-success rounded-1" disabled={!seleccion.size || guardando} onClick={() => aplicar({ diasLaborales: patron }, "Días laborales actualizados")}>
            Aplicar días
          </button>
          <span className="vr" />
          <button type="button" className="btn btn-sm btn-outline-secondary rounded-1" disabled={!seleccion.size || guardando} onClick={() => aplicar({ marcaAsistencia: false }, "Marcados como «No marca asistencia»")}>
            No marca asistencia
          </button>
          <button type="button" className="btn btn-sm btn-outline-secondary rounded-1" disabled={!seleccion.size || guardando} onClick={() => aplicar({ marcaAsistencia: true }, "Marcados como «Marca asistencia»")}>
            Sí marca
          </button>
        </div>
      </div>

      <div className="row g-2 mb-2">
        <div className="col">
          <input type="search" className="form-control form-control-sm" placeholder="Buscar por nombre, identificación o cargo" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        </div>
        <div className="col-auto">
          <select className="form-select form-select-sm" value={sitio} onChange={(e) => setSitio(e.target.value)}>
            <option value="">Todos los sitios</option>
            {sitios.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {cargando ? (
        <div className="small text-secondary">Cargando...</div>
      ) : (
        <div className="table-responsive" style={{ maxHeight: "45vh" }}>
          <table className="table table-sm table-hover small align-middle mb-0">
            <thead className="table-light" style={{ position: "sticky", top: 0 }}>
              <tr>
                <th style={{ width: 30 }}>
                  <input type="checkbox" className="form-check-input" checked={todosVisibles} onChange={alternarVisibles} title="Seleccionar los de la lista" />
                </th>
                <th>Colaborador</th>
                <th>Sitio</th>
                <th>Días laborales</th>
                <th className="text-center">Marca asistencia</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => (
                <tr key={c.uuid} role="button" onClick={() => alternar(c.uuid)} className={seleccion.has(c.uuid) ? "table-success" : ""}>
                  <td>
                    <input type="checkbox" className="form-check-input" checked={seleccion.has(c.uuid)} readOnly />
                  </td>
                  <td>
                    <div className="fw-semibold">{c.nombre}</div>
                    <div className="text-secondary" style={{ fontSize: "0.72rem" }}>
                      {[c.documento, c.cargo].filter(Boolean).join(" · ")}
                    </div>
                  </td>
                  <td>{c.sitio || "—"}</td>
                  <td>{texto(c.diasLaborales)}</td>
                  <td className="text-center">{c.marcaAsistencia ? "Sí" : <span className="text-secondary">No</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
}
