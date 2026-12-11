"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiPlus, FiEdit2, FiTrash2, FiCalendar, FiList, FiPlay, FiCopy } from "react-icons/fi";
import { apiFetch, apiFetchTodos } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";
import InfoModulo from "@/components/InfoModulo";
import BotonConfiguracion from "@/components/BotonConfiguracion";
import DestinatariosInformeModal from "@/components/reportes/DestinatariosInformeModal";
import { esAdministrador } from "@/lib/laborEstados";
import PlantillasChecklistModal from "@/components/mantenimiento/PlantillasChecklistModal";
import { AYUDA_PLANES } from "@/lib/ayudaEquipos";
import { TIPOS_MANTENIMIENTO, UNIDADES_PERIODICIDAD, etiqueta } from "@/lib/mantenimiento";

const DESC_ALERTAS = (
  <>
    Cuando un mantenimiento <strong>programado</strong> está por vencer (según los días de anticipación) o ya venció, y cuando un plan por <strong>km u horas</strong> queda próximo o vencido, llega un
    correo una sola vez por cada estado. Lo recibe el <strong>responsable</strong> (el de la programación o, si no tiene, el del equipo) y, <strong>en copia</strong>, las personas que elijas aquí.
  </>
);

const vacio = () => ({ equipoUuid: "", equiposUuids: [], nombre: "", descripcion: "", tipo: "PREVENTIVO", periodicidadValor: "30", periodicidadUnidad: "DIAS", lecturaBase: "", fechaUltimo: "", plantillaUuid: "", estado: true });

const POR_LECTURA = ["KILOMETROS", "HORAS", "HOROMETRO"];
const COLOR_LECTURA = { AL_DIA: "text-success", PROXIMO: "text-warning", VENCIDO: "text-danger" };
const fmtN = (n) => (n === null || n === undefined ? "—" : Number(n).toLocaleString("es", { maximumFractionDigits: 1 }));

// Planes de mantenimiento: qué se le hace a cada equipo y cada cuánto. Al cerrar una orden de un plan por días/meses se agenda sola la
// siguiente programación.
// Qué tan cerca está el próximo mantenimiento, como fracción del intervalo que falta (negativa = vencido), para ordenar planes de
// km, horas, días y meses juntos. Los que no tienen base van al final.
function cercania(p) {
  const intervalo = Number(p.periodicidadValor) || 1;
  if (p.estadoLectura && p.estadoLectura !== "SIN_BASE" && p.faltan != null) return Number(p.faltan) / intervalo;
  if (p.proximaFecha && p.diasFaltan != null) return p.diasFaltan / (p.periodicidadUnidad === "MESES" ? intervalo * 30 : intervalo);
  return Infinity;
}

export default function PlanesMantenimientoPage() {
  const [items, setItems] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [filtros, setFiltros] = useState({ equipoUuid: "", tipo: "", search: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // null | { editing, form }
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [plantillas, setPlantillas] = useState([]); // plantillas de checklist para elegir en el formulario
  const [plantillasAbierto, setPlantillasAbierto] = useState(false);
  const [alertasAbierto, setAlertasAbierto] = useState(false);
  const cargarPlantillas = () => apiFetch("/inventarios/checklist-plantillas").then((l) => setPlantillas((l || []).filter((p) => p.estado))).catch(() => {});

  async function load(f = filtros) {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ limit: "100" });
      Object.entries(f).forEach(([k, v]) => v && qs.set(k, v));
      const { items: rows } = await apiFetchTodos(`/inventarios/planes-mantenimiento?${qs}`);
      setItems(rows);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiFetchTodos("/inventarios/equipos?limit=100")
      .then((r) => setEquipos(r.items || []))
      .catch((err) => setError(err.message));
    load();
    cargarPlantillas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cambiarFiltro(patch) {
    const f = { ...filtros, ...patch };
    setFiltros(f);
    load(f);
  }

  function abrir(plan) {
    setFormError("");
    setModal({
      editing: plan,
      form: plan
        ? {
            equipoUuid: plan.equipo?.uuid || "",
            nombre: plan.nombre,
            descripcion: plan.descripcion || "",
            tipo: plan.tipo,
            periodicidadValor: String(plan.periodicidadValor),
            periodicidadUnidad: plan.periodicidadUnidad,
            lecturaBase: plan.lecturaBase === null || plan.lecturaBase === undefined ? "" : String(plan.lecturaBase),
            fechaUltimo: plan.fechaUltimo || "",
            plantillaUuid: plan.plantilla?.uuid || "",
            estado: plan.estado,
          }
        : vacio(),
    });
  }

  // Duplicar: abre «Nuevo plan» con los datos del plan para elegir a qué equipos copiarlo (la lectura / fecha base queda vacía).
  function duplicar(plan) {
    setFormError("");
    setModal({
      editing: null,
      form: {
        ...vacio(),
        nombre: plan.nombre,
        descripcion: plan.descripcion || "",
        tipo: plan.tipo,
        periodicidadValor: String(plan.periodicidadValor),
        periodicidadUnidad: plan.periodicidadUnidad,
        plantillaUuid: plan.plantilla?.uuid || "",
        estado: plan.estado,
      },
    });
  }

  const setForm = (patch) => setModal((m) => ({ ...m, form: { ...m.form, ...patch } }));

  async function guardar(e) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const body = { ...modal.form, periodicidadValor: Number(modal.form.periodicidadValor), descripcion: modal.form.descripcion || null };
      // Planes por km / horas: desde qué lectura se cuenta (vacío = la lectura actual del equipo).
      body.plantillaUuid = body.plantillaUuid || null;
      if (POR_LECTURA.includes(body.periodicidadUnidad) && String(body.lecturaBase).trim() !== "") body.lecturaBase = Number(String(body.lecturaBase).replace(",", "."));
      else delete body.lecturaBase;
      // Planes por días / meses: fecha del último mantenimiento (vacío = sin fecha).
      if (POR_LECTURA.includes(body.periodicidadUnidad)) delete body.fechaUltimo;
      else body.fechaUltimo = body.fechaUltimo || null;
      if (modal.editing) await apiFetch(`/inventarios/planes-mantenimiento/${modal.editing.uuid}`, { method: "PUT", body: JSON.stringify(body) });
      else {
        // Un mismo plan para varios equipos: se crea un plan por equipo (cada uno cuenta desde su propia lectura).
        const destinos = modal.form.equiposUuids;
        if (destinos.length === 0) throw new Error("Elige al menos un equipo.");
        const { equiposUuids: _e, ...base } = body;
        const creados = [];
        for (const uuid of destinos) {
          try {
            await apiFetch("/inventarios/planes-mantenimiento", { method: "POST", body: JSON.stringify({ ...base, equipoUuid: uuid }) });
            creados.push(uuid);
          } catch (err) {
            const eq = equipos.find((x) => x.uuid === uuid);
            const previos = creados.length ? ` Ya se crearon ${creados.length} plan(es) antes de este error.` : "";
            throw new Error(`${eq ? eq.codigo : "Equipo"}: ${err.message}.${previos}`);
          }
        }
      }
      setModal(null);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function eliminar(plan) {
    if (!confirm(`¿Eliminar el plan "${plan.nombre}"?`)) return;
    try {
      await apiFetch(`/inventarios/planes-mantenimiento/${plan.uuid}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <RequirePermission code="menu.inventarios.planes">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h1 className="fw-bold h3 mb-1">
              Planes de mantenimiento <InfoModulo titulo="Planes de mantenimiento: cómo funcionan" secciones={AYUDA_PLANES} />
            </h1>
            <p className="text-secondary mb-0">Qué mantenimiento se le hace a cada equipo y cada cuánto.</p>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-3 d-flex align-items-center gap-2" onClick={() => setPlantillasAbierto(true)} title="Listas de ítems que se califican en cada mantenimiento">
              <FiList /> Plantillas de checklist
            </button>
            {hasPermission("inventario.planes.crear") && (
              <button type="button" className="btn btn-brand btn-sm rounded-3 d-flex align-items-center gap-2" onClick={() => abrir(null)}>
                <FiPlus /> Nuevo plan
              </button>
            )}
            {esAdministrador() && <BotonConfiguracion title="Alertas de mantenimiento: responsable y personas en copia" onClick={() => setAlertasAbierto(true)} />}
          </div>
        </div>

        <div className="card border-0 shadow-sm rounded-4 p-3 mb-3">
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4">
              <label className="form-label small fw-medium mb-1">Equipo</label>
              <select className="form-select form-select-sm rounded-3" value={filtros.equipoUuid} onChange={(e) => cambiarFiltro({ equipoUuid: e.target.value })}>
                <option value="">Todos</option>
                {equipos.map((eq) => (
                  <option key={eq.uuid} value={eq.uuid}>
                    {eq.codigo} — {eq.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small fw-medium mb-1">Tipo</label>
              <select className="form-select form-select-sm rounded-3" value={filtros.tipo} onChange={(e) => cambiarFiltro({ tipo: e.target.value })}>
                <option value="">Todos</option>
                {TIPOS_MANTENIMIENTO.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label small fw-medium mb-1">Buscar</label>
              <input
                type="text"
                className="form-control form-control-sm rounded-3"
                placeholder="Nombre del plan..."
                value={filtros.search}
                onChange={(e) => setFiltros((f) => ({ ...f, search: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && load()}
              />
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0 align-middle small">
              <thead className="table-light">
                <tr>
                  <th>Equipo</th>
                  <th>Plan</th>
                  <th>Tipo</th>
                  <th>Cada</th>
                  <th>Próximo mantenimiento</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={7} className="text-center text-secondary py-4">
                      Cargando...
                    </td>
                  </tr>
                )}
                {!loading && items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-secondary py-4">
                      No hay planes. Crea el primero con «Nuevo plan».
                    </td>
                  </tr>
                )}
                {!loading &&
                  [...items].sort((a, b) => cercania(a) - cercania(b)).map((p) => (
                    <tr key={p.uuid}>
                      <td>
                        <span className="fw-medium">{p.equipo?.codigo}</span> <span className="text-secondary">{p.equipo?.nombre}</span>
                      </td>
                      <td>
                        <div className="fw-medium">{p.nombre}</div>
                        {p.descripcion && <div className="text-secondary">{p.descripcion}</div>}
                        {p.plantilla && <div className="text-secondary">Checklist: {p.plantilla.nombre}</div>}
                      </td>
                      <td>{etiqueta(TIPOS_MANTENIMIENTO, p.tipo)}</td>
                      <td className="text-nowrap">
                        {p.periodicidadValor} {etiqueta(UNIDADES_PERIODICIDAD, p.periodicidadUnidad)}
                      </td>
                      <td className="text-nowrap">
                        {p.estadoLectura && p.estadoLectura !== "SIN_BASE" ? (
                          <>
                            <div>
                              a los {fmtN(p.proximaLectura)} {p.unidad}
                            </div>
                            <div className={`${COLOR_LECTURA[p.estadoLectura] || ""} fw-medium`}>
                              {p.estadoLectura === "VENCIDO" ? `Vencido hace ${fmtN(Math.abs(p.faltan))} ${p.unidad}` : `Faltan ${fmtN(p.faltan)} ${p.unidad}`}
                            </div>
                          </>
                        ) : p.proximaFecha ? (
                          <>
                            <div>{p.proximaFecha.split("-").reverse().join("/")}</div>
                            <div className={`${COLOR_LECTURA[p.estadoFecha] || ""} fw-medium`}>
                              {p.diasFaltan < 0 ? `Vencido hace ${Math.abs(p.diasFaltan)} día(s)` : p.diasFaltan === 0 ? "Es hoy" : `Faltan ${p.diasFaltan} día(s)`}
                            </div>
                          </>
                        ) : p.estadoFecha === "SIN_BASE" ? (
                          <span className="text-secondary" title="Escribe la fecha del último mantenimiento en el plan o prográmalo">Sin fecha base</span>
                        ) : p.estadoLectura === "SIN_BASE" ? (
                          <span className="text-secondary">Sin lectura base</span>
                        ) : (
                          <span className="text-secondary">—</span>
                        )}
                      </td>
                      <td>{p.estado ? <span className="text-success">Activo</span> : <span className="text-secondary">Inactivo</span>}</td>
                      <td className="text-end text-nowrap">
                        {hasPermission("inventario.ordenes.crear") && (
                          <Link
                            href={`/inventarios/ordenes-mantenimiento?nueva=1&equipoUuid=${p.equipo?.uuid || ""}&planUuid=${p.uuid}`}
                            className="btn btn-sm btn-link p-1 text-success"
                            title="Ejecutar ahora: abre la orden de mantenimiento de este plan, sin programarla antes"
                          >
                            <FiPlay />
                          </Link>
                        )}
                        <Link
                          href={`/inventarios/programaciones-mantenimiento?nueva=1&equipoUuid=${p.equipo?.uuid || ""}&planUuid=${p.uuid}`}
                          className="btn btn-sm btn-link p-1 text-secondary"
                          title="Programar este mantenimiento"
                        >
                          <FiCalendar />
                        </Link>
                        {hasPermission("inventario.planes.crear") && (
                          <button type="button" className="btn btn-sm btn-link p-1 text-secondary" title="Duplicar (copiar este plan a otros equipos)" onClick={() => duplicar(p)}>
                            <FiCopy />
                          </button>
                        )}
                        {hasPermission("inventario.planes.editar") && (
                          <button type="button" className="btn btn-sm btn-link p-1 text-secondary" title="Editar" onClick={() => abrir(p)}>
                            <FiEdit2 />
                          </button>
                        )}
                        {hasPermission("inventario.planes.eliminar") && (
                          <button type="button" className="btn btn-sm btn-link p-1 text-danger" title="Eliminar" onClick={() => eliminar(p)}>
                            <FiTrash2 />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        {alertasAbierto && <DestinatariosInformeModal alertas onClose={() => setAlertasAbierto(false)} ruta="/inventarios/programaciones-mantenimiento/avisos-destinatarios" titulo="Alertas de mantenimiento" descripcion={DESC_ALERTAS} />}

        {plantillasAbierto && <PlantillasChecklistModal onClose={() => setPlantillasAbierto(false)} onCambio={() => (cargarPlantillas(), load())} />}

        {modal && (
          <ModalShell title={modal.editing ? "Editar plan" : "Nuevo plan"} onClose={() => setModal(null)}>
            <form onSubmit={guardar}>
              <div className="mb-2">
                <label className="form-label small fw-medium mb-1">
                  {modal.editing ? "Equipo" : "Equipos"} <span className="text-danger">*</span>
                </label>
                {modal.editing ? (
                  <select className="form-select form-select-sm rounded-3" required value={modal.form.equipoUuid} onChange={(e) => setForm({ equipoUuid: e.target.value })}>
                    <option value="">Selecciona...</option>
                    {equipos.map((eq) => (
                      <option key={eq.uuid} value={eq.uuid}>
                        {eq.codigo} — {eq.nombre}
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <div className="border rounded-3 p-2" style={{ maxHeight: "9rem", overflowY: "auto" }}>
                      <div className="form-check border-bottom pb-1 mb-1">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="plan-eq-todos"
                          checked={equipos.length > 0 && modal.form.equiposUuids.length === equipos.length}
                          onChange={(e) => setForm({ equiposUuids: e.target.checked ? equipos.map((x) => x.uuid) : [] })}
                        />
                        <label className="form-check-label small fw-medium" htmlFor="plan-eq-todos">
                          Todos
                        </label>
                      </div>
                      {equipos.map((eq) => (
                        <div className="form-check" key={eq.uuid}>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            id={`plan-eq-${eq.uuid}`}
                            checked={modal.form.equiposUuids.includes(eq.uuid)}
                            onChange={(e) => setForm({ equiposUuids: e.target.checked ? [...modal.form.equiposUuids, eq.uuid] : modal.form.equiposUuids.filter((u) => u !== eq.uuid) })}
                          />
                          <label className="form-check-label small" htmlFor={`plan-eq-${eq.uuid}`}>
                            {eq.codigo} — {eq.nombre}
                          </label>
                        </div>
                      ))}
                    </div>
                    <div className="form-text small">Se crea un plan por cada equipo elegido; cada uno cuenta desde su propia lectura.</div>
                  </>
                )}
              </div>
              <div className="mb-2">
                <label className="form-label small fw-medium mb-1">
                  Nombre <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm rounded-3"
                  required
                  maxLength={150}
                  placeholder="Ej. Cambio de aceite y filtros"
                  value={modal.form.nombre}
                  onChange={(e) => setForm({ nombre: e.target.value })}
                />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-medium mb-1">Descripción</label>
                <textarea className="form-control form-control-sm rounded-3" rows={2} maxLength={1000} value={modal.form.descripcion} onChange={(e) => setForm({ descripcion: e.target.value })} />
              </div>
              <div className="row g-2 mb-2">
                <div className="col-12 col-sm-4">
                  <label className="form-label small fw-medium mb-1">Tipo</label>
                  <select className="form-select form-select-sm rounded-3" value={modal.form.tipo} onChange={(e) => setForm({ tipo: e.target.value })}>
                    {TIPOS_MANTENIMIENTO.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-5 col-sm-3">
                  <label className="form-label small fw-medium mb-1">Cada</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    className="form-control form-control-sm rounded-3"
                    value={modal.form.periodicidadValor}
                    onChange={(e) => setForm({ periodicidadValor: e.target.value })}
                  />
                </div>
                <div className="col-7 col-sm-5">
                  <label className="form-label small fw-medium mb-1">Unidad</label>
                  <select className="form-select form-select-sm rounded-3" value={modal.form.periodicidadUnidad} onChange={(e) => setForm({ periodicidadUnidad: e.target.value })}>
                    {UNIDADES_PERIODICIDAD.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {!POR_LECTURA.includes(modal.form.periodicidadUnidad) && (
                <div className="mb-2">
                  <label className="form-label small fw-medium mb-1">
                    Fecha del último mantenimiento <span className="text-secondary fw-normal">— opcional</span>
                  </label>
                  <input type="date" className="form-control form-control-sm rounded-3" style={{ maxWidth: "12rem" }} value={modal.form.fechaUltimo} onChange={(e) => setForm({ fechaUltimo: e.target.value })} />
                  <div className="form-text small">Con esta fecha se cuenta la periodicidad: el siguiente mantenimiento se agenda solo (último + {modal.form.periodicidadValor || "…"} {modal.form.periodicidadUnidad === "MESES" ? "meses" : "días"}).</div>
                </div>
              )}
              {POR_LECTURA.includes(modal.form.periodicidadUnidad) && (
                <div className="mb-2">
                  <label className="form-label small fw-medium mb-1">
                    Último mantenimiento a los ({modal.form.periodicidadUnidad === "KILOMETROS" ? "km" : "horas"}) <span className="text-secondary fw-normal">— opcional</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    className="form-control form-control-sm rounded-3"
                    style={{ maxWidth: "12rem" }}
                    value={modal.form.lecturaBase}
                    onChange={(e) => setForm({ lecturaBase: e.target.value })}
                    placeholder="Lectura actual del equipo"
                  />
                </div>
              )}
              <div className="mb-2">
                <label className="form-label small fw-medium mb-1">
                  Plantilla de checklist <span className="text-secondary fw-normal">— opcional</span>
                </label>
                <select className="form-select form-select-sm rounded-3" value={modal.form.plantillaUuid} onChange={(e) => setForm({ plantillaUuid: e.target.value })}>
                  <option value="">Sin checklist</option>
                  {plantillas.map((p) => (
                    <option key={p.uuid} value={p.uuid}>
                      {p.nombre} ({p.totalItems} ítems)
                    </option>
                  ))}
                </select>
                <div className="form-text small">Las órdenes de este plan nacen con estos ítems para calificarlos uno a uno.</div>
              </div>
              <p className="form-text small">
                Con días o meses, al cerrar una orden de este plan se agenda sola la siguiente. Con kilómetros u horas, el sistema cuenta desde la lectura del último mantenimiento: cuando el conductor registra el
                kilometraje u horas del equipo, avisa cuando está por cumplirse y agenda la programación.
              </p>
              <div className="form-check mb-3">
                <input type="checkbox" className="form-check-input" id="plan-estado" checked={modal.form.estado} onChange={(e) => setForm({ estado: e.target.checked })} />
                <label className="form-check-label small" htmlFor="plan-estado">
                  Activo
                </label>
              </div>
              {formError && <div className="alert alert-danger py-2 small">{formError}</div>}
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={() => setModal(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-brand btn-sm rounded-3" disabled={saving}>
                  {saving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </ModalShell>
        )}
      </div>
    </RequirePermission>
  );
}
