"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FiRepeat,
  FiDollarSign,
  FiAward,
  FiCloud,
  FiCheckCircle,
  FiMaximize,
  FiThermometer,
  FiHome,
  FiLayers,
  FiUploadCloud,
  FiSend,
  FiBarChart2,
  FiTrendingUp,
  FiActivity,
  FiLogOut,
  FiChevronRight,
  FiChevronLeft,
  FiChevronsRight,
  FiUsers,
  FiShield,
  FiCalendar,
  FiList,
  FiMessageSquare,
  FiUser,
  FiCloudRain,
  FiWind,
  FiFolder,
  FiCheckSquare,
  FiClipboard,
  FiMap,
  FiMapPin,
  FiPackage,
  FiAlertTriangle,
  FiDroplet,
  FiFileText,
  FiSearch,
  FiX,
  FiSettings,
  FiShare2,
  FiSmartphone,
  FiDatabase,
  FiBox,
  FiImage,
  FiTruck,
  FiTarget,
  FiDownload,
  FiUserCheck,
  FiBookOpen,
  FiTag,
  FiLock, FiShuffle } from "react-icons/fi";
import { GiFarmTractor, GiBananaBunch, GiCancel, GiScissors, GiFruitBowl, GiWeightScale, GiCargoShip } from "react-icons/gi";
import { hasPermission } from "@/lib/auth";
import { esAdministrador } from "@/lib/laborEstados";
import { useMarca } from "@/lib/marca";
import AppLogo from "@/components/AppLogo";
import { EVENTO_MENU_MOVIL, useEsMovil } from "@/lib/menuMovil";
import { areasVisibles, EVENTO_AREA, NAV_COMUNES, areaPorKey, conInicio, getArea, pedirArea, setArea } from "@/lib/areas";

const ICONO_AREA = { sanidad: FiDroplet, inventarios: FiPackage, fincas: FiMap, comercializadora: GiCargoShip, rrhh: FiUsers, clima: FiCloud, reportes: FiBarChart2, maestros: FiDatabase, cajaMenor: FiDollarSign, certificaciones: FiAward };

// Estructura del menú como datos, no JSX repetido — permite ordenar los
// submenús alfabéticamente y filtrarlos por el buscador con la misma lógica
// en vez de cuatro bloques de render casi idénticos. El orden de las
// SECCIONES de nivel 1 (Maestros, Racimos, ...) se respeta tal cual está acá
// (no se ordena solo); lo que pidió el usuario es que los ITEMS DENTRO de
// cada sección salgan alfabéticos, ya que van creciendo con el tiempo.
const NAV = [
  {
    type: "section",
    key: "maestros",
    label: "Maestros",
    icon: FiLayers,
    permKey: "maestrosMenu",
    pathPrefix: "/maestros",
    items: [
      { key: "fincas", label: "Fincas", icon: GiFarmTractor, permKey: "fincas", href: "/maestros/fincas" },
      { key: "productos", label: "Productos", icon: FiBox, permKey: "productos", href: "/maestros/productos" },
      { key: "cajasNacionales", label: "Cajas nacionales", icon: FiBox, permKey: "cajasNacionales", href: "/maestros/cajas-nacionales" },
      { key: "gruposFinca", label: "Grupos de Finca", icon: GiFarmTractor, permKey: "gruposFinca", href: "/maestros/grupos-finca" },
      { key: "transportadoras", label: "Transportadoras", icon: FiTruck, permKey: "transportadoras", href: "/maestros/transportadoras" },
      { key: "sanidadPistas", label: "Pistas", icon: FiSend, permKey: "sanidadPistas", href: "/sanidad-vegetal/pistas" },
      { key: "zonas", label: "Zonas", icon: FiMapPin, permKey: "zonas", href: "/maestros/zonas" },
      { key: "areaLoteConfig", label: "Área de Lotes", icon: FiMap, permKey: "areaLoteConfig", href: "/maestros/area-lotes-config" },
      { key: "usuarios", label: "Usuarios", icon: FiUsers, permKey: "usuarios", href: "/maestros/usuarios" },
      { key: "cargos", label: "Cargos", icon: FiTag, permKey: "cargos", href: "/maestros/cargos" },
      { key: "roles", label: "Roles", icon: FiShield, permKey: "roles", href: "/maestros/roles" },
      { key: "semanas", label: "Semanas", icon: FiCalendar, permKey: "semanas", href: "/maestros/semanas" },
      { key: "calendario", label: "Calendario", icon: FiCalendar, permKey: "calendario", href: "/maestros/calendario" },
      { key: "motivoRepique", label: "Motivos de Repique", icon: GiCancel, permKey: "motivoRepique", href: "/maestros/motivos-repique" },
      { key: "motivoRecuse", label: "Motivos de Recuse", icon: GiFruitBowl, permKey: "motivoRecuse", href: "/maestros/motivos-recuse" },
      { key: "categoriaLabor", label: "Categorías de Labor", icon: FiFolder, permKey: "categoriaLabor", href: "/maestros/categorias-labor" },
      { key: "labor", label: "Labores", icon: FiCheckSquare, permKey: "labor", href: "/maestros/labores" },
      { key: "estadioSigatoka", label: "Estadios de Sigatoka", icon: FiTrendingUp, permKey: "estadioSigatoka", href: "/maestros/estadios-sigatoka" },
    ],
  },
  {
    type: "section",
    key: "racimos",
    label: "Racimos",
    icon: GiBananaBunch,
    permKey: "racimosMenu",
    pathPrefix: "/racimos",
    items: [
      { key: "racimoMovimientoVer", label: "Movimientos", icon: FiList, permKey: "racimoMovimientoVer", href: "/racimos/movimientos" },
      { key: "racimoMovimientoCrear1", label: "Registrar Embolse", icon: GiBananaBunch, permKey: "racimoMovimientoCrear", href: "/racimos/embolses" },
      { key: "racimoMovimientoCrear2", label: "Registrar Repiques", icon: GiCancel, permKey: "racimoMovimientoCrear", href: "/racimos/repiques" },
      { key: "racimoMovimientoCrear3", label: "Registrar Corte", icon: GiScissors, permKey: "racimoMovimientoCrear", href: "/racimos/corte" },
      { key: "racimoMovimientoAjustar", label: "Registrar Ajuste", icon: FiSettings, permKey: "racimoMovimientoAjustar", href: "/racimos/ajustes" },
      { key: "racimoSaldosLotesCintas", label: "Saldos × Lotes y Cintas", icon: FiBarChart2, permKey: "racimoSaldosLotesCintas", href: "/racimos/saldos-lotes-cintas" },
      { key: "racimoLiquidacion", label: "Liquidación", icon: FiCheckSquare, permKey: "racimoLiquidacion", href: "/racimos/liquidacion" },
    ],
  },
  {
    type: "section",
    key: "labores",
    label: "Labores",
    icon: FiClipboard,
    permKey: "laboresMenu",
    pathPrefix: "/calendario-labores",
    altPathPrefix: "/labores",
    items: [
      { key: "calendarioLabores", label: "Calendario de Labores", icon: FiCalendar, permKey: "calendarioLabores", href: "/calendario-labores" },
      { key: "estadosLabores", label: "Estados de Labores", icon: FiCheckSquare, permKey: "estadosLabores", href: "/labores/estados" },
    ],
  },
  { type: "link", key: "produccionSemanal", label: "Producción Semanal", icon: FiPackage, permKey: "produccionSemanal", href: "/produccion-semanal" },
  { type: "link", key: "estimaciones", label: "Estimaciones de Fincas", icon: FiTarget, permKey: "estimaciones", href: "/estimaciones" },
  { type: "link", key: "pronostico", label: "Proyección", icon: FiActivity, permKey: "pronostico", href: "/pronostico" },
  { type: "link", key: "estacionMeteorologica", label: "Estación Meteorológica", icon: FiWind, permKey: "estacionMeteorologica", href: "/estacion-meteorologica" },
  // Sanidad Vegetal en 4 grupos, en el orden en que se trabaja (orden fijo, no alfabético).
  {
    type: "section",
    key: "sanidadMonitoreo",
    label: "Monitoreo",
    icon: FiTrendingUp,
    permKey: "sanidadVegetalMenu",
    ordenFijo: true,
    pathPrefixes: ["/sanidad-vegetal/evaluaciones", "/sanidad-vegetal/graficos", "/sanidad-vegetal/alertas", "/sanidad-vegetal/objetivos", "/sanidad-vegetal/labores", "/precipitacion-diaria"],
    items: [
      { key: "sanidadVegetal", label: "Evaluaciones", icon: FiList, permKey: "sanidadVegetal", href: "/sanidad-vegetal/evaluaciones" },
      { key: "sanidadGraficos", label: "Gráficos", icon: FiBarChart2, permKey: "sanidadGraficos", href: "/sanidad-vegetal/graficos" },
      { key: "sanidadAlertas", label: "Alertas", icon: FiAlertTriangle, permKey: "sanidadAlertas", href: "/sanidad-vegetal/alertas" },
      { key: "sanidadObjetivos", label: "Objetivos", icon: FiTarget, permKey: "sanidadObjetivos", href: "/sanidad-vegetal/objetivos" },
      { key: "laborEvaluacion", label: "Evaluación de labores", icon: GiFarmTractor, permKey: "laborEvaluacion", href: "/sanidad-vegetal/labores" },
      { key: "precipitacionDiaria", label: "Precipitación diaria", icon: FiCloudRain, permKey: "precipitacionDiaria", href: "/precipitacion-diaria" },
    ],
  },
  {
    type: "section",
    key: "sanidadAspersionesMenu",
    label: "Aspersiones",
    icon: FiDroplet,
    permKey: "sanidadVegetalMenu",
    ordenFijo: true,
    pathPrefixes: ["/sanidad-vegetal/aspersiones", "/sanidad-vegetal/comprobantes-aspersion", "/sanidad-vegetal/proformas", "/sanidad-vegetal/mezclas", "/sanidad-vegetal/ingredientes-activos", "/sanidad-vegetal/frac", "/inventarios/mezclas"],
    items: [
      { key: "sanidadAspersiones", label: "Programación de aspersiones", icon: FiDroplet, permKey: "sanidadAspersiones", href: "/sanidad-vegetal/aspersiones" },
      { key: "sanidadComprobantesAspersion", label: "Comprobantes de aspersión", icon: FiFileText, permKey: "sanidadComprobantesAspersion", href: "/sanidad-vegetal/comprobantes-aspersion" },
      { key: "sanidadProformas", label: "Proformas", icon: FiFileText, permKey: "sanidadComprobantesAspersion", href: "/sanidad-vegetal/proformas" },
      // Mezclas, Insumos e Ingredientes activos comparten la barra de pestañas; entra por Mezclas.
      { key: "sanidadInsumos", label: "Mezclas e insumos", icon: FiBox, permKey: "inventariosElaboraciones", href: "/sanidad-vegetal/mezclas" },
      // Ruta y permiso de menú siguen siendo los de Inventarios (/inventarios/mezclas, menu.inventarios.mezclas).
      { key: "inventariosMezclas", label: "Pruebas de laboratorio", icon: FiLayers, permKey: "inventariosMezclas", href: "/inventarios/mezclas" },
    ],
  },
  // Sueltos (sin grupo) dentro de Sanidad Vegetal.
  { type: "link", key: "sanidadColaboradores", label: "Colaboradores", icon: FiUsers, permKey: "sanidadColaboradores", href: "/sanidad-vegetal/colaboradores" },
  { type: "link", key: "sanidadInformeIca", label: "Informe ICA", icon: FiFileText, permKey: "sanidadComprobantesAspersion", href: "/sanidad-vegetal/informe-ica" },
  { type: "link", key: "programacionCorte", label: "Programación de Corte", icon: GiScissors, permKey: "programacionCorte", href: "/programacion-corte" },
  { type: "link", key: "precalibracion", label: "Precalibración", icon: GiWeightScale, permKey: "precalibracion", href: "/precalibracion" },
  { type: "link", key: "cajaNacional", label: "Caja nacional", icon: FiBox, permKey: "cajaNacional", href: "/caja-nacional" },
  // PQR: todos los usuarios la ven en todas las secciones (ver NAV_COMUNES).
  { type: "link", key: "pqr", label: "PQR", icon: FiMessageSquare, permKey: "pqr", href: "/pqr" },
  { type: "link", key: "certificaciones", label: "Certificaciones y auditorías", icon: FiAward, permKey: "certificaciones", href: "/certificaciones" },
  { type: "link", key: "cajaMenor", label: "Caja menor", icon: FiDollarSign, permKey: "cajaMenor", href: "/caja-menor" },
  // Maestro de las cajas (crear, responsable, usuarios, correos, consecutivo): vive en la sección Caja menor.
  { type: "link", key: "cajasMenores", label: "Configurar cajas", icon: FiDatabase, permKey: "cajasMenores", href: "/maestros/cajas-menores" },
  { type: "link", key: "conceptosGasto", label: "Conceptos de gasto", icon: FiList, permKey: "cajasMenores", href: "/caja-menor/conceptos" },
  {
    type: "section",
    key: "colaboradoresMenu",
    label: "Colaboradores",
    icon: FiUsers,
    permKey: "colaboradoresMenu",
    pathPrefix: "/maestros/colaboradores",
    altPathPrefix: "/asistencia",
    items: [
      { key: "colaboradores", label: "Colaboradores", icon: FiUsers, permKey: "colaboradores", href: "/maestros/colaboradores" },
      { key: "capacitaciones", label: "Capacitaciones", icon: FiBookOpen, permKey: "capacitaciones", href: "/maestros/colaboradores/capacitaciones" },
      { key: "asistencia", label: "Asistencia", icon: FiUserCheck, permKey: "asistencia", href: "/asistencia" },
    ],
  },
  // Reportes como opciones directas (sin submenú). Fincas lleva los tres; la sección Reportes, solo Producción.
  { type: "link", key: "reportesDescargas", label: "Descargas", icon: FiDownload, permKey: "reportes", href: "/reportes" },
  // Fincas: Producción como una sola opción; sus vistas van en pestañas arriba de cada reporte (ReportesTabs).
  {
    type: "link",
    key: "produccionPestanas",
    label: "Producción",
    icon: FiBarChart2,
    permKey: "reportesMenu",
    href: "/reportes/detalle-semanal",
    activoEn: ["/reportes/detalle-semanal", "/reportes/grafico-embolses", "/reportes/grafico-repiques", "/reportes/cajas-producidas", "/reportes/ratio", "/reportes/aprovechamiento", "/reportes/hectareas", "/reportes/uc-embolse", "/reportes/correlacion"],
  },
  // Reportes: Producción como submenú con cada vista que antes eran botones arriba de cada reporte ahora son opciones del submenú.
  {
    type: "section",
    key: "reportesProduccion",
    label: "Reportes",
    icon: FiBarChart2,
    permKey: "reportesMenu",
    ordenFijo: true,
    pathPrefixes: ["/reportes/detalle-semanal", "/reportes/grafico-embolses", "/reportes/grafico-repiques", "/reportes/cajas-producidas", "/reportes/ratio", "/reportes/aprovechamiento", "/reportes/hectareas", "/reportes/uc-embolse", "/reportes/correlacion"],
    items: [
      { key: "repSaldoMovimientos", label: "Saldo y movimientos", icon: FiBarChart2, permKey: "racimoMovimientosSemana", href: "/reportes/detalle-semanal" },
      { key: "repGraficoEmbolses", label: "Gráfico de embolses", icon: FiTrendingUp, permKey: "racimoReporteEmbolses", href: "/reportes/grafico-embolses" },
      { key: "repGraficoRepiques", label: "Gráfico de repiques", icon: GiCancel, permKey: "racimoReporteRepiques", href: "/reportes/grafico-repiques" },
      { key: "repCajasProducidas", label: "Cajas producidas", icon: FiPackage, permKey: "reportes", href: "/reportes/cajas-producidas" },
      { key: "repRatio", label: "Ratio", icon: FiActivity, permKey: "reportes", href: "/reportes/ratio" },
      { key: "repAprovechamiento", label: "Aprovechamiento", icon: FiCheckCircle, permKey: "reportes", href: "/reportes/aprovechamiento" },
      { key: "repHectareas", label: "Hectáreas", icon: FiMaximize, permKey: "reportes", href: "/reportes/hectareas" },
      { key: "repUcEmbolse", label: "UC por embolse", icon: FiThermometer, permKey: "reportes", href: "/reportes/uc-embolse" },
      { key: "repCorrelacion", label: "Gráficas correlacionadas", icon: FiShuffle, permKey: "reportes", href: "/reportes/correlacion" },
    ],
  },
  // Gráficos de Sanidad vegetal, uno por opción (misma página de Gráficos, sin pestañas).
  {
    type: "section",
    key: "reportesSanidad",
    label: "Sanidad vegetal",
    icon: FiDroplet,
    permKey: "sanidadGraficos",
    ordenFijo: true,
    pathPrefix: "/reportes/sanidad/",
    items: [
      { key: "repSanInfeccion", label: "Índice de infección", icon: FiTrendingUp, permKey: "sanidadGraficos", href: "/reportes/sanidad/infeccion" },
      { key: "repSanConteo", label: "Conteo de hojas", icon: FiList, permKey: "sanidadGraficos", href: "/reportes/sanidad/conteo" },
      { key: "repSanSumaBruta", label: "Suma bruta", icon: FiBarChart2, permKey: "sanidadGraficos", href: "/reportes/sanidad/suma-bruta" },
      { key: "repSanClima", label: "Clima", icon: FiCloudRain, permKey: "sanidadGraficos", href: "/reportes/sanidad/clima" },
    ],
  },
  { type: "link", key: "reportesResumenSemanal", label: "Resumen semanal", icon: FiAlertTriangle, permKey: "reportes", href: "/reportes/resumen-semanal" },
  {
    type: "section",
    key: "inventarios",
    label: "Stock",
    icon: FiBox,
    permKey: "inventariosMenu",
    pathPrefix: "/inventarios",
    // Las páginas de equipos y mantenimiento siguen bajo /inventarios/... pero pertenecen a la sección Equipos.
    ordenFijo: true,
    excluirPrefijos: ["/inventarios/articulos", "/inventarios/categorias", "/inventarios/unidades", "/inventarios/almacenes", "/inventarios/motivos", "/inventarios/proformas", "/inventarios/proveedores", "/inventarios/precintos", "/inventarios/equipos", "/inventarios/repuestos", "/inventarios/planes-mantenimiento", "/inventarios/programaciones-mantenimiento", "/inventarios/ordenes-mantenimiento"],
    items: [
      { key: "inventariosDashboard", label: "Resumen", icon: FiBarChart2, permKey: "inventariosDashboard", href: "/inventarios" },
      { key: "inventariosExistencias", label: "Existencias", icon: FiBox, permKey: "inventariosMovimientos", href: "/inventarios/existencias" },
      { key: "inventariosKardex", label: "Kárdex", icon: FiList, permKey: "inventariosMovimientos", href: "/inventarios/kardex" },
      { key: "inventariosMovimientosMenu", label: "Movimientos", icon: FiShare2, permKey: "inventariosMovimientos", href: "/inventarios/movimientos" },
      { key: "inventariosConteosMenu", label: "Conteo", icon: FiCheckSquare, permKey: "inventariosConteos", href: "/inventarios/conteos" },
    ],
  },
  // Inventarios y Equipos: Stock, Abastecimiento, Almacenes, Equipos y Catálogo (orden de trabajo, no alfabético).
  {
    type: "section",
    key: "invAbastecimiento",
    label: "Abastecimiento",
    icon: FiTruck,
    permKey: "inventariosMenu",
    ordenFijo: true,
    pathPrefixes: ["/inventarios/proformas"],
    items: [
      { key: "inventariosProformas", label: "Proformas", icon: FiClipboard, permKey: "inventariosProformas", href: "/inventarios/proformas" },
    ],
  },
  {
    type: "section",
    key: "invAlmacenes",
    label: "Almacenes",
    icon: FiDatabase,
    permKey: "inventariosMenu",
    ordenFijo: true,
    pathPrefixes: ["/inventarios/almacenes", "/inventarios/precintos"],
    items: [
      { key: "inventariosAlmacenes", label: "Almacenes", icon: FiDatabase, permKey: "inventariosAlmacenes", href: "/inventarios/almacenes" },
      { key: "inventariosPrecintos", label: "Apertura de almacén", icon: FiLock, permKey: "inventariosPrecintos", href: "/inventarios/precintos" },
    ],
  },
  {
    type: "section",
    key: "equipos",
    label: "Equipos",
    // Orden fijo (no alfabético): sigue el flujo de trabajo — equipo, repuestos, plan, programación y orden.
    ordenFijo: true,
    icon: GiFarmTractor,
    permKey: "equiposMenu",
    pathPrefix: "/inventarios/equipos",
    pathPrefixes: ["/inventarios/equipos", "/inventarios/repuestos", "/inventarios/planes-mantenimiento", "/inventarios/programaciones-mantenimiento", "/inventarios/ordenes-mantenimiento"],
    items: [
      { key: "inventariosEquipos", label: "Equipos", icon: GiFarmTractor, permKey: "inventariosEquipos", href: "/inventarios/equipos" },
      { key: "inventariosRepuestos", label: "Piezas y repuestos", icon: FiPackage, permKey: "inventariosEquipos", href: "/inventarios/repuestos" },
      { key: "inventariosPlanes", label: "Planes de mantenimiento", icon: FiSettings, permKey: "inventariosPlanes", href: "/inventarios/planes-mantenimiento" },
      { key: "inventariosOrdenes", label: "Órdenes de mantenimiento", icon: FiList, permKey: "inventariosOrdenes", href: "/inventarios/ordenes-mantenimiento" },
    ],
  },
  {
    type: "section",
    key: "invCatalogo",
    label: "Catálogo",
    icon: FiFolder,
    permKey: "inventariosMenu",
    ordenFijo: true,
    pathPrefixes: ["/inventarios/articulos", "/inventarios/categorias", "/inventarios/unidades", "/inventarios/motivos", "/inventarios/proveedores"],
    items: [
      { key: "inventariosArticulos", label: "Artículos", icon: FiPackage, permKey: "inventariosArticulos", href: "/inventarios/articulos" },
      { key: "inventariosCategorias", label: "Categorías", icon: FiFolder, permKey: "inventariosCategorias", href: "/inventarios/categorias" },
      { key: "inventariosUnidades", label: "Unidades", icon: FiSettings, permKey: "inventariosUnidades", href: "/inventarios/unidades" },
      { key: "inventariosMotivos", label: "Motivos", icon: FiClipboard, permKey: "inventariosMotivos", href: "/inventarios/motivos" },
      { key: "inventariosProveedores", label: "Proveedores", icon: FiTruck, permKey: "inventariosProveedores", href: "/inventarios/proveedores" },
    ],
  },
  {
    type: "section",
    key: "configuracion",
    label: "Configuración",
    icon: FiSettings,
    permKey: "configuracionMenu",
    pathPrefix: "/configuracion",
    items: [
      { key: "configLogistica", label: "Conexión con Logística", icon: FiShare2, permKey: "configuracion", href: "/configuracion/logistica" },
      { key: "configVersionApp", label: "Versión de las apps", icon: FiSmartphone, permKey: "configuracion", href: "/configuracion/version-app" },
      { key: "configCargue", label: "Cargue Masivo", icon: FiUploadCloud, permKey: "configuracion", href: "/configuracion/cargue" },
      { key: "configImportarPendientes", label: "Importar Pendientes App Móvil", icon: FiUploadCloud, permKey: "configuracion", href: "/configuracion/importar-pendientes" },
      { key: "configComunicados", label: "Comunicados", icon: FiSend, permKey: "configuracion", href: "/configuracion/comunicados" },
      { key: "configBackup", label: "Base de Datos", icon: FiDatabase, permKey: "configuracion", href: "/configuracion/backup" },
      { key: "configConversion", label: "Tasa de Conversión", icon: FiPackage, permKey: "configuracion", href: "/configuracion/conversion" },
      { key: "configMezclaParametros", label: "Parámetros de Mezclas", icon: FiDroplet, permKey: "configuracion", href: "/configuracion/mezcla-parametros" },
      { key: "configMarca", label: "Marca de la App", icon: FiImage, permKey: "configuracion", href: "/configuracion/marca" },
      { key: "configContrasenas", label: "Contraseñas", icon: FiLock, permKey: "configuracion", href: "/configuracion/contrasenas" },
    ],
  },
];

const TOP_LEVEL_LINK_HREFS = NAV.filter((e) => e.type === "link").map((e) => e.href);

// Quita tildes (vía NFD + rango unicode de marcas diacríticas) para que
// buscar "grafico" encuentre "Gráficos" sin que el usuario tenga que
// escribir la tilde.
const DIACRITICOS = /[̀-ͯ]/g;
const normalizar = (s) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(DIACRITICOS, "");

// Un link queda "activo" si la ruta actual es exactamente su href, o si
// cuelga de él (ej. href "/racimos/movimientos" y ruta
// "/racimos/movimientos/123"). El problema: cuando un href es prefijo de
// OTRO href hermano (ej. "Descargas" → "/reportes" y "Producción" →
// "/reportes/detalle-semanal"), estando en "/reportes/detalle-semanal" los
// dos calzaban como activos. Acá el hermano más específico (href más largo)
// gana, así que "Descargas" ya no se enciende estando en "Producción".
function esLinkActivo(pathname, href, hermanosHrefs) {
  if (pathname === href) return true;
  if (!pathname.startsWith(`${href}/`)) return false;
  return !hermanosHrefs.some(
    (h) => h !== href && h.length > href.length && (pathname === h || pathname.startsWith(`${h}/`)),
  );
}

// Una sección está activa si la ruta empieza por alguno de sus prefijos y no por uno de los excluidos (p. ej. Inventarios no se marca en las
// páginas de equipos, que viven bajo /inventarios/ pero son de la sección Equipos).
function seccionActiva(entry, pathname) {
  const prefijos = entry.pathPrefixes || [entry.pathPrefix, entry.altPathPrefix].filter(Boolean);
  if (!prefijos.some((p) => pathname.startsWith(p))) return false;
  return !(entry.excluirPrefijos || []).some((p) => pathname.startsWith(p));
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { nombreApp, logoUrl } = useMarca();

  // Pestaña del navegador: «Banarica · <página>» y el logo de la app como ícono.
  useEffect(() => {
    const links = NAV.flatMap((e) => (e.items ? e.items : e.href ? [e] : [])).filter((i) => i.href);
    const hrefs = links.map((i) => i.href);
    const activo = links.find((i) => esLinkActivo(pathname, i.href, hrefs));
    const app = nombreApp && nombreApp !== "Corbana" ? nombreApp : "Banarica";
    document.title = activo ? `${app} · ${activo.label}` : app;
  }, [pathname, nombreApp]);
  useEffect(() => {
    let icono = document.querySelector("link[rel='icon']");
    if (!icono) {
      icono = document.createElement("link");
      icono.rel = "icon";
      document.head.appendChild(icono);
    }
    icono.href = logoUrl || "/pwa/icon-192.png";
  }, [logoUrl]);
  const [openSections, setOpenSections] = useState(() => {
    const inicial = {};
    for (const entry of NAV) {
      if (entry.type !== "section") continue;
      inicial[entry.key] = seccionActiva(entry, pathname);
    }
    return inicial;
  });
  const [collapsedGuardado, setCollapsed] = useState(false);
  // Celular: el menú es un panel que se abre con el botón ☰ del banner; nunca va contraído.
  const esMovil = useEsMovil();
  const [abiertoMovil, setAbiertoMovil] = useState(false);
  const collapsed = esMovil ? false : collapsedGuardado;
  useEffect(() => {
    const abrir = (e) => setAbiertoMovil(Boolean(e.detail));
    window.addEventListener(EVENTO_MENU_MOVIL, abrir);
    return () => window.removeEventListener(EVENTO_MENU_MOVIL, abrir);
  }, []);
  // Al cambiar de página se cierra.
  const [rutaAnterior, setRutaAnterior] = useState(pathname);
  if (rutaAnterior !== pathname) {
    setRutaAnterior(pathname);
    setAbiertoMovil(false);
  }
  const [perms, setPerms] = useState(null); // null hasta montar en cliente, evita parpadeo/mismatch
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("corbana_sidebar_collapsed");
    if (saved === "1") setCollapsed(true);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((v) => {
      localStorage.setItem("corbana_sidebar_collapsed", !v ? "1" : "0");
      return !v;
    });
  };

  useEffect(() => {
    setPerms({
      // Menú (nivel 1 — muestra/oculta la sección completa) y submenú
      // (nivel 2 — cada link puntual, ya con la sección visible). Capa
      // separada de los permisos granulares de acción (finca.ver,
      // evaluacion.crear, etc.), que siguen controlando el backend y los
      // botones puntuales dentro de cada pantalla — ver
      // permissions.constants.js.
      maestrosMenu: hasPermission("menu.maestros"),
      fincas: hasPermission("menu.maestros.fincas"),
      productos: hasPermission("menu.maestros.productos"),
      gruposFinca: hasPermission("menu.maestros.grupos_finca"),
      transportadoras: hasPermission("menu.maestros.transportadoras") || hasPermission("transportadora.ver"),
      zonas: hasPermission("menu.maestros.zonas"),
      areaLoteConfig: hasPermission("menu.maestros.area_lotes"),
      usuarios: hasPermission("menu.maestros.usuarios"),
      cargos: hasPermission("menu.maestros.cargos"),
      roles: hasPermission("menu.maestros.roles"),
      semanas: hasPermission("menu.maestros.semanas"),
      calendario: hasPermission("menu.maestros.calendario"),
      motivoRepique: hasPermission("menu.maestros.motivos_repique"),
      motivoRecuse: hasPermission("menu.maestros.motivos_recuse"),
      categoriaLabor: hasPermission("menu.maestros.categorias_labor"),
      labor: hasPermission("menu.maestros.labores"),
      colaboradores: hasPermission("menu.maestros.colaboradores"),
      estadioSigatoka: hasPermission("menu.maestros.estadios_sigatoka"),
      // Sin código de permiso propio a propósito: Configuración es solo
      // para el rol Administrador, nunca asignable a otros roles (ver
      // components/RequireAdmin.js y requireAdmin.middleware.js).
      configuracionMenu: esAdministrador(),
      configuracion: esAdministrador(),

      racimosMenu: hasPermission("menu.racimos"),
      racimoMovimientoVer: hasPermission("menu.racimos.movimientos"),
      racimoMovimientoCrear: hasPermission("menu.racimos.registrar"),
      // Permiso puntual (no de menú, mismo criterio que forzar_saldo_negativo):
      // solo Administrador o quien lo tenga asignado ve/usa este ítem.
      racimoMovimientoAjustar: hasPermission("racimo_movimiento.ajustar"),
      racimoSaldosLotesCintas: hasPermission("menu.racimos.saldos_lotes_cintas"),
      racimoMovimientosSemana: hasPermission("menu.racimos.movimientos_semana"),
      racimoReporteEmbolses: hasPermission("menu.racimos.reporte_embolses"),
      racimoReporteRepiques: hasPermission("menu.racimos.reporte_repiques"),
      racimoLiquidacion: hasPermission("menu.racimos.liquidacion"),

      laboresMenu: hasPermission("menu.labores"),
      calendarioLabores: hasPermission("menu.labores.calendario"),
      estadosLabores: hasPermission("menu.labores.estados"),

      sanidadVegetalMenu: hasPermission("menu.sanidad_vegetal"),
      sanidadVegetal: hasPermission("menu.sanidad_vegetal.evaluaciones"),
      sanidadGraficos: hasPermission("menu.sanidad_vegetal.graficos"),
      laborEvaluacion: hasPermission("menu.sanidad_vegetal.labores"),
      sanidadAlertas: hasPermission("menu.sanidad_vegetal.alertas"),
      sanidadObjetivos: hasPermission("menu.sanidad_vegetal.objetivos"),
      sanidadAspersiones: hasPermission("menu.sanidad_vegetal.aspersiones"),
      sanidadComprobantesAspersion: hasPermission("menu.sanidad_vegetal.comprobantes_aspersion"),
      sanidadPistas: hasPermission("menu.sanidad_vegetal.pistas"),
      sanidadColaboradores: hasPermission("menu.sanidad_vegetal.colaboradores"),
      sanidadInsumos: hasPermission("menu.sanidad_vegetal.insumos"),

      precipitacionDiaria: hasPermission("menu.precipitacion_diaria"),
      estacionMeteorologica: hasPermission("menu.estacion_meteorologica"),
      produccionSemanal: hasPermission("menu.produccion_semanal"),
      estimaciones: hasPermission("menu.estimaciones"),
      pronostico: hasPermission("menu.pronostico"),
      programacionCorte: hasPermission("menu.programacion_corte"),
      precalibracion: hasPermission("menu.precalibracion"),
      cajaNacional: hasPermission("menu.caja_nacional"),
      cajasNacionales: hasPermission("menu.maestros.cajas_nacionales"),
      cajaMenor: hasPermission("menu.caja_menor"),
      certificaciones: hasPermission("menu.certificaciones"),
      pqr: true,
      cajasMenores: hasPermission("menu.maestros.cajas_menores") || hasPermission("caja_menor.administrar"),
      asistencia: hasPermission("menu.asistencia"),
      colaboradoresMenu: hasPermission("menu.maestros.colaboradores") || hasPermission("menu.asistencia") || hasPermission("capacitacion.gestionar"),
      capacitaciones: hasPermission("capacitacion.gestionar"),
      // Sección Reportes: visible si el usuario tiene acceso a alguno de sus
      // items (Descargas, Detalle Semanal, Gráfico de Embolses o Gráfico de
      // Repiques, cada uno con su propio permiso).
      reportesMenu:
        hasPermission("menu.reportes") ||
        hasPermission("menu.racimos.movimientos_semana") ||
        hasPermission("menu.racimos.reporte_embolses") ||
        hasPermission("menu.racimos.reporte_repiques"),
      reportes: hasPermission("menu.reportes"),

      inventariosMenu: hasPermission("menu.inventarios"),
      equiposMenu:
        hasPermission("menu.inventarios.equipos") ||
        hasPermission("menu.inventarios.planes") ||
        hasPermission("menu.inventarios.programaciones") ||
        hasPermission("menu.inventarios.ordenes"),
      inventariosDashboard: hasPermission("menu.inventarios.dashboard"),
      inventariosArticulos: hasPermission("menu.inventarios.articulos"),
      inventariosCategorias: hasPermission("menu.inventarios.categorias"),
      inventariosUnidades: hasPermission("menu.inventarios.unidades"),
      inventariosAlmacenes: hasPermission("menu.inventarios.almacenes"),
      inventariosPrecintos: hasPermission("inventario.almacenes.precinto_ver") || hasPermission("inventario.almacenes.precinto_registrar"),
      inventariosMotivos: hasPermission("menu.inventarios.motivos"),
      inventariosMovimientos: hasPermission("menu.inventarios.movimientos"),
      inventariosConteos: hasPermission("menu.inventarios.conteos"),
      inventariosMezclas: hasPermission("menu.inventarios.mezclas"),
      inventariosElaboraciones: hasPermission("menu.inventarios.elaboraciones"),
      inventariosProformas: hasPermission("menu.inventarios.proformas"),
      inventariosEquipos: hasPermission("menu.inventarios.equipos"),
      inventariosProveedores: hasPermission("menu.inventarios.proveedores"),
      inventariosPlanes: hasPermission("menu.inventarios.planes"),
      inventariosProgramaciones: hasPermission("menu.inventarios.programaciones"),
      inventariosOrdenes: hasPermission("menu.inventarios.ordenes"),
    });
  }, []);

  const navLinkClass = (active) =>
    // Minimizado: sin relleno lateral y centrado, para que los íconos no se encojan.
    `d-flex align-items-center gap-2 ${collapsed ? "justify-content-center px-0" : "px-3"} py-2 rounded-3 text-decoration-none small ${
      active ? "bg-white bg-opacity-10 text-white fw-medium" : "text-white-50"
    }`;

  const width = collapsed ? "4.25rem" : "16rem";

  // Cada sección visible, con sus items ya filtrados por permiso y
  // ORDENADOS ALFABÉTICAMENTE (localeCompare en español, para que las
  // tildes ordenen bien) — antes salían en el orden fijo en que se habían
  // ido agregando al código, cada vez más difícil de ubicar a simple vista
  // a medida que crecen las opciones.
  // Sección de trabajo elegida al entrar: el menú muestra solo sus módulos (más Maestros y Configuración).
  const [areaKey, setAreaKey] = useState(null);
  useEffect(() => {
    const leer = () => setAreaKey(getArea());
    leer();
    window.addEventListener(EVENTO_AREA, leer);
    return () => window.removeEventListener(EVENTO_AREA, leer);
  }, []);
  const area = areaPorKey(areaKey);

  const query = normalizar(busqueda.trim());
  // Al abrir un resultado de la búsqueda que es de otra sección, se cambia a esa sección (si no, la página
  // queda bajo la sección anterior) y se limpia la búsqueda.
  const irDesdeBusqueda = (navKey) => {
    if (!busqueda) return;
    setBusqueda("");
    if (area && (area.nav.includes(navKey) || NAV_COMUNES.includes(navKey))) return;
    const destino = areasVisibles().find((a) => a.nav.includes(navKey));
    if (destino) setArea(destino.key);
  };
  // Con texto en el buscador se busca en TODOS los menús (de cualquier sección), no solo en los de la sección elegida.
  const buscandoTodo = query.length > 0;
  const secciones = useMemo(() => {
    if (!perms) return [];
    // Configuración solo en la pantalla de secciones (sin sección elegida). Sin sección elegida el menú solo lleva las secciones y Configuración (Mi perfil y Cerrar sesión van en el banner superior).
    const enArea = (entry) => buscandoTodo || (area ? area.nav.includes(entry.key) || (NAV_COMUNES.includes(entry.key) && entry.key !== "configuracion" && !(area.sinMaestros && entry.key === "maestros")) : entry.key === "configuracion");
    // Secciones con `ordenNav`: el menú sigue el orden de area.nav (no el de NAV).
    const enOrden = (lista) =>
      area?.ordenNav && !buscandoTodo ? [...lista].sort((a, b) => (area.nav.indexOf(a.key) + 1 || 999) - (area.nav.indexOf(b.key) + 1 || 999)) : lista;
    return enOrden(NAV.filter(enArea)).map((entry) => {
      if (entry.type === "link") {
        return { ...entry, visible: entry.permKey === null || perms[entry.permKey] };
      }
      // Una sección puede limitar qué maestros se ven (area.maestros); sin eso se ven todos.
      const limite = entry.key === "maestros" && !buscandoTodo ? area?.maestros : null;
      const permitidos = entry.items.filter((item) => perms[item.permKey] && (!limite || limite.includes(item.key)));
      // Las secciones con `ordenFijo` conservan el orden en que están escritas; el resto sale alfabético.
      const items = entry.ordenFijo ? permitidos : permitidos.sort((a, b) => a.label.localeCompare(b.label, "es"));
      return { ...entry, items, visible: perms[entry.permKey] && items.length > 0 };
    }).flatMap((entry) =>
      // En la sección Maestros sus opciones van sueltas en el menú, sin el submenú «Maestros».
      area?.key === "maestros" && entry.key === "maestros" && !buscandoTodo
        ? entry.items.map((item) => ({ ...item, type: "link", visible: entry.visible }))
        : [entry],
    );
  }, [perms, area, buscandoTodo]);

  // Con texto en el buscador: se filtra cada sección a solo los items que
  // matchean (o, si el nombre de la SECCIÓN matchea, se muestran todos sus
  // items ya visibles) y se fuerzan abiertas las que tengan algún
  // resultado — sin esto, buscar "roles" no serviría de nada si "Maestros"
  // estaba plegado.
  const resultados = useMemo(() => {
    // Sin texto de búsqueda igual hay que filtrar por `.visible` — antes se
    // devolvía `secciones` tal cual, sin sacar las entradas sin permiso, y
    // el menú terminaba mostrando TODO (el filtro por permiso solo se
    // aplicaba de rebote cuando había una búsqueda activa).
    if (!query) return secciones.filter((entry) => entry.visible);
    return secciones
      .map((entry) => {
        if (entry.type === "link") {
          return { ...entry, visible: entry.visible && normalizar(entry.label).includes(query) };
        }
        const seccionMatch = normalizar(entry.label).includes(query);
        const items = seccionMatch ? entry.items : entry.items.filter((item) => normalizar(item.label).includes(query));
        return { ...entry, items, visible: entry.visible && items.length > 0 };
      })
      .filter((entry) => entry.visible);
  }, [secciones, query]);

  if (!perms) return esMovil ? null : <aside className="flex-shrink-0" style={{ width, backgroundColor: "var(--brand-900)" }} />;
  const estiloMovil = esMovil
    ? { position: "fixed", left: 0, top: 0, bottom: 0, height: "100dvh", width: "min(18rem, 85vw)", zIndex: 1060, transform: abiertoMovil ? "none" : "translateX(-100%)", transition: "transform .2s ease", boxShadow: abiertoMovil ? "0 0 24px rgba(0,0,0,.35)" : "none" }
    : {};

  const label = (text) => (!collapsed ? text : null);
  const buscando = query.length > 0;

  const toggleSection = (key) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <>
    {esMovil && abiertoMovil && (
      <div onClick={() => setAbiertoMovil(false)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", zIndex: 1055 }} aria-hidden="true" />
    )}
    <aside
      className="d-flex flex-column flex-shrink-0"
      style={{ width, backgroundColor: "var(--brand-900)", transition: "width .15s", height: "100%", position: "sticky", top: 0, ...estiloMovil }}
    >
      <div className={`d-flex align-items-center text-white py-4 ${collapsed ? "justify-content-center px-2" : "justify-content-between px-4"}`}>
        <div className="d-flex align-items-center gap-2">
          <AppLogo size={24} color="#fff" />
          {!collapsed && <span className="fs-5 fw-semibold">{nombreApp}</span>}
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={esMovil ? () => setAbiertoMovil(false) : toggleCollapsed}
            className="btn btn-sm btn-link text-white-50 p-0"
            title={esMovil ? "Cerrar menú" : "Ocultar menú"}
          >
            <FiChevronLeft size={18} />
          </button>
        )}
      </div>
      {collapsed && (
        <button
          type="button"
          onClick={toggleCollapsed}
          className="btn btn-sm btn-link text-white-50 d-flex justify-content-center py-1"
          title="Mostrar menú"
        >
          <FiChevronsRight size={16} />
        </button>
      )}

      {!collapsed && (
        <div className="px-3 mt-1">
          <div className="position-relative">
            <FiSearch
              size={14}
              className="position-absolute text-white-50"
              style={{ top: "50%", left: "0.75rem", transform: "translateY(-50%)" }}
            />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar en el menú..."
              className="sidebar-search-input form-control form-control-sm rounded-3 bg-transparent text-white border-white border-opacity-25"
              style={{ paddingLeft: "2rem", paddingRight: busqueda ? "2rem" : undefined }}
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda("")}
                className="btn btn-sm p-0 border-0 position-absolute text-white-50"
                style={{ top: "50%", right: "0.5rem", transform: "translateY(-50%)" }}
                title="Limpiar búsqueda"
              >
                <FiX size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      <nav className={`flex-grow-1 ${collapsed ? "px-2" : "px-3"} d-flex flex-column gap-1 mt-2 overflow-y-auto sidebar-scroll`}>
        {!area &&
          areasVisibles().filter((a) => !buscando || normalizar(a.label).includes(query)).map((a) => {
            const Icono = ICONO_AREA[a.key];
            return (
              <button
                key={a.key}
                type="button"
                className={`${navLinkClass(false)} border-0 bg-transparent w-100 text-start`}
                title={a.label}
                onClick={() => {
                  setArea(a.key);
                  setAbiertoMovil(false);
                  router.push(conInicio(a) ? "/" : a.entrada || "/");
                }}
              >
                <Icono size={18} />
                {label(a.label)}
              </button>
            );
          })}
        {area && conInicio(area) && (!buscando || normalizar("Dashboard").includes(query)) && (
          <Link href="/" className={navLinkClass(pathname === "/")} title="Dashboard">
            <FiHome size={18} />
            {label("Dashboard")}
          </Link>
        )}

        {resultados.map((entry) => {
          if (entry.type === "link") {
            const Icon = entry.icon;
            return (
              <Link key={entry.key} href={entry.href} onClick={() => irDesdeBusqueda(entry.key)} className={navLinkClass(entry.activoEn ? entry.activoEn.includes(pathname) : esLinkActivo(pathname, entry.href, TOP_LEVEL_LINK_HREFS))} title={entry.label}>
                <Icon size={18} />
                {label(entry.label)}
              </Link>
            );
          }

          const Icon = entry.icon;
          const abierta = buscando || openSections[entry.key];
          const activa = seccionActiva(entry, pathname);

          return (
            <div key={entry.key}>
              <button
                type="button"
                onClick={() => {
                  // Minimizado no hay espacio para el submenú: se expande el menú con esa sección abierta.
                  if (collapsed) {
                    toggleCollapsed();
                    setOpenSections((prev) => ({ ...prev, [entry.key]: true }));
                    return;
                  }
                  toggleSection(entry.key);
                }}
                className={`d-flex align-items-center ${collapsed ? "justify-content-center px-0" : "justify-content-between px-3"} gap-2 py-2 rounded-3 border-0 bg-transparent small w-100 ${
                  activa ? "text-white fw-medium" : "text-white-50"
                }`}
                title={entry.label}
              >
                <span className="d-flex align-items-center gap-2">
                  <Icon size={18} />
                  {label(entry.label)}
                </span>
                {!collapsed && (
                  <FiChevronRight style={{ transform: abierta ? "rotate(90deg)" : "none", transition: "transform .15s" }} />
                )}
              </button>

              {abierta && !collapsed && (
                <div className="ps-4 d-flex flex-column gap-1">
                  {entry.items.map((item) => {
                    const ItemIcon = item.icon;
                    // Más los prefijos excluidos de la sección: "Resumen y stock" (/inventarios) no se marca estando en /inventarios/equipos.
                    const hermanosHrefs = [...entry.items.map((i) => i.href), ...(entry.excluirPrefijos || [])];
                    return (
                      <Link key={item.key} href={item.href} onClick={() => irDesdeBusqueda(entry.key)} className={navLinkClass(esLinkActivo(pathname, item.href, hermanosHrefs))}>
                        <ItemIcon size={16} />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="pb-3 flex-shrink-0" />

      <style jsx>{`
        .sidebar-search-input::placeholder {
          color: rgba(255, 255, 255, 0.6);
        }
        .sidebar-search-input:focus {
          color: #fff;
          background-color: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.5);
          box-shadow: none;
        }
      `}</style>
    </aside>
    </>
  );
}
