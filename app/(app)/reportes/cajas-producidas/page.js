"use client";

import { FiPackage } from "react-icons/fi";
import MetricaAnualChart from "@/components/reportes/MetricaAnualChart";

// Cajas producidas por semana y, en otra vista, cajas por hectárea en producción (cajas de la semana ÷ hectáreas en
// producción de esa semana). Las dos salen de la misma consulta (/dashboard/resumen).
const METRICAS = [
  {
    id: "cajas",
    label: "Cajas producidas",
    titulo: "Cajas Producidas",
    subtitulo: "Cajas producidas por semana de registro: fincas propias, fincas externas y el total de ambas.",
    arrayField: "ratioAnual",
    metricKey: "cajas",
    color: "#16a34a",
    prefix: "Cajas",
    // Una línea para las fincas propias (la métrica), otra para las externas y otra con la suma de ambas.
    nombreLinea: "Fincas propias",
    lineasExtra: [
      { key: "cajasExternas", name: "Fincas externas", color: "#ea580c" },
      { key: "cajasTotal", name: "Total (propias + externas)", color: "#334155", dash: true },
    ],
  },
  {
    id: "cajasPorHa",
    label: "Cajas por hectárea",
    titulo: "Cajas por hectárea en producción",
    subtitulo: "Cajas producidas en la semana ÷ hectáreas en producción de esa semana.",
    arrayField: "hectareasAnual",
    metricKey: "cajasPorHa",
    color: "#0f766e",
    decimal: true,
    prefix: "Cajas / ha",
    mostrarPromedio: true,
    unidadPromedio: "cajas/ha",
    ocultarRanking: true,
  },
];

export default function CajasProducidasPage() {
  return (
    <MetricaAnualChart
      permCode="menu.reportes"
      icon={FiPackage}
      metricas={METRICAS}
      rankingArrayField="rankingCajasRatio"
      rankingMetricKey="cajas"
      rankingMostrarParticipacion
      rankingSemanalKey="cajas"
      rankingPorHectareaKey="cajasPorHaAnio"
    />
  );
}
