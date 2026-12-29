"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { esAdministrador } from "@/lib/laborEstados";
import ModalShell from "@/components/ModalShell";

// Horarios de trabajo (horas por día, lunes→domingo). Cada finca y lugar tiene el suyo; el colaborador usa el de su sitio habitual salvo
// que tenga uno propio. De aquí salen los días que debe trabajar (ausencias), las horas extra (lo que pase de las horas del día) y las
// horas que debía hacer en el periodo. Los festivos no cuentan. Por defecto: lunes a sábado, 8 h.
const DIAS = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
const PREDETERMINADO = [8, 8, 8, 8, 8, 8, 0];
const total = (h) => Math.round(h.reduce((t, x) => t + (Number(x) || 0), 0) * 100) / 100;
const fmt = (x) => (Number(x) || 0).toLocaleString("es-CO", { maximumFractionDigits: 2 });
const ORIGEN = { COLABORADOR: ["Propio", "bg-primary-subtle text-primary"], FINCA: ["De la finca", "bg-success-subtle text-success"], LUGAR: ["Del lugar", "bg-success-subtle text-success"], PREDETERMINADO: ["Predeterminado", "bg-secondary-subtle text-secondary"] };

// Reparte un total semanal por igual entre los días que ya tienen horas (si ninguno, lunes a sábado); el último ajusta el redondeo.
function repartir(valor, totalSemana) {
  if (!Number.isFinite(totalSemana) || totalSemana < 0) return valor;
  let dias = valor.map((x, k) => (Number(x) > 0 ? k : null)).filter((k) => k !== null);
  if (!dias.length) dias = [0, 1, 2, 3, 4, 5];
  const base = Math.floor((totalSemana / dias.length) * 100) / 100;
  const out = valor.map(() => 0);
  dias.forEach((k, i) => (out[k] = i === dias.length - 1 ? Math.round((totalSemana - base * (dias.length - 1)) * 100) / 100 : base));
  return out;
}

// Celda de un día en las tablas: horas o «—» si no se trabaja.
const celdaDia = (x) => (Number(x) > 0 ? fmt(x) : <span className="text-secondary">—</span>);

// 7 casillas de horas y el total de la semana (editable: al escribirlo se reparte entre los días con horas).
// Filas compactas en las tablas de horarios.
const ESTILO_COMPACTO = ".tabla-horarios > :not(caption) > * > * { padding: 0.2rem 0.35rem; }";

function EditorHoras({ valor, onChange, disabled }) {
  const [totalEd, setTotalEd] = useState(null);
  return (
    <div className="d-flex flex-wrap align-items-end gap-1">
      {DIAS.map((d, k) => (
        <div key={d} className="text-center">
          <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
            {d}
          </div>
          <input
            type="number"
            min="0"
            max="24"
            step="0.1"
            disabled={disabled}
            className="form-control form-control-sm text-center px-1"
            style={{ width: 52 }}
            value={valor[k]}
            onChange={(e) => onChange(valor.map((x, i) => (i === k ? e.target.value : x)))}
          />
        </div>
      ))}
      <div className="ms-1 text-center">
        <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
          Total semana
        </div>
        <input
          type="number"
          min="0"
          max="168"
          step="0.5"
          disabled={disabled}
          className="form-control form-control-sm text-center px-1 fw-semibold"
          style={{ width: 70 }}
          value={totalEd ?? total(valor)}
          onFocus={() => setTotalEd(String(total(valor)))}
          onChange={(e) => setTotalEd(e.target.value)}
          onBlur={() => {
            if (totalEd !== null && totalEd !== "") onChange(repartir(valor, Number(totalEd)));
            setTotalEd(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          title="Escribe el total y se reparte por igual entre los días con horas"
        />
      </div>
    </div>
  );
}

export default function DiasLaboralesModal({ modulo, onClose }) {
  const admin = esAdministrador();
  const [pestana, setPestana] = useState("sitios");
  const [cambio, setCambio] = useState(false);

  return (
    <ModalShell title="Horarios de trabajo" onClose={() => onClose(cambio)} width="60rem">
      <p className="small text-secondary">
        Horas que se trabajan cada día. Cada colaborador usa el horario de su finca o lugar habitual, salvo que tenga uno propio. Con esto se calculan las ausencias (días con
        horas que no marcó ni tiene novedad), las horas extra (lo que pase de las horas de ese día) y las horas que debía hacer. Los festivos no cuentan.
      </p>
      <ul className="nav nav-pills small mb-3 gap-1">
        {[
          ["sitios", "Por finca y lugar"],
          ["colaboradores", "Por colaborador"],
        ].map(([k, l]) => (
          <li className="nav-item" key={k}>
            <button type="button" className={`nav-link py-1 px-3 rounded-1 ${pestana === k ? "active" : "text-secondary"}`} onClick={() => setPestana(k)}>
              {l}
            </button>
          </li>
        ))}
      </ul>
      <style>{ESTILO_COMPACTO}</style>
      {pestana === "sitios" ? <HorariosSitios admin={admin} onCambio={() => setCambio(true)} /> : <HorariosColaboradores modulo={modulo} onCambio={() => setCambio(true)} />}
    </ModalShell>
  );
}

function HorariosSitios({ admin, onCambio }) {
  const [sitios, setSitios] = useState([]);
  const [edicion, setEdicion] = useState({}); // uuid → horas en edición
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState("");
  const [error, setError] = useState("");
  const [buscar, setBuscar] = useState("");
  const [seleccion, setSeleccion] = useState(new Set());
  const [horasLote, setHorasLote] = useState(PREDETERMINADO);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    apiFetch("/asistencia/horarios-sitios")
      .then((r) => setSitios(r || []))
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, []);

  async function guardar(s, horario) {
    setGuardando(s.uuid);
    setError("");
    try {
      const r = await apiFetch("/asistencia/horarios-sitios", { method: "PUT", body: JSON.stringify({ tipo: s.tipo, uuid: s.uuid, horario: horario ? horario.map((x) => Number(x) || 0) : null }) });
      setSitios((l) => l.map((x) => (x.uuid === s.uuid ? { ...x, horario: r.horario, propio: r.propio, horasSemana: total(r.horario) } : x)));
      setEdicion((e) => {
        const n = { ...e };
        delete n[s.uuid];
        return n;
      });
      onCambio();
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando("");
    }
  }

  // Aplica el mismo horario (o el predeterminado) a todas las fincas y lugares seleccionados.
  async function aplicarLote(horario) {
    const elegidos = sitios.filter((s) => seleccion.has(s.uuid));
    if (!elegidos.length) return;
    setGuardando("lote");
    setError("");
    setAviso("");
    let ok = 0;
    const fallos = [];
    for (const s of elegidos) {
      try {
        const r = await apiFetch("/asistencia/horarios-sitios", { method: "PUT", body: JSON.stringify({ tipo: s.tipo, uuid: s.uuid, horario: horario ? horario.map((x) => Number(x) || 0) : null }) });
        setSitios((l) => l.map((x) => (x.uuid === s.uuid ? { ...x, horario: r.horario, propio: r.propio, horasSemana: total(r.horario) } : x)));
        ok += 1;
      } catch (e) {
        fallos.push(`${s.nombre}: ${e.message}`);
      }
    }
    if (ok) onCambio();
    setAviso(`Horario aplicado a ${ok} sitio(s).`);
    if (fallos.length) setError(fallos.join(" · "));
    setSeleccion(new Set());
    setGuardando("");
  }

  const visibles = sitios.filter((s) => !buscar.trim() || s.nombre.toLowerCase().includes(buscar.trim().toLowerCase()));
  const todosVisibles = visibles.length > 0 && visibles.every((s) => seleccion.has(s.uuid));
  const alternar = (uuid) =>
    setSeleccion((x) => {
      const n = new Set(x);
      if (n.has(uuid)) n.delete(uuid);
      else n.add(uuid);
      return n;
    });
  const alternarVisibles = () =>
    setSeleccion((x) => {
      const n = new Set(x);
      visibles.forEach((s) => (todosVisibles ? n.delete(s.uuid) : n.add(s.uuid)));
      return n;
    });
  if (cargando) return <div className="small text-secondary">Cargando...</div>;
  return (
    <>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {!admin && <div className="alert alert-light border py-2 small">Solo el Administrador puede cambiar el horario de una finca o lugar.</div>}
      {aviso && <div className="alert alert-success py-2 small">{aviso}</div>}
      {admin && (
        <div className="border rounded-1 p-2 mb-3 bg-light">
          <div className="small fw-semibold mb-1">Aplicar a los {seleccion.size} seleccionado(s)</div>
          <div className="d-flex flex-wrap align-items-end gap-2">
            <EditorHoras valor={horasLote} onChange={setHorasLote} />
            <button type="button" className="btn btn-sm btn-success rounded-1" disabled={!seleccion.size || guardando === "lote"} onClick={() => aplicarLote(horasLote)}>
              {guardando === "lote" ? "Aplicando..." : "Aplicar horario"}
            </button>
          </div>
        </div>
      )}
      <input type="search" className="form-control form-control-sm mb-2" placeholder="Buscar finca o lugar" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      <div className="table-responsive" style={{ maxHeight: "50vh" }}>
        <table className="table table-sm table-hover align-middle mb-0 tabla-horarios" style={{ fontSize: "0.78rem" }}>
          <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
            <tr>
              {admin && (
                <th style={{ width: 30 }}>
                  <input type="checkbox" className="form-check-input" checked={todosVisibles} onChange={alternarVisibles} title="Seleccionar los de la lista" />
                </th>
              )}
              <th>Sitio</th>
              {DIAS.map((d) => (
                <th key={d} className="text-center" style={{ width: 44 }}>
                  {d}
                </th>
              ))}
              <th className="text-end">Total</th>
              {admin && <th className="text-end">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {visibles.map((s) => {
              const ed = edicion[s.uuid];
              return (
                <tr key={`${s.tipo}-${s.uuid}`} className={seleccion.has(s.uuid) ? "table-success" : ""}>
                  {admin && (
                    <td>
                      <input type="checkbox" className="form-check-input" checked={seleccion.has(s.uuid)} onChange={() => alternar(s.uuid)} />
                    </td>
                  )}
                  <td className="text-nowrap">
                    <span className="fw-semibold">{s.nombre}</span>
                    <span className="text-secondary ms-1" style={{ fontSize: "0.68rem" }}>
                      {s.tipo === "FINCA" ? "Finca" : "Lugar"}
                    </span>
                  </td>
                  {DIAS.map((d, k) => (
                    <td key={d} className="text-center">
                      {ed ? (
                        <input
                          type="number"
                          min="0"
                          max="24"
                          step="0.1"
                          className="form-control form-control-sm text-center px-1"
                          style={{ width: 44, padding: "0 2px", height: 24, fontSize: "0.78rem" }}
                          value={ed[k]}
                          onChange={(e) => setEdicion((x) => ({ ...x, [s.uuid]: ed.map((v, i) => (i === k ? e.target.value : v)) }))}
                        />
                      ) : (
                        celdaDia(s.horario[k])
                      )}
                    </td>
                  ))}
                  <td className="text-end fw-semibold">{fmt(ed ? total(ed) : s.horasSemana)}</td>
                  {admin && (
                    <td className="text-end text-nowrap">
                      {ed ? (
                        <>
                          <button type="button" className="btn btn-link btn-sm p-0 me-2" disabled={guardando === s.uuid} onClick={() => guardar(s, ed)}>
                            Guardar
                          </button>
                          <button type="button" className="btn btn-link btn-sm p-0 text-secondary" onClick={() => setEdicion((e) => ({ ...e, [s.uuid]: undefined }))}>
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setEdicion((e) => ({ ...e, [s.uuid]: [...s.horario] }))}>
                          Editar
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function HorariosColaboradores({ modulo, onCambio }) {
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [buscar, setBuscar] = useState("");
  const [sitio, setSitio] = useState("");
  const [seleccion, setSeleccion] = useState(new Set());
  const [horas, setHoras] = useState(PREDETERMINADO);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");

  const cargar = () =>
    apiFetch(`/asistencia/dias-laborales${modulo ? `?modulo=${modulo}` : ""}`)
      .then(setLista)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  useEffect(() => {
    cargar();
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
      onCambio();
      setSeleccion(new Set());
      cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {aviso && <div className="alert alert-success py-2 small">{aviso}</div>}

      <div className="border rounded-1 p-2 mb-3 bg-light">
        <div className="small fw-semibold mb-1">Aplicar a los {seleccion.size} seleccionado(s)</div>
        <div className="d-flex flex-wrap align-items-end gap-2">
          <EditorHoras valor={horas} onChange={setHoras} />
          <button type="button" className="btn btn-sm btn-success rounded-1" disabled={!seleccion.size || guardando} onClick={() => aplicar({ horario: horas.map((x) => Number(x) || 0) }, "Horario propio aplicado")}>
            Aplicar horario propio
          </button>
          <button type="button" className="btn btn-sm btn-outline-secondary rounded-1" disabled={!seleccion.size || guardando} onClick={() => aplicar({ horario: null }, "Ahora usan el horario de su finca o lugar")}>
            Usar el de su sitio
          </button>
        </div>
        <div className="d-flex flex-wrap gap-2 mt-2">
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
        <div className="table-responsive" style={{ maxHeight: "42vh" }}>
          <table className="table table-sm table-hover align-middle mb-0 tabla-horarios" style={{ fontSize: "0.78rem" }}>
            <thead className="table-light" style={{ position: "sticky", top: 0 }}>
              <tr>
                <th style={{ width: 30 }}>
                  <input type="checkbox" className="form-check-input" checked={todosVisibles} onChange={alternarVisibles} title="Seleccionar los de la lista" />
                </th>
                <th>Colaborador</th>
                <th>Sitio</th>
                <th>Origen</th>
                {DIAS.map((d) => (
                  <th key={d} className="text-center">
                    {d}
                  </th>
                ))}
                <th className="text-end">Total</th>
                <th className="text-center">Marca</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((c) => {
                const [etq, cls] = ORIGEN[c.origenHorario] || ORIGEN.PREDETERMINADO;
                return (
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
                    <td>
                      <span className={`badge rounded-pill ${cls}`} style={{ fontSize: "0.65rem" }}>
                        {etq}
                      </span>
                    </td>
                    {DIAS.map((d, k) => (
                      <td key={d} className="text-center">
                        {celdaDia((c.horario || PREDETERMINADO)[k])}
                      </td>
                    ))}
                    <td className="text-end fw-semibold">{fmt(c.horasSemana)}</td>
                    <td className="text-center">{c.marcaAsistencia ? "Sí" : <span className="text-secondary">No</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
