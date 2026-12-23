"use client";

import InfoModulo from "@/components/InfoModulo";
import { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";
import { esAdministrador } from "@/lib/laborEstados";
import { apiFetch } from "@/lib/api";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";
import BotonConfiguracion from "@/components/BotonConfiguracion";
import InfoTooltip from "@/components/reportes/InfoTooltip";
import GraficoSemanalComparable from "@/components/reportes/GraficoSemanalComparable";
import { BarraSelecciones, useSelecciones } from "@/components/reportes/SeleccionesEvaluacion";
import SelectorSemanaDias from "@/components/reportes/SelectorSemanaDias";
import { ClimaGraficos, ConteoGraficos, InfeccionGraficos } from "@/components/reportes/SanidadGraficosTabs";

const LINEAS_SB_HOJA = [
  { key: "h3", label: "Suma Bruta Hoja 3", color: "#2563eb", filtro: (i) => i.hoja === 3 },
  { key: "h5", label: "Suma Bruta Hoja 5", color: "#f59e0b", filtro: (i) => i.hoja === 5 },
];

const INFO_SB_HOJA = (
  <>
    <p className="fw-semibold mb-1">Corrección por candela</p>
    <p className="mb-2">CC_hoja = Candela × 10 (solo si esa hoja fue evaluada; si está vacía, CC = 0)</p>
    <p className="fw-semibold mb-1">Indicador por hoja</p>
    <p className="mb-1">SB_H3 = 10 × [(Σ Hoja_3_val − Σ CC_H3) / N.° de plantas evaluadas]</p>
    <p className="mb-2">SB_H5 = 10 × [(Σ Hoja_5_val − Σ CC_H5) / N.° de plantas evaluadas]</p>
    <p className="mb-0 fst-italic">
      N.° de plantas es siempre la cantidad real de plantas del grupo (finca + semana), nunca un valor
      fijo — normaliza el resultado a una base equivalente de 10 plantas sin importar cuántas se hayan
      evaluado en realidad.
    </p>
  </>
);

// Los dos gráficos de Suma Bruta (por semana y por hoja) usan el filtro de
// selecciones de la página (fincas/grupos y años), con slider de semanas y
// pantalla completa.
function SumaBrutaGraficos({ sel }) {
  const [umbralesSbHoja, setUmbralesSbHoja] = useState({ advertencia: 450, alerta: 650 });
  const [modalUmbrales, setModalUmbrales] = useState(false);
  const esAdmin = esAdministrador();

  useEffect(() => {
    apiFetch("/evaluaciones/sb-hoja-umbrales")
      .then(setUmbralesSbHoja)
      .catch(() => {});
  }, []);

  const limitesSbHoja = [
    { valor: umbralesSbHoja.advertencia, color: "#f59e0b" },
    { valor: umbralesSbHoja.alerta, color: "#dc2626" },
  ];

  return (
    <>
      <GraficoSemanalComparable
        titulo="Promedio de Suma Bruta por Hoja"
        info={<InfoTooltip texto={INFO_SB_HOJA} />}
        endpoint="/evaluaciones/suma-bruta-promedio-por-hoja"
        series={sel.series}
        lineas={LINEAS_SB_HOJA}
        limites={limitesSbHoja}
        mensajeVacio="No hay evaluaciones de Suma Bruta para mostrar."
        acciones={esAdmin ? <BotonConfiguracion compacto title="Configurar líneas de referencia" onClick={() => setModalUmbrales(true)} /> : undefined}
      />

      {modalUmbrales && (
        <ModalUmbralesSbHoja
          umbrales={umbralesSbHoja}
          onClose={() => setModalUmbrales(false)}
          onGuardado={(nuevos) => {
            setUmbralesSbHoja(nuevos);
            setModalUmbrales(false);
          }}
        />
      )}
    </>
  );
}

// Config de las líneas de referencia del gráfico "Promedio de Suma Bruta
// por Hoja" — la línea roja (alerta) además dispara la alerta por finca en
// Sanidad Vegetal → Alertas cuando el promedio semanal la supera.
function ModalUmbralesSbHoja({ umbrales, onClose, onGuardado }) {
  const [advertencia, setAdvertencia] = useState(String(umbrales.advertencia));
  const [alerta, setAlerta] = useState(String(umbrales.alerta));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setGuardando(true);
    try {
      const nuevos = await apiFetch("/evaluaciones/sb-hoja-umbrales", {
        method: "PUT",
        body: JSON.stringify({ advertencia: Number(advertencia), alerta: Number(alerta) }),
      });
      onGuardado(nuevos);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalShell title="Líneas de referencia — Suma Bruta por Hoja" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <p className="small text-secondary mb-3">
          La línea roja (alerta) además genera una alerta por finca en Sanidad Vegetal → Alertas cuando el
          promedio semanal de Suma Bruta Hoja 3 o Hoja 5 la supera.
        </p>

        <div className="mb-3">
          <label className="form-label small fw-medium" style={{ color: "#f59e0b" }}>
            Línea de advertencia (amarilla)
          </label>
          <input
            type="number"
            min={0}
            className="form-control rounded-3"
            required
            value={advertencia}
            onChange={(e) => setAdvertencia(e.target.value)}
          />
        </div>

        <div className="mb-3">
          <label className="form-label small fw-medium" style={{ color: "#dc2626" }}>
            Línea de alerta (roja)
          </label>
          <input
            type="number"
            min={0}
            className="form-control rounded-3"
            required
            value={alerta}
            onChange={(e) => setAlerta(e.target.value)}
          />
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-light btn-sm rounded-3" onClick={onClose}>
            <FiX className="me-1" /> Cancelar
          </button>
          <button type="submit" className="btn btn-brand btn-sm rounded-3" disabled={guardando}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

// Quien puede abrir este submenú (menu.sanidad_vegetal.graficos) ve todas
// sus pestañas: el backend ya acepta ese permiso de menú para leer los
// promedios de evaluaciones, así que no hace falta `evaluacion.ver` aparte.
// (Clima además es visible para cualquier usuario autenticado.)
const TIPOS = [
  { key: "Índice de infección", label: "Índice de Infección" },
  { key: "Conteo de Hojas", label: "Conteo de Hojas" },
  { key: "Suma Bruta", label: "Suma Bruta" },
  { key: "Emisión foliar", label: "Emisión foliar" },
  { key: "Clima", label: "Clima" },
];

// `tipoInicial` (desde Reportes → Sanidad vegetal) abre un gráfico fijo y oculta las pestañas.
export default function SanidadGraficosPage({ tipoInicial = null } = {}) {
  const tabsVisibles = TIPOS;
  // Filtro de selecciones compartido por todas las pestañas.
  const sel = useSelecciones();
  // El tab por defecto tiene que ser uno que el usuario efectivamente pueda
  // ver — antes siempre arrancaba en "Índice de infección" porque la página
  // entera exigía ese permiso; ahora alguien sin permisos de Sanidad Vegetal
  // puede entrar (por Clima) y ese tab ya no existiría para él.
  const [tab, setTab] = useState(() => tipoInicial || tabsVisibles[0]?.key);
  // Clima: periodo (semanal/diario) y rango de días; el filtro de semana vive en la barra de filtros, después de Años.
  const [climaDiario, setClimaDiario] = useState(false);
  const [rangoDias, setRangoDias] = useState(null);

  // El gate de página ahora es el submenú de navegación
  // (menu.sanidad_vegetal.graficos), no un permiso granular de Sanidad
  // Vegetal — así alguien con acceso al submenú pero sin evaluacion.ver
  // igual puede entrar y ver (solo) Clima.
  return (
    <RequirePermission code="menu.sanidad_vegetal.graficos">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4">
          <h1 className="fw-bold h4 mb-1">Gráficos <InfoModulo titulo={"Gráficos"} secciones={[{"titulo": "Qué muestra", "texto": "Promedios semanales de infección, conteo de hojas, suma bruta, emisión foliar y clima."}, {"titulo": "Cómo usarlo", "texto": "Elige la pestaña del indicador y filtra por finca, lote y rango de semanas para comparar su evolución."}]} /></h1>
          <p className="text-secondary mb-0">Promedios semanales de infección, conteo de hojas, suma bruta, emisión foliar y clima.</p>
        </div>

        {!tipoInicial && (
        <ul className="nav nav-pills mb-3">
          {tabsVisibles.map((t) => (
            <li className="nav-item" key={t.key}>
              <button
                type="button"
                className={`nav-link rounded-3 ${tab === t.key ? "btn-brand text-white" : "btn btn-sm btn-link text-secondary text-decoration-none"}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            </li>
          ))}
        </ul>
        )}

        <BarraSelecciones sel={sel} compararTodas>
          {tab === "Clima" && climaDiario && sel.series[0]?.anio && <SelectorSemanaDias anio={sel.series[0].anio} rango={rangoDias} onChange={setRangoDias} />}
        </BarraSelecciones>

        {tab === "Índice de infección" ? (
          <InfeccionGraficos sel={sel} />
        ) : tab === "Conteo de Hojas" ? (
          <ConteoGraficos sel={sel} />
        ) : tab === "Suma Bruta" ? (
          <SumaBrutaGraficos sel={sel} />
        ) : tab === "Emisión foliar" ? (
          <GraficoSemanalComparable
            titulo="Emisión foliar (hojas nuevas por semana)"
            info={<InfoTooltip texto="Por cada planta de seguimiento, cada tramo entre dos evaluaciones seguidas cuenta hojas nuevas ÷ semanas transcurridas, y se asigna a la semana de la evaluación más reciente (sirve si se evalúa cada 2 semanas). El valor de la semana es la suma de hojas nuevas entre la suma de semanas. No cuentan los tramos en que las hojas bajan ni los de más de 4 semanas." />}
            endpoint="/evaluaciones/emision-foliar-semanal"
            series={sel.series}
            lineas={[{ key: "ef", label: "Hojas por semana", color: "#16a34a", extra: (it) => (it.plantas ? `${it.plantas} planta(s)` : null) }]}
            mensajeVacio="No hay evaluaciones de emisión foliar para mostrar."
            formato={(v) => Number(v).toLocaleString("es", { maximumFractionDigits: 2 })}
            alto={340}
          />
        ) : tab === "Clima" ? (
          <ClimaGraficos sel={sel} diario={climaDiario} onDiarioChange={setClimaDiario} rangoDias={rangoDias} onRangoDias={setRangoDias} />
        ) : null}
      </div>
    </RequirePermission>
  );
}