"use client";

import { useEffect, useState } from "react";
import { FiInfo, FiUsers } from "react-icons/fi";
import BotonConfiguracion from "@/components/BotonConfiguracion";
import ModalShell from "@/components/ModalShell";
import TagPicker from "@/components/TagPicker";
import { apiFetch } from "@/lib/api";

const ha = (n) => (n == null ? "—" : Number(n).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const pct = (n) => (n == null ? "—" : `${Number(n).toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);

function Celda({ valor, porcentaje, color }) {
  return (
    <td className="text-end" style={{ minWidth: 90 }}>
      <div className="fw-semibold">{ha(valor)}</div>
      <div className="d-flex align-items-center justify-content-end gap-1" style={{ fontSize: "0.7rem" }}>
        <div style={{ width: 50, height: 4, background: "#e5e7eb", borderRadius: 2 }}>
          <div style={{ width: `${Math.min(100, porcentaje || 0)}%`, height: 4, background: color, borderRadius: 2 }} />
        </div>
        <span className="text-secondary">{pct(porcentaje)}</span>
      </div>
    </td>
  );
}

// Inicio: áreas de las fincas asignadas a cada usuario (bruta, fumigación y producción) y su % sobre el total de las fincas.
// Filtros de Indicadores: con finca, solo los usuarios que la tienen y sus áreas son las de esa finca; con evaluador, solo ese usuario.
export default function AreasPorUsuario({ className = "", fincaUuid = "", usuarioUuid = "" }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  // Usuarios que se ven en la tabla (se recuerda en este navegador); null = todos.
  const [visibles, setVisibles] = useState(null);
  const [config, setConfig] = useState(false);
  const [seleccion, setSeleccion] = useState([]);
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem("areasPorUsuario.visibles") || "null");
      if (Array.isArray(g)) setVisibles(g); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {
      /* sin preferencias */
    }
  }, []);
  const guardarVisibles = (lista) => {
    setVisibles(lista);
    try {
      if (lista === null) localStorage.removeItem("areasPorUsuario.visibles");
      else localStorage.setItem("areasPorUsuario.visibles", JSON.stringify(lista));
    } catch {
      /* sin almacenamiento */
    }
  };
  useEffect(() => {
    apiFetch("/fincas/areas-por-usuario")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);
  if (error) return null;
  if (!data) return null;
  const t = data.total;
  // Sin selección se ven los usuarios con fincas asignadas; los que ven todas solo si se eligen.
  const esVisible = (u) => (visibles === null ? !u.todasLasFincas : visibles.includes(u.uuid));
  const filas = data.items
    .filter((u) => (usuarioUuid ? u.uuid === usuarioUuid : esVisible(u)))
    .filter((u) => !fincaUuid || u.todasLasFincas || (u.fincaUuids || []).includes(fincaUuid))
    .map((u) => {
      if (!fincaUuid) return u;
      const f = data.areasFinca?.[fincaUuid] || {};
      return { ...u, fincaUuids: [fincaUuid], fincas: u.fincas.filter((n) => n === f.nombre).length ? u.fincas.filter((n) => n === f.nombre) : [f.nombre || "Finca"], bruta: f.bruta || 0, fumigacion: f.fumigacion || 0, produccion: f.produccion || 0 };
    });
  // Área de todas las fincas de los usuarios que se ven, sin repetir las fincas compartidas; el % de cada usuario es sobre esa área.
  const fincasUnion = new Set(filas.flatMap((u) => u.fincaUuids || []));
  const suma = [...fincasUnion].reduce(
    (a, id) => {
      const f = data.areasFinca?.[id] || {};
      return { bruta: a.bruta + (f.bruta || 0), fumigacion: a.fumigacion + (f.fumigacion || 0), produccion: a.produccion + (f.produccion || 0) };
    },
    { bruta: 0, fumigacion: 0, produccion: 0 },
  );
  const pctDe = (v, tot) => (tot > 0 ? (v / tot) * 100 : null);
  const opciones = data.items.map((u) => ({ uuid: u.uuid, label: u.nombre, sublabel: `${u.usuario || ""}${u.email ? ` · ${u.email}` : ""} · ${u.todasLasFincas ? "todas las fincas" : `${u.fincas.length} finca(s)`}` }));
  const abrirConfig = () => {
    setSeleccion(visibles === null ? [] : opciones.filter((o) => visibles.includes(o.uuid)));
    setConfig(true);
  };
  return (
    <div className={`card border-0 shadow-sm rounded-4 p-3 mt-3 ${className}`}>
      <div className="d-flex align-items-center gap-2 mb-2">
        <FiUsers className="text-success" />
        <span className="fw-semibold text-nowrap">Áreas por usuario</span>
        <FiInfo
          className="text-secondary"
          style={{ cursor: "help" }}
          title="Suma de las áreas de las fincas asignadas a cada usuario (lotes activos): bruta, de fumigación y en producción (la última registrada). El total es el área de todas las fincas de los usuarios que se ven en la tabla, contando una sola vez las fincas compartidas; el % de cada usuario es sobre ese total (con fincas compartidas, los % suman más de 100). Los usuarios sin fincas asignadas ven todas (100 %): solo aparecen si los eliges con la tuerca."
        />
        <span className="text-secondary ms-auto text-truncate" style={{ fontSize: "0.75rem", minWidth: 0 }} title={`Total de las ${t.fincas} fincas: ${ha(t.bruta)} ha brutas · ${ha(t.fumigacion)} ha fumigación · ${ha(t.produccion)} ha producción`}>
          {fincasUnion.size} fincas · {ha(suma.bruta)} ha brutas
        </span>
        <BotonConfiguracion soloIcono compacto onClick={abrirConfig} title="Elegir los usuarios que se ven en la tabla" />
        
      </div>
      {config && (
        <ModalShell
          title="Usuarios en Áreas por usuario"
          onClose={() => setConfig(false)}
          width="560px"
          height="auto"
          minHeight="0"
        >
          <p className="small text-secondary mb-2">Busca y agrega los usuarios que quieres ver en la tabla. Sin ninguno, se muestran los que tienen fincas asignadas. Puedes buscar por nombre, usuario o correo; quien no tiene fincas asignadas ve todas (100 %).</p>
          <TagPicker items={opciones} selected={seleccion} onChange={setSeleccion} placeholder="Buscar usuario para agregar..." />
          <div className="d-flex justify-content-end gap-2 mt-3">
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setConfig(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-sm btn-success"
                onClick={() => {
                  guardarVisibles(seleccion.length ? seleccion.map((x) => x.uuid) : null);
                  setConfig(false);
                }}
              >
                Guardar
              </button>
          </div>
        </ModalShell>
      )}
      {filas.length === 0 ? (
        <div className="small text-secondary">{data.items.length === 0 ? "Ningún usuario tiene fincas asignadas." : "No hay usuarios seleccionados: elígelos con la tuerca."}</div>
      ) : (
        <div className="table-responsive" style={{ maxHeight: 420 }}>
          <table className="table table-sm table-hover align-middle mb-0" style={{ fontSize: "0.78rem" }}>
            <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
              <tr>
                <th>Usuario</th>
                <th>Fincas</th>
                <th className="text-end text-nowrap" title="Área bruta (ha)">Bruta</th>
                <th className="text-end text-nowrap" title="Área de fumigación (ha)">Fumigación</th>
                <th className="text-end text-nowrap" title="Área en producción (ha)">Producción</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((u) => (
                <tr key={u.uuid}>
                  <td className="fw-medium text-nowrap">{u.nombre}</td>
                  <td className="text-nowrap" style={{ cursor: "help" }} title={u.fincas.map((n, i) => `${i + 1}. ${n}`).join("\n")}>
                    <span className="badge text-bg-light border">{u.fincas.length}</span>
                    {u.todasLasFincas && <span className="text-secondary ms-1">todas</span>}
                  </td>
                  <Celda valor={u.bruta} porcentaje={pctDe(u.bruta, suma.bruta)} color="#16a34a" />
                  <Celda valor={u.fumigacion} porcentaje={pctDe(u.fumigacion, suma.fumigacion)} color="#2563eb" />
                  <Celda valor={u.produccion} porcentaje={pctDe(u.produccion, suma.produccion)} color="#b45309" />
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="table-light fw-bold">
                <td colSpan={2} className="text-nowrap" title={`${fincasUnion.size} fincas sin repetir de ${filas.length} usuario(s)`}>Total ({fincasUnion.size} fincas)</td>
                <td className="text-end">{ha(suma.bruta)}<div className="text-secondary fw-normal" style={{ fontSize: "0.7rem" }}>100%</div></td>
                <td className="text-end">{ha(suma.fumigacion)}<div className="text-secondary fw-normal" style={{ fontSize: "0.7rem" }}>{suma.fumigacion > 0 ? "100%" : "—"}</div></td>
                <td className="text-end">{ha(suma.produccion)}<div className="text-secondary fw-normal" style={{ fontSize: "0.7rem" }}>100%</div></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
