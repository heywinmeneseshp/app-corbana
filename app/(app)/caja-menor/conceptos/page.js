"use client";

import { useEffect, useState } from "react";
import { FiEdit2, FiGitMerge, FiList, FiPlus, FiTrash2 } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import InfoModulo from "@/components/InfoModulo";

// Conceptos de gasto de caja menor (maestro): ítem propio de la sección Caja menor.
export default function ConceptosGastoPage() {
  return (
    <RequirePermission code="caja_menor.administrar">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-3">
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <FiList /> Conceptos de gasto <InfoModulo titulo="Conceptos de gasto" />
          </h1>
          <p className="text-secondary mb-0">Catálogo de conceptos que se sugieren al registrar los gastos de caja menor.</p>
        </div>
        <ConceptosCajaMenor />
      </div>
    </RequirePermission>
  );
}

// Catálogo de conceptos de gasto. Los nuevos se crean solos al guardar un gasto; aquí se corrigen, se unen duplicados
// (los gastos pasan al concepto que queda) y se desactivan para que no salgan como sugerencia.
function ConceptosCajaMenor() {
  const [lista, setLista] = useState([]);
  const [buscar, setBuscar] = useState("");
  const [nuevo, setNuevo] = useState("");
  const [editando, setEditando] = useState(null); // { uuid, nombre }
  const [uniendo, setUniendo] = useState(null); // { origen, destinoUuid }
  const [error, setError] = useState("");

  const cargar = () => apiFetch("/cajas-menores/catalogo/conceptos").then(setLista).catch((e) => setError(e.message));
  useEffect(() => {
    cargar();
  }, []);
  const hacer = async (fn) => {
    setError("");
    try {
      await fn();
      await cargar();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };
  const filtrados = lista.filter((c) => c.nombre.toLowerCase().includes(buscar.trim().toLowerCase()));

  return (
    <div className="card border-0 shadow-sm rounded-3 mt-3">
      <div className="card-header bg-white d-flex flex-wrap align-items-center gap-2">
        <span className="fw-bold small me-auto">Conceptos de gasto</span>
        <input className="form-control form-control-sm" style={{ width: 200 }} placeholder="Buscar concepto" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <form
          className="d-flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await hacer(() => apiFetch("/cajas-menores/catalogo/conceptos", { method: "POST", body: JSON.stringify({ nombre: nuevo }) }))) setNuevo("");
          }}
        >
          <input className="form-control form-control-sm" style={{ width: 220 }} maxLength={255} required placeholder="Nuevo concepto" value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
          <button type="submit" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1 text-nowrap">
            <FiPlus /> Agregar
          </button>
        </form>
      </div>
      <div className="px-3 pt-2 small text-secondary">
        Los conceptos nuevos se crean solos al registrar un gasto. Los proveedores se administran en{" "}
        <Link href="/maestros/proveedores">Maestros → Proveedores</Link> (el NIT no se puede repetir).
      </div>
      {error && <div className="alert alert-danger py-1 small mx-3 mt-2 mb-0">{error}</div>}
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0 tabla-compacta">
          <thead className="table-light small text-secondary">
            <tr>
              <th className="fw-medium">Concepto</th>
              <th className="fw-medium text-center">Gastos</th>
              <th className="fw-medium text-center">Estado</th>
              <th style={{ width: 90 }} />
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-secondary small py-3">
                  No hay conceptos.
                </td>
              </tr>
            )}
            {filtrados.map((c) => (
              <tr key={c.uuid}>
                <td>
                  {editando?.uuid === c.uuid ? (
                    <form
                      className="d-flex gap-2"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (await hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}`, { method: "PUT", body: JSON.stringify({ nombre: editando.nombre }) }))) setEditando(null);
                      }}
                    >
                      <input className="form-control form-control-sm" autoFocus required maxLength={255} value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
                      <button type="submit" className="btn btn-brand btn-sm rounded-1">Guardar</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setEditando(null)}>Cancelar</button>
                    </form>
                  ) : uniendo?.origen.uuid === c.uuid ? (
                    <form
                      className="d-flex gap-2 align-items-center"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const destino = lista.find((x) => x.uuid === uniendo.destinoUuid);
                        if (!confirm(`¿Unir «${c.nombre}» en «${destino?.nombre}»? Los gastos pasan a «${destino?.nombre}» y «${c.nombre}» se borra.`)) return;
                        if (await hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}/unir`, { method: "POST", body: JSON.stringify({ destinoUuid: uniendo.destinoUuid }) }))) setUniendo(null);
                      }}
                    >
                      <span className="small text-nowrap">Unir «{c.nombre}» en</span>
                      <select className="form-select form-select-sm" required value={uniendo.destinoUuid} onChange={(e) => setUniendo({ ...uniendo, destinoUuid: e.target.value })}>
                        <option value="">Selecciona el concepto que queda</option>
                        {lista
                          .filter((x) => x.uuid !== c.uuid)
                          .map((x) => (
                            <option key={x.uuid} value={x.uuid}>
                              {x.nombre}
                            </option>
                          ))}
                      </select>
                      <button type="submit" className="btn btn-brand btn-sm rounded-1">Unir</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setUniendo(null)}>Cancelar</button>
                    </form>
                  ) : (
                    c.nombre
                  )}
                </td>
                <td className="text-center">{c.usos}</td>
                <td className="text-center">
                  <button
                    type="button"
                    className={`btn btn-link btn-sm p-0 small text-decoration-none ${c.estado ? "text-success" : "text-secondary"}`}
                    title={c.estado ? "Desactivar (deja de salir como sugerencia)" : "Activar"}
                    onClick={() => hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}`, { method: "PUT", body: JSON.stringify({ estado: !c.estado }) }))}
                  >
                    ● {c.estado ? "Activo" : "Inactivo"}
                  </button>
                </td>
                <td className="text-end text-nowrap celda-acciones">
                  <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2" title="Editar" onClick={() => { setUniendo(null); setEditando({ uuid: c.uuid, nombre: c.nombre }); }}>
                    <FiEdit2 />
                  </button>
                  <button type="button" className="btn btn-link btn-sm text-secondary p-0 me-2" title="Unir con otro concepto" onClick={() => { setEditando(null); setUniendo({ origen: c, destinoUuid: "" }); }}>
                    <FiGitMerge />
                  </button>
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-danger p-0"
                    title="Eliminar"
                    onClick={() => confirm(`¿Eliminar el concepto «${c.nombre}»?`) && hacer(() => apiFetch(`/cajas-menores/catalogo/conceptos/${c.uuid}`, { method: "DELETE" }))}
                  >
                    <FiTrash2 />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
