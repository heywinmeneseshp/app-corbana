"use client";

import { FiPackage } from "react-icons/fi";
import MetricaAnualChart from "@/components/reportes/MetricaAnualChart";

// Cajas producidas por semana (propias, externas y total) y, con el check, cajas por hectárea en producción
// (cajas de la semana ÷ hectáreas en producción de esa semana). Todo sale de la misma consulta (/dashboard/resumen).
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
];

export default function CajasProducidasPage() {
  return (
    <MetricaAnualChart
      checkExternas
      rankingSemestres
      permCode="menu.reportes"
      icon={FiPackage}
      metricas={METRICAS}
      graficoPorHa={{ etiqueta: "Cajas", arrayField: "hectareasAnual", metricKey: "cajasPorHa" }}
      rankingArrayField="rankingCajasRatio"
      rankingMetricKey="cajas"
      rankingMostrarParticipacion
      rankingSemanalKey="cajas"
      rankingPorHectareaKey="cajasPorHaAnio"
    />
  );
}
