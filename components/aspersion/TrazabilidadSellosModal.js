"use client";

// Trazabilidad de los sellos de dron: quién selló cada mezcla, cada verificación (con novedades y su resolución) y las partes
// de la aspersión que usaron ese sello. Las fotos se cargan al abrir un sello.
import { Fragment, useEffect, useState } from "react";
import { FiChevronDown, FiChevronRight } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { apiFetch } from "@/lib/api";
import { FotoSello } from "@/components/aspersion/SelloDronModal";

const nombre = (u) => (u ? [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario : "—");
const fechaHora = (v) => (v ? new Date(v).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }) : "—");
const ESTADOS = {
  EN_USO: ["Pendiente de usar", "bg-primary-subtle text-primary-emphasis"],
  USADO: ["Usado", "bg-success-subtle text-success-emphasis"],
  BLOQUEADO: ["Con novedad", "bg-danger-subtle text-danger-emphasis"],
  REVERTIDO: ["Revertido", "bg-secondary-subtle text-secondary-emphasis"],
};

function Fotos({ uuid, cantidad }) {
  return (
    <div className="d-flex flex-wrap gap-2 mt-1">
      {Array.from({ length: cantidad || 1 }, (_, i) => (
        <div key={i} style={{ width: 120 }}>
          <FotoSello uuid={uuid} indice={i} />
        </div>
      ))}
    </div>
  );
}

function DetalleSello({ s }) {
  return (
    <div className="small">
      <div className="fw-semibold">Sellado</div>
      <div className="text-secondary">
        {nombre(s.selladoPor)} · registrado {fechaHora(s.selladoEn)}
      </div>
      <Fotos uuid={s.uuid} cantidad={s.fotos} />
      {s.verificaciones.map((v) => (
        <div key={v.uuid} className="mt-3">
          <div className="fw-semibold">
            Verificación {v.aspersionNumero ? `(${v.aspersionNumero})` : ""}:{" "}
            <span className={v.resultado === "NORMAL" ? "text-success" : "text-danger"}>{v.resultado === "NORMAL" ? "Normal" : "Con novedad"}</span>
          </div>
          <div className="text-secondary">
            {nombre(v.verificadoPor)} · {fechaHora(v.verificadoEn)}
          </div>
          {v.observacion && <div>Observación: {v.observacion}</div>}
          {v.resultado === "NOVEDAD" && (
            <div className={v.resueltaEn ? "" : "text-danger"}>
              {v.resueltaEn ? `Resuelta por ${nombre(v.resueltaPor)} · ${fechaHora(v.resueltaEn)}: ${v.resolucion || ""}` : "Sin resolver"}
            </div>
          )}
          <Fotos uuid={v.uuid} cantidad={v.fotos} />
        </div>
      ))}
      {s.partes.length > 0 && (
        <div className="mt-3">
          <div className="fw-semibold">Uso</div>
          {s.partes.map((p) => (
            <div key={p.uuid} className="text-secondary">
              {p.numero} (parte {p.cicloParte}): {p.estado === "EJECUTADA" ? `ejecutada ${p.fechaEjecucion || ""} · ${Number(p.hectareas)} ha` : "pendiente"}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TrazabilidadSellosModal({ selloUuid, onClose }) {
  const [filtros, setFiltros] = useState({ search: "", fechaDesde: "", fechaHasta: "" });
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(selloUuid || null);

  useEffect(() => {
    const t = setTimeout(() => {
      const qs = new URLSearchParams(selloUuid ? { selloUuid } : Object.entries(filtros).filter(([, v]) => v)).toString();
      setCargando(true);
      apiFetch(`/aspersiones/sellos/trazabilidad${qs ? `?${qs}` : ""}`)
        .then((r) => {
          setItems(Array.isArray(r) ? r : []);
          setError("");
        })
        .catch((e) => setError(e.message))
        .finally(() => setCargando(false));
    }, 300);
    return () => clearTimeout(t);
  }, [filtros, selloUuid]);

  const set = (k) => (e) => setFiltros((f) => ({ ...f, [k]: e.target.value }));

  return (
    <ModalShell title={selloUuid ? "Trazabilidad del sello" : "Trazabilidad de sellos (dron)"} onClose={onClose} width="60rem" height="auto">
      <div className={selloUuid ? "d-none" : "d-flex flex-wrap gap-2 mb-3"}>
        <input className="form-control form-control-sm" style={{ maxWidth: 240 }} placeholder="Serial o número de aspersión" value={filtros.search} onChange={set("search")} />
        <input type="date" className="form-control form-control-sm" style={{ maxWidth: 160 }} value={filtros.fechaDesde} onChange={set("fechaDesde")} title="Sellado desde" />
        <input type="date" className="form-control form-control-sm" style={{ maxWidth: 160 }} value={filtros.fechaHasta} onChange={set("fechaHasta")} title="Sellado hasta" />
      </div>
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      <div className="table-responsive">
        <table className="table table-sm align-middle small mb-0">
          <thead>
            <tr>
              <th style={{ width: 28 }} />
              <th>Serial</th>
              <th>Fecha / hora sello</th>
              <th>Aspersión</th>
              <th>Finca</th>
              <th>Selló</th>
              <th className="text-center">Verificaciones</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {cargando && (
              <tr>
                <td colSpan={8} className="text-center text-secondary py-3">Cargando…</td>
              </tr>
            )}
            {!cargando && items.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-secondary py-3">No hay sellos registrados</td>
              </tr>
            )}
            {!cargando &&
              items.map((s) => {
                const [etiqueta, clase] = ESTADOS[s.estado] || [s.estado, "bg-light text-dark"];
                const novedades = s.verificaciones.filter((v) => v.resultado === "NOVEDAD").length;
                const open = abierto === s.uuid;
                return (
                  <Fragment key={s.uuid}>
                    <tr role="button" onClick={() => setAbierto(open ? null : s.uuid)}>
                      <td>{open ? <FiChevronDown /> : <FiChevronRight />}</td>
                      <td className="fw-semibold">{s.serial}</td>
                      <td>
                        {s.fechaSello} {s.horaSello}
                      </td>
                      <td>{s.aspersion?.numero}</td>
                      <td>{s.aspersion?.finca}</td>
                      <td>{nombre(s.selladoPor)}</td>
                      <td className="text-center">
                        {s.verificaciones.length}
                        {novedades > 0 && <span className="text-danger"> ({novedades} novedad{novedades > 1 ? "es" : ""})</span>}
                      </td>
                      <td>
                        <span className={`badge ${clase}`}>{etiqueta}</span>
                      </td>
                    </tr>
                    {open && (
                      <tr>
                        <td />
                        <td colSpan={7} className="bg-body-tertiary">
                          <DetalleSello s={s} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
          </tbody>
        </table>
      </div>
    </ModalShell>
  );
}
