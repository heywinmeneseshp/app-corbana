"use client";

import { FiMaximize } from "react-icons/fi";
import MetricaAnualChart from "@/components/reportes/MetricaAnualChart";

// Hectáreas en producción por semana y lo que se produce por cada una. Mismos filtros que el resto de reportes anuales
// (finca/selecciones, año y semana); las tres vistas salen de la misma consulta (/dashboard/resumen → hectareasAnual).
const METRICAS = [
  {
    id: "hectareas",
    label: "Hectáreas en producción",
    titulo: "Hectáreas en producción",
    subtitulo: "Hectáreas en producción por semana (área vigente de cada lote en esa semana).",
    arrayField: "hectareasAnual",
    metricKey: "hectareas",
    color: "#0f766e",
    decimal: true,
    prefix: "Hectáreas",
    mostrarPromedio: true,
    unidadPromedio: "ha",
    // Eje Y ajustado a los datos (no desde 0) para que se vean los cambios semana a semana.
    ajustarEje: true,
    // Externas sin área registrada: el mismo estimado anual en todas las semanas (cajas del año ÷ cajas/ha global de las propias).
    nombreLinea: "Fincas propias",
    lineasExtra: [
      // Las externas no se dibujan (en la misma escala aplastarían el eje); su valor sale al pasar el mouse y en la línea Total.
      { key: "hectareasExternas", name: "Fincas externas (estimado)", color: "#ea580c", soloTooltip: true },
      { key: "hectareasTotal", name: "Total (propias + externas)", color: "#334155", dash: true },
    ],
    // Dato anual de las externas (cajas del año ÷ cajas por ha de las propias en las mismas semanas).
    promedioExtra: { campo: "hectareasExternasAnio", etiqueta: "Externas (año, estimado)" },
  },
  {
    id: "embolsesPorHa",
    label: "Embolses por hectárea",
    titulo: "Embolses por hectárea",
    subtitulo: "Racimos embolsados en la semana ÷ hectáreas en producción de esa semana.",
    arrayField: "hectareasAnual",
    metricKey: "embolsesPorHa",
    color: "#2563eb",
    decimal: true,
    prefix: "Embolses / ha",
  },
  {
    id: "cajasPorHa",
    label: "Cajas por hectárea",
    titulo: "Cajas por hectárea",
    subtitulo: "Cajas producidas en la semana ÷ hectáreas en producción de esa semana.",
    arrayField: "hectareasAnual",
    metricKey: "cajasPorHa",
    color: "#16a34a",
    decimal: true,
    prefix: "Cajas / ha",
  },
];

export default function HectareasPage() {
  return <MetricaAnualChart tablaHectareas checkExternas permCode="menu.reportes" icon={FiMaximize} metricas={METRICAS} />;
}
