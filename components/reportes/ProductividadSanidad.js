"use client";

// Indicadores: productividad del área de Sanidad Vegetal (evaluaciones, aspersión y gestión).
// Filtros de Indicadores: año, hasta qué semana, finca y usuario.
import { useEffect, useState } from "react";
import { FiActivity, FiInfo } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import ModalShell from "@/components/ModalShell";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const n = (v, dec = 1) =>
  v == null
    ? "—"
    : Number(v).toLocaleString("es-CO", { maximumFractionDigits: dec });
const DIAS = ["", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const dia = (d) =>
  d == null
    ? "—"
    : `${DIAS[Math.min(7, Math.max(1, Math.round(d)))]} (${n(d)})`;

// Modal con el histórico semanal de un indicador. `series`: [{ nombre, datos: [valor por semana], color, eje? ("der") }].
function ModalHistorico({ titulo, semanas, series, onClose }) {
  // Sin las semanas vacías del comienzo (antes del primer dato).
  const inicio = Math.max(0, Math.min(...series.map((x) => { const i = x.datos.findIndex((v) => v != null && v !== 0); return i < 0 ? Infinity : i; })));
  const desde = Number.isFinite(inicio) ? inicio : 0;
  const datos = semanas.slice(desde).map((codigo, j) => ({
    semana: codigo.split("-")[0],
    codigo,
    ...Object.fromEntries(series.map((x) => [x.nombre, x.datos[desde + j]])),
  }));
  // Clic en una leyenda: solo esa línea; Ctrl + clic suma o quita líneas; clic en la única visible vuelve a todas.
  const [activas, setActivas] = useState(null); // null = todas
  const visible = (nombre) => activas == null || activas.has(nombre);
  const conDerecho = series.some((x) => x.eje === "der");
  return (
    <ModalShell title={titulo} onClose={onClose} width={900} height="auto">
      <div className="p-3" style={{ height: 380 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={datos}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="semana"
              tick={{ fontSize: 11 }}
              interval="preserveStartEnd"
            />
            <YAxis yAxisId="izq" tick={{ fontSize: 11 }} width={45} />
            {conDerecho && (
              <YAxis
                yAxisId="der"
                orientation="right"
                tick={{ fontSize: 11 }}
                width={50}
              />
            )}
            <Tooltip
              labelFormatter={(_, p) => p?.[0]?.payload?.codigo || ""}
              formatter={(v) => (v == null ? "—" : n(v, 2))}
            />
            {series.length > 1 && (
              <Legend
                wrapperStyle={{ fontSize: 12, cursor: "pointer" }}
                onClick={(o, _i, e) =>
                  setActivas((a) => {
                    const k = o.dataKey;
                    if (e?.ctrlKey || e?.metaKey) {
                      const nuevo = new Set(a ?? []);
                      if (nuevo.has(k)) nuevo.delete(k);
                      else nuevo.add(k);
                      return nuevo.size ? nuevo : null;
                    }
                    return a && a.size === 1 && a.has(k) ? null : new Set([k]);
                  })
                }
              />
            )}
            {/* Promedio de cada serie visible: línea punteada horizontal de su color. */}
            {series
              .filter((x) => visible(x.nombre))
              .map((x) => {
                const v = x.datos.filter((d) => d != null);
                if (!v.length) return null;
                const prom = v.reduce((a, d) => a + d, 0) / v.length;
                return (
                  <ReferenceLine
                    key={`prom-${x.nombre}`}
                    yAxisId={x.eje || "izq"}
                    y={prom}
                    stroke={x.color}
                    strokeDasharray="6 4"
                    strokeOpacity={0.8}
                    label={{
                      value: `Prom. ${n(prom, 2)}`,
                      position: "insideTopRight",
                      fontSize: 11,
                      fill: x.color,
                    }}
                  />
                );
              })}
            {series.map((x) => (
              <Line
                hide={!visible(x.nombre)}
                key={x.nombre}
                yAxisId={x.eje || "izq"}
                type="monotone"
                dataKey={x.nombre}
                stroke={x.color}
                strokeWidth={2}
                dot={{ r: 2 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ModalShell>
  );
}

function Tabla({
  titulo,
  ayuda,
  columnas,
  filas,
  onFila,
  onTitulo,
  vacio = "Sin datos en el periodo.",
}) {
  return (
    <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
      <div className="d-flex align-items-center gap-2 mb-2">
        <span
          className={`fw-semibold small ${onTitulo ? "text-primary" : ""}`}
          onClick={onTitulo}
          style={onTitulo ? { cursor: "pointer" } : undefined}
          title={onTitulo ? "Ver el histórico semanal de todos" : undefined}
        >
          {titulo}
        </span>
        {ayuda && (
          <FiInfo
            className="text-secondary"
            style={{ cursor: "help" }}
            title={ayuda}
          />
        )}
      </div>
      <div className="table-responsive">
        <table
          className="table table-sm table-hover mb-0 align-middle text-center text-nowrap"
          style={{ fontSize: "0.72rem" }}
        >
          <thead>
            <tr className="table-light text-secondary">
              {columnas.map((c) => (
                <th key={c.t} className="fw-medium">
                  {c.t}
                  {c.ayuda && (
                    <FiInfo
                      className="ms-1 text-secondary"
                      style={{ cursor: "help", verticalAlign: "-1px" }}
                      title={c.ayuda}
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 && (
              <tr>
                <td colSpan={columnas.length} className="text-secondary py-2">
                  {vacio}
                </td>
              </tr>
            )}
            {filas.map((f, i) => (
              <tr
                key={i}
                onClick={onFila ? () => onFila(f) : undefined}
                style={onFila ? { cursor: "pointer" } : undefined}
                title={onFila ? "Ver histórico semanal" : undefined}
              >
                {columnas.map((c) => (
                  <td key={c.t}>{c.v(f)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Kpi({
  ancho = "col-6 col-md",
  titulo,
  valor,
  detalle,
  ayuda,
  onClick,
  ultima,
}) {
  return (
    <div className={ancho}>
      <div
        className={`border rounded-3 p-2 h-100 ${onClick ? "kpi-clic" : ""}`}
        title={
          onClick
            ? `${ayuda ? `${ayuda} ` : ""}Clic para ver el histórico semanal.`
            : ayuda
        }
        onClick={onClick}
        style={onClick ? { cursor: "pointer" } : undefined}
      >
        <div className="text-secondary" style={{ fontSize: "0.7rem" }}>
          {titulo}
        </div>
        <div className="fw-semibold">{valor}</div>
        {ultima && (
          <div style={{ fontSize: "0.7rem" }}>
            Semana {ultima.semana}: <span className="fw-semibold">{ultima.valor}</span>
          </div>
        )}
        {detalle && (
          <div className="text-secondary" style={{ fontSize: "0.68rem" }}>
            {detalle}
          </div>
        )}
      </div>
    </div>
  );
}

const TITULOS = {
  evaluaciones: "Productividad de evaluaciones",
  aspersion: "Productividad de aspersión",
  labores: "Productividad de revisión de visitas",
};

// `vista`: evaluaciones (Indicadores, con sus filtros), aspersion (Comprobantes de aspersión) o labores (Evaluación de Labores).
// Sin `anio` se muestra un selector de año propio.
export default function ProductividadSanidad({
  vista = "evaluaciones",
  anio: anioProp,
  hastaSemana,
  fincaUuid,
  usuarioUuid,
}) {
  const anioActual = new Date().getFullYear();
  const [anioPropio, setAnioPropio] = useState(anioActual);
  const anio = anioProp ?? anioPropio;
  const [d, setD] = useState(undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    let vivo = true;
    const qs = new URLSearchParams({
      anio: String(anio),
      ...(hastaSemana ? { hastaSemana: String(hastaSemana) } : {}),
      ...(fincaUuid ? { fincaUuid } : {}),
      ...(usuarioUuid ? { usuarioUuid } : {}),
    });
    apiFetch(
      `/evaluaciones/productividad${vista === "evaluaciones" ? "" : `/${vista}`}?${qs}`,
    )
      .then((r) => vivo && (setD(r), setError("")))
      .catch((err) => vivo && setError(err.message));
    return () => {
      vivo = false;
    };
  }, [vista, anio, hastaSemana, fincaUuid, usuarioUuid]);

  const g = d?.gestion;
  const [historico, setHistorico] = useState(null); // { titulo, series }
  const verGestion = (titulo, clave) => {
    const datos = d?.historico?.gestion?.[clave];
    if (datos)
      setHistorico({
        titulo: `${titulo} por semana`,
        series: [{ nombre: titulo, datos, color: "#2563eb" }],
      });
  };
  // Valor de la última semana cerrada (la anterior a la vigente) del histórico de gestión.
  const ultimaSemana = (clave, sufijo = "") => {
    const datos = d?.historico?.gestion?.[clave];
    const sem = d?.historico?.semanas;
    if (!datos || !sem) return null;
    const iv = sem.indexOf(d.historico.semanaVigente);
    const i = iv >= 0 ? iv - 1 : sem.length - 1;
    if (i < 0) return null;
    return { semana: String(sem[i]).split("-")[0], valor: datos[i] != null ? `${n(datos[i])}${sufijo}` : "—" };
  };
  const COLORES_SERIE = [
    "#2563eb",
    "#16a34a",
    "#dc2626",
    "#d97706",
    "#7c3aed",
    "#0891b2",
    "#db2777",
    "#65a30d",
  ];
  const verTodos = (titulo, porNombre) => {
    if (!porNombre) return;
    setHistorico({
      titulo,
      series: Object.entries(porNombre).map(([nombre, semanal], i) => ({
        nombre,
        datos: semanal.map((x) => x.haPorHora),
        color: COLORES_SERIE[i % COLORES_SERIE.length],
      })),
    });
  };
  const verRendimiento = (titulo, semanal) => {
    if (!semanal) return;
    setHistorico({
      titulo,
      series: [
        {
          nombre: "Ha/hora",
          datos: semanal.map((x) => x.haPorHora),
          color: "#2563eb",
        },
        {
          nombre: "Hectáreas",
          datos: semanal.map((x) => x.hectareas || null),
          color: "#16a34a",
          eje: "der",
        },
      ],
    });
  };
  const a = d?.aspersion;
  return (
    <div className="mt-3">
      <div className="d-flex align-items-center gap-2 mb-2">
        <FiActivity className="text-success" />
        <span className="fw-semibold">{TITULOS[vista]}</span>
        {d?.periodo && (
          <span className="text-secondary small">
            {d.periodo.desde} a {d.periodo.hasta} ({d.periodo.semanas} semanas)
          </span>
        )}
        {anioProp == null && (
          <select
            className="form-select form-select-sm ms-auto"
            style={{ width: "auto" }}
            value={anioPropio}
            onChange={(ev) => setAnioPropio(Number(ev.target.value))}
          >
            {[0, 1, 2, 3].map((i) => (
              <option key={i} value={anioActual - i}>
                {anioActual - i}
              </option>
            ))}
          </select>
        )}
      </div>
      {historico && d?.historico && (
        <ModalHistorico
          titulo={historico.titulo}
          semanas={d.historico.semanas}
          series={historico.series}
          onClose={() => setHistorico(null)}
        />
      )}
      {error && <div className="small text-danger">{error}</div>}
      {d === undefined && !error && (
        <div className="small text-secondary">Cargando...</div>
      )}
      {d === null && (
        <div className="small text-secondary">Sin semanas en el periodo.</div>
      )}
      {d && (
        <div className="row g-3">
          {vista === "evaluaciones" && (
            <>
              <div className="col-12">
                <Tabla
                  titulo="Evaluaciones por analista"
                  ayuda="Por semana: evaluaciones entre todas las semanas del periodo. Por semana activa: solo las semanas en que evaluó. Día promedio: día de la semana en que evalúa (1 = lunes)."
                  columnas={[
                    {
                      ayuda:
                        "Usuario que registró las evaluaciones (filtradas por finca y usuario).",
                      t: "Analista",
                      v: (e) => e.nombre,
                    },
                    {
                      ayuda:
                        "Total de evaluaciones activas registradas por el analista en las semanas del periodo.",
                      t: "Evaluaciones",
                      v: (e) => n(e.evaluaciones, 0),
                    },
                    {
                      ayuda:
                        "Semanas del periodo en las que registró al menos una evaluación.",
                      t: "Semanas activas",
                      v: (e) => e.semanasActivas,
                    },
                    {
                      ayuda:
                        "Evaluaciones ÷ total de semanas del periodo (incluye semanas sin evaluar).",
                      t: "Por semana",
                      v: (e) => n(e.porSemana),
                    },
                    {
                      ayuda:
                        "Evaluaciones ÷ semanas activas: ritmo en las semanas que sí evaluó.",
                      t: "Por semana activa",
                      v: (e) => n(e.porSemanaActiva),
                    },
                    {
                      ayuda:
                        "Promedio del día de la semana de cada evaluación según su fecha (1 = lunes, 7 = domingo).",
                      t: "Día promedio",
                      v: (e) => dia(e.diaPromedio),
                    },
                  ]}
                  filas={d.evaluadores}
                />
              </div>
              <div className="col-lg-7">
                <Tabla
                  titulo="Cumplimiento de objetivos de evaluación (últimas 8 semanas)"
                  ayuda="Objetivos cumplidos sobre los objetivos activos de cada finca en la semana."
                  columnas={[
                    {
                      ayuda: "Últimas 8 semanas hasta la semana elegida.",
                      t: "Semana",
                      v: (c) => c.semanaCodigo,
                    },
                    {
                      ayuda:
                        "Objetivos cumplidos / objetivos activos de todas las fincas en la semana.",
                      t: "Objetivos",
                      v: (c) => `${c.cumplidos}/${c.objetivos}`,
                    },
                    {
                      ayuda:
                        "Objetivos cumplidos ÷ objetivos activos × 100. En rojo si es menor de 80 %.",
                      t: "% cumplido",
                      v: (c) => (
                        <span
                          className={
                            c.pct < 80
                              ? "text-danger fw-semibold"
                              : "text-success fw-semibold"
                          }
                        >
                          {n(c.pct)} %
                        </span>
                      ),
                    },
                    {
                      ayuda:
                        "Fincas que cumplieron todos sus objetivos / fincas con objetivos activos.",
                      t: "Fincas que cumplen",
                      v: (c) => `${c.fincasCumplen}/${c.fincas}`,
                    },
                    {
                      ayuda:
                        "Fincas con al menos un objetivo sin cumplir. Pasa el mouse para ver cuáles.",
                      t: "Pendientes",
                      v: (c) => (
                        <span title={c.incumplidas.join(", ")}>
                          {c.incumplidas.length}
                        </span>
                      ),
                    },
                  ]}
                  filas={[...d.cumplimiento].reverse()}
                />
              </div>
              <div className="col-lg-5">
                <Tabla
                  titulo="Fincas sin evaluar 2 o más semanas seguidas"
                  ayuda="Fincas con objetivos activos que llevan dos o más semanas seguidas sin evaluaciones, contando hasta la semana elegida."
                  columnas={[
                    {
                      ayuda: "Fincas con objetivos de evaluación activos.",
                      t: "Finca",
                      v: (f) => f.finca,
                    },
                    {
                      ayuda:
                        "Semanas seguidas sin ninguna evaluación, contando hacia atrás desde la semana elegida.",
                      t: "Semanas sin evaluar",
                      v: (f) => (
                        <span className="text-danger fw-semibold">
                          {f.semanas}
                        </span>
                      ),
                    },
                    {
                      ayuda:
                        "Última semana del periodo con evaluaciones en la finca.",
                      t: "Última evaluada",
                      v: (f) => f.ultimaEvaluada || "—",
                    },
                  ]}
                  filas={d.sinEvaluarSeguidas}
                  vacio="Todas las fincas tienen evaluaciones recientes."
                />
              </div>
            </>
          )}
          {vista === "aspersion" && (
            <>
              <div className="col-12">
                <Tabla
                  titulo="Rendimiento por medio de aspersión"
                  ayuda="Hectáreas por hora según la hora de inicio y fin de cada comprobante."
                  columnas={[
                    { t: "Medio", v: (m) => m.medio },
                    { t: "Comprobantes", v: (m) => m.comprobantes },
                    { t: "Hectáreas", v: (m) => n(m.hectareas, 2) },
                    {
                      ayuda:
                        "Hectáreas del medio ÷ hectáreas de todos los medios × 100.",
                      t: "% del área",
                      v: (m) =>
                        `${n((m.hectareas / a.porMedio.reduce((t, x) => t + x.hectareas, 0)) * 100)} %`,
                    },
                    { t: "Horas", v: (m) => n(m.horas) },
                    {
                      t: "Ha/hora",
                      v: (m) => (
                        <span className="fw-semibold">{n(m.haPorHora)}</span>
                      ),
                    },
                  ]}
                  filas={a.porMedio}
                  onTitulo={() =>
                    verTodos("Ha/hora semanal por medio", d.historico?.medio)
                  }
                  onFila={(m) =>
                    verRendimiento(
                      `Rendimiento semanal: ${m.medio}`,
                      d.historico?.medio?.[m.medio],
                    )
                  }
                />
              </div>
              <div className="col-12">
                <Tabla
                  titulo="Rendimiento por piloto de dron"
                  ayuda="Solo dron, con el piloto que voló según los participantes del comprobante. Ha por semana activa: hectáreas entre las semanas en que voló."
                  columnas={[
                    { t: "Piloto", v: (p) => p.piloto },
                    { t: "Comprobantes", v: (p) => p.comprobantes },
                    { t: "Hectáreas", v: (p) => n(p.hectareas, 2) },
                    { t: "Horas", v: (p) => n(p.horas) },
                    {
                      t: "Ha/hora",
                      v: (p) => (
                        <span className="fw-semibold">{n(p.haPorHora)}</span>
                      ),
                    },
                    {
                      t: "Ha por semana activa",
                      v: (p) => n(p.haPorSemanaActiva),
                    },
                  ]}
                  filas={a.porPiloto}
                  onTitulo={() =>
                    verTodos(
                      "Ha/hora semanal por piloto de dron",
                      d.historico?.piloto,
                    )
                  }
                  onFila={(p) =>
                    verRendimiento(
                      `Rendimiento semanal: ${p.piloto}`,
                      d.historico?.piloto?.[p.piloto],
                    )
                  }
                />
              </div>
              <div className="col-12">
                <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                  <div className="fw-semibold small mb-2">Gestión</div>
                  <div className="row g-2">
                    <Kpi
                      titulo="Días para ejecutar una aspersión"
                      onClick={() =>
                        verGestion(
                          "Días para ejecutar una aspersión",
                          "diasEjecucion",
                        )
                      }
                      ultima={ultimaSemana("diasEjecucion")}
                      valor={n(g.diasEjecucionPromedio)}
                      detalle={`${g.aspersionesEjecutadas} ejecutadas, ${g.aspersionesTarde} después de lo programado`}
                      ayuda="Desde la fecha programada de cada aspersión hasta su fecha de ejecución. Solo aspersiones ejecutadas."
                    />
                    <Kpi
                      titulo="Días de la programación al KML"
                      onClick={() =>
                        verGestion("Días de la programación al KML", "diasKml")
                      }
                      ultima={ultimaSemana("diasKml")}
                      valor={n(g.diasKmlPromedio)}
                      detalle={`${g.conKml} con KML, ${g.sinKml} sin KML`}
                      ayuda="Desde la fecha programada de la última aspersión del comprobante hasta que se sube su primer KML. Dron y avión (terrestre no lleva KML)."
                    />
                    <Kpi
                      titulo="Días para cerrar un comprobante"
                      onClick={() =>
                        verGestion(
                          "Días para cerrar un comprobante",
                          "diasCierre",
                        )
                      }
                      ultima={ultimaSemana("diasCierre")}
                      valor={n(g.diasCierrePromedio)}
                      detalle={`${g.emitidos} emitidos de ${g.comprobantes}`}
                      ayuda="Desde la fecha programada de la última aspersión del comprobante hasta su emisión. Solo comprobantes emitidos."
                    />
                    <Kpi
                      titulo="Borradores abiertos"
                      onClick={() =>
                        verGestion("Borradores abiertos", "borradores")
                      }
                      ultima={ultimaSemana("borradores")}
                      valor={g.borradores}
                      detalle={
                        g.borradorMasAntiguoDias != null
                          ? `el más antiguo: ${n(g.borradorMasAntiguoDias)} días`
                          : null
                      }
                    />
                    <Kpi
                      titulo="Enviados por correo"
                      onClick={() =>
                        verGestion("Enviados por correo", "pctEnviados")
                      }
                      ultima={ultimaSemana("pctEnviados", " %")}
                      valor={
                        g.pctEnviados != null ? `${n(g.pctEnviados)} %` : "—"
                      }
                      detalle={`${g.enviadosCorreo} de ${g.emitidos} emitidos`}
                    />
                  </div>
                </div>
              </div>
            </>
          )}
          {vista === "labores" && (
            <>
              <div className="col-lg-5">
                <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                  <div className="fw-semibold small mb-2">
                    Revisión de visitas
                  </div>
                  <div className="row g-2">
                    <Kpi
                      ancho="col-12"
                      titulo="Días para revisar una visita"
                      valor={n(g.diasRevisionPromedio)}
                      detalle={`${g.visitasRevisadas} revisadas, ${g.visitasPendientes} pendientes`}
                      ayuda="Visitas de labores: desde que se crea hasta que se revisa."
                    />
                  </div>
                </div>
              </div>
              <div className="col-lg-7">
                <Tabla
                  titulo="Revisión de visitas por revisor"
                  columnas={[
                    { t: "Revisor", v: (r) => r.revisor },
                    { t: "Visitas", v: (r) => r.visitas },
                    {
                      t: "Días promedio",
                      v: (r) => (
                        <span
                          className={
                            r.diasPromedio > 7 ? "text-danger fw-semibold" : ""
                          }
                        >
                          {n(r.diasPromedio)}
                        </span>
                      ),
                    },
                  ]}
                  filas={g.porRevisor}
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
