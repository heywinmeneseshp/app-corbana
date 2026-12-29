"use client";

import { useEffect, useState } from "react";
import { FiCloudRain, FiThermometer, FiDroplet, FiWind, FiRefreshCw } from "react-icons/fi";
import BotonConfiguracion from "@/components/BotonConfiguracion";
import { apiFetch } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import EstacionConfigModal from "@/components/EstacionConfigModal";
import OpenMeteoPanel from "@/components/OpenMeteoPanel";
import ClimaGraficas from "@/components/ClimaGraficas";
import dynamic from "next/dynamic";

const MapaCoberturaEstaciones = dynamic(() => import("@/components/reportes/MapaCoberturaEstaciones"), { ssr: false });
const MapaCalorClima = dynamic(() => import("@/components/clima/MapaCalorClima"), { ssr: false });
import { esAdministrador } from "@/lib/laborEstados";

// Estación meteorológica WeatherLink ("Pantoja 01 Norte") — módulo aparte,
// de solo consulta: NO alimenta Clima ni Precipitación Diaria (esos
// módulos siguen con su captura manual/analista de siempre). El
// histórico diario se llena solo vía el cron
// sincronizar-estacion-meteorologica; acá también hay un botón para
// forzar una sincronización puntual.

// Las estaciones se administran en Configuración → Estaciones (GET /estacion-meteorologica/estaciones); solo se listan las activas.

function fmtFechaHora(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" });
}

function Stat({ icon: Icon, label, value, unidad }) {
  return (
    <div className="col-6 col-md-3">
      <div className="card border-0 rounded-4 h-100" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
        <div className="card-body p-3 text-center">
          <Icon size={22} style={{ color: "#166534" }} className="mb-2" />
          <div className="small text-uppercase text-secondary fw-semibold" style={{ fontSize: "0.68rem", letterSpacing: "0.03em" }}>
            {label}
          </div>
          <div className="fw-bold" style={{ fontSize: "1.3rem" }}>
            {value ?? "—"} {value != null && unidad}
          </div>
        </div>
      </div>
    </div>
  );
}

// Misma altura que un form-control-sm (los botones sin borde no deben quedar
// más bajos que los inputs de fecha que tienen al lado).
const ALTO_CONTROL = "calc(1.5em + 0.5rem + 2px)";

// Unidades calóricas del día: (Tmáx + Tmín) / 2 − base (negativo tal cual).
function calcularUc(h, base) {
  if (h.temperaturaMaxima == null || h.temperaturaMinima == null) return null;
  const uc = (Number(h.temperaturaMaxima) + Number(h.temperaturaMinima)) / 2 - base;
  return Math.round(uc * 100) / 100;
}

function hoyIso() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" }); // AAAA-MM-DD
}

function haceUnMesIso() {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return d.toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });
}

export default function EstacionMeteorologicaPage() {
  const [actual, setActual] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sincronizando, setSincronizando] = useState(false);
  const [sincError, setSincError] = useState("");
  const [rellenandoFaltantes, setRellenandoFaltantes] = useState(false);
  const [modalConfig, setModalConfig] = useState(false);
  const [tab, setTab] = useState("estacion"); // "estacion" | "openmeteo" | "graficas"
  const [ucBases, setUcBases] = useState([14]);
  const [estacion, setEstacion] = useState(1);
  const [ESTACIONES, setEstaciones] = useState([{ id: 1, nombre: "Pantoja 01 Norte" }]);
  const cargarEstaciones = () =>
    apiFetch("/estacion-meteorologica/estaciones")
      .then((lista) => {
        const activas = (lista || []).filter((e) => e.estado).map((e) => ({ id: e.id, nombre: e.nombre }));
        if (activas.length) {
          setEstaciones(activas);
          setEstacion((actual) => (activas.some((e) => e.id === actual) ? actual : activas[0].id));
        }
      })
      .catch(() => {});
  const esAdmin = esAdministrador();

  // Rango para la sincronización manual — arranca en el último mes, mismo
  // criterio que el auto-relleno de faltantes al abrir el módulo.
  const [fechaDesde, setFechaDesde] = useState(haceUnMesIso());
  const [fechaHasta, setFechaHasta] = useState(hoyIso());

  async function load(est = estacion) {
    setLoading(true);
    setError("");
    try {
      const [actualData, historicoData, basesData] = await Promise.all([
        apiFetch(`/estacion-meteorologica/actual?estacion=${est}`).catch((e) => {
          setError(e.message);
          return null;
        }),
        apiFetch(`/estacion-meteorologica/historico?estacion=${est}`),
        apiFetch("/estacion-meteorologica/uc-bases").catch(() => [14]),
      ]);
      setActual(actualData);
      if (actualData) setError("");
      if (Array.isArray(basesData) && basesData.length) setUcBases(basesData);
      setHistorico((historicoData.items || []).slice().reverse());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarEstaciones();
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(estacion);

    // Relleno automático, en segundo plano, de los días del último mes que
    // todavía no tengan dato — no bloquea la carga inicial; si rellenó algo,
    // recarga el histórico para mostrarlo. Pedido explícito: "sincronización
    // automática cuando abra el módulo... un mes atrás".
    (async () => {
      setRellenandoFaltantes(true);
      try {
        const res = await apiFetch("/estacion-meteorologica/sincronizar-faltantes", { method: "POST", body: JSON.stringify({ estacion }) });
        if (res?.sincronizados?.length) await load(estacion);
      } catch {
        // Silencioso: esto es un relleno en segundo plano, no se le muestra
        // un error al usuario por esto — el botón de sincronizar manual
        // sigue disponible si algo falló.
      } finally {
        setRellenandoFaltantes(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estacion]);

  async function handleSincronizar() {
    setSincError("");
    setSincronizando(true);
    try {
      await apiFetch("/estacion-meteorologica/sincronizar", {
        method: "POST",
        body: JSON.stringify({ fechaDesde, fechaHasta, estacion }),
      });
      await load(estacion);
    } catch (err) {
      setSincError(err.message);
    } finally {
      setSincronizando(false);
    }
  }

  return (
    <RequirePermission code="estacion_meteorologica.ver">
      <div className="px-2 px-md-3 py-2">
        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button type="button" className={`nav-link btn-sm py-1 ${tab === "estacion" ? "active" : ""}`} onClick={() => setTab("estacion")}>
              Estación
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link btn-sm py-1 ${tab === "openmeteo" ? "active" : ""}`} onClick={() => setTab("openmeteo")}>
              Open-Meteo
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link btn-sm py-1 ${tab === "graficas" ? "active" : ""}`} onClick={() => setTab("graficas")}>
              Gráficas
            </button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link btn-sm py-1 ${tab === "cobertura" ? "active" : ""}`} onClick={() => setTab("cobertura")}>
              Cobertura
            </button>
          </li>
        </ul>

        {tab === "openmeteo" && <OpenMeteoPanel ucBases={ucBases} esAdmin={esAdmin} onConfigurar={() => setModalConfig(true)} />}

        {tab === "graficas" && <ClimaGraficas ucBases={ucBases} />}

        {tab === "cobertura" && (
          <>
            <MapaCoberturaEstaciones className="mt-0" />
            <MapaCalorClima />
          </>
        )}

        {tab === "estacion" && (
          <>
        <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
          <div>
            <h1 className="h4 fw-bold mb-1">Estación Meteorológica</h1>
            <p className="text-secondary small mb-0">{ESTACIONES.find((e) => e.id === estacion)?.nombre} — datos en vivo vía WeatherLink.</p>
          </div>
          <div className="d-flex align-items-end gap-2 flex-wrap">
            <div>
              <label className="form-label small text-secondary mb-1">Estación</label>
              <select
                className="form-select form-select-sm rounded-3"
                value={estacion}
                onChange={(e) => {
                  setEstacion(Number(e.target.value));
                  setActual(null);
                  setHistorico([]);
                }}
              >
                {ESTACIONES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label small text-secondary mb-1">Desde</label>
              <input
                type="date"
                className="form-control form-control-sm rounded-3"
                value={fechaDesde}
                max={fechaHasta}
                onChange={(e) => setFechaDesde(e.target.value)}
              />
            </div>
            <div>
              <label className="form-label small text-secondary mb-1">Hasta</label>
              <input
                type="date"
                className="form-control form-control-sm rounded-3"
                value={fechaHasta}
                min={fechaDesde}
                max={hoyIso()}
                onChange={(e) => setFechaHasta(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-light btn-sm border-0 rounded-3 d-inline-flex align-items-center gap-1"
              style={{ height: ALTO_CONTROL }}
              disabled={sincronizando || !fechaDesde || !fechaHasta}
              onClick={handleSincronizar}
            >
              <FiRefreshCw size={14} className={sincronizando ? "spin" : ""} />
              {sincronizando ? "Sincronizando..." : "Sincronizar rango"}
            </button>
            {esAdmin && (
              <BotonConfiguracion
                alto={ALTO_CONTROL}
                onClick={() => setModalConfig(true)}
                title="Configuración: unidades calóricas y alerta cuando la estación no envíe datos"
              />
            )}
          </div>
        </div>

        {rellenandoFaltantes && (
          <p className="text-secondary small mb-3">
            <FiRefreshCw size={12} className="spin me-1" />
            Revisando días del último mes sin datos...
          </p>
        )}

        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {sincError && <div className="alert alert-danger py-2 small">{sincError}</div>}

        {loading ? (
          <p className="text-secondary small">Cargando...</p>
        ) : (
          <>
            <div className="card border-0 rounded-4 mb-4 overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
              <div className="px-3 py-1" style={{ backgroundColor: "#166534" }}>
                <h2 className="h6 fw-bold mb-0 text-white text-uppercase" style={{ fontSize: "0.8rem", letterSpacing: "0.03em" }}>
                  Condiciones actuales
                </h2>
              </div>
              <div className="p-3">
                {actual ? (
                  <>
                    <p className="text-secondary small mb-3">Medido: {fmtFechaHora(actual.medidoEn)}</p>
                    <div className="row g-3 mb-3">
                      <Stat icon={FiThermometer} label="Temperatura" value={actual.temperatura} unidad="°C" />
                      <Stat icon={FiDroplet} label="Humedad relativa" value={actual.humedadRelativa} unidad="%" />
                      <Stat icon={FiWind} label="Viento" value={actual.vientoVelocidadKmh} unidad="km/h" />
                      <Stat icon={FiCloudRain} label="Lluvia hoy" value={actual.lluviaHoyMm} unidad="mm" />
                    </div>
                    <div className="row g-3 justify-content-center">
                      <Stat icon={FiCloudRain} label="Lluvia última hora" value={actual.lluviaUltimaHoraMm} unidad="mm" />
                      <Stat icon={FiCloudRain} label="Lluvia del mes" value={actual.lluviaMesMm} unidad="mm" />
                      <Stat icon={FiCloudRain} label="Lluvia del año" value={actual.lluviaAnioMm} unidad="mm" />
                    </div>
                  </>
                ) : (
                  <p className="text-secondary small mb-0">Sin datos disponibles.</p>
                )}
              </div>
            </div>

            <div className="card border-0 rounded-4 mb-4 overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
              <div className="px-3 py-1" style={{ backgroundColor: "#166534" }}>
                <h2 className="h6 fw-bold mb-0 text-white text-uppercase" style={{ fontSize: "0.8rem", letterSpacing: "0.03em" }}>
                  Histórico diario
                </h2>
              </div>
              <div className="p-3">
                {historico.some((h) => h.fuentes) && (
                  <p className="small text-secondary mb-2">
                    Días sin lectura de la estación, completados en cursiva:{" "}
                    <span className="fst-italic" style={{ color: "#b45309" }}>Open-Meteo</span> (promedio de las fincas de la estación) y, la lluvia,{" "}
                    <span className="fst-italic" style={{ color: "#0369a1" }}>registrada por las fincas</span>.
                  </p>
                )}
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr className="small" style={{ backgroundColor: "#f0fdf4" }}>
                        <th style={{ color: "#166534" }}>Fecha</th>
                        <th className="text-center" style={{ color: "#166534" }}>Lluvia (mm)</th>
                        <th className="text-center" style={{ color: "#166534" }}>Temperatura (°C)</th>
                        <th className="text-center" style={{ color: "#166534" }}>Temp. máxima (°C)</th>
                        <th className="text-center" style={{ color: "#166534" }}>Temp. mínima (°C)</th>
                        <th className="text-center" style={{ color: "#166534" }}>Humedad (%)</th>
                        <th className="text-center" style={{ color: "#166534" }}>Viento (km/h)</th>
                        <th className="text-center" style={{ color: "#166534" }}>Viento máx. (km/h)</th>
                        {ucBases.map((b) => (
                          <th
                            key={b}
                            className="text-center"
                            style={{ color: "#166534" }}
                            title={`Unidades calóricas = (Temp. máx. + Temp. mín.) / 2 − ${b}`}
                          >
                            UC (base {b})
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {historico.length === 0 && (
                        <tr>
                          <td colSpan={8 + ucBases.length} className="text-center text-secondary small py-3">
                            Sin registros todavía — se sincroniza solo, una vez al día.
                          </td>
                        </tr>
                      )}
                      {historico.map((h) => (
                        <tr key={h.uuid}>
                          <td className="small">{h.fecha}</td>
                          {["mm", "temperatura", "temperaturaMaxima", "temperaturaMinima", "humedadRelativa", "vientoVelocidad", "vientoMax"].map((c) => {
                            // Día sin lectura de la estación: el valor viene de Open-Meteo o de la lluvia registrada por las fincas.
                            const fuente = h.fuentes?.[c];
                            return (
                              <td
                                key={c}
                                className={`small text-center ${fuente ? "fst-italic" : ""}`}
                                style={fuente ? { color: fuente === "fincas" ? "#0369a1" : "#b45309" } : undefined}
                                title={fuente ? (fuente === "fincas" ? "Sin lectura de la estación: promedio de la lluvia registrada por las fincas" : "Sin lectura de la estación: promedio de Open-Meteo en las fincas") : undefined}
                              >
                                {h[c] ?? "—"}
                              </td>
                            );
                          })}
                          {ucBases.map((b) => (
                            <td key={b} className="small text-center">
                              {calcularUc(h, b) ?? "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
          </>
        )}
      </div>
      <style jsx>{`
        .spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      {modalConfig && <EstacionConfigModal ucBases={ucBases} onUcGuardado={(b) => setUcBases(b)} onEstacionesCambio={cargarEstaciones} onClose={() => setModalConfig(false)} />}
    </RequirePermission>
  );
}
