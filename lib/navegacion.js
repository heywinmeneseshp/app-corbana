// Menú de la web y los permisos que abren cada opción. Lo usan el menú lateral y las secciones del inicio (lib/areas.js).
import { FiDollarSign, FiAward, FiCheckCircle, FiMaximize, FiThermometer, FiLayers, FiUploadCloud, FiSend, FiBarChart2, FiTrendingUp, FiActivity, FiUsers, FiShield, FiCalendar, FiList, FiMessageSquare, FiCloudRain, FiWind, FiFolder, FiCheckSquare, FiClipboard, FiMap, FiMapPin, FiPackage, FiAlertTriangle, FiDroplet, FiFileText, FiSettings, FiShare2, FiSmartphone, FiDatabase, FiBox, FiImage, FiTruck, FiTarget, FiDownload, FiUserCheck, FiBookOpen, FiTag, FiLock, FiShuffle } from "react-icons/fi";
import { GiFarmTractor, GiBananaBunch, GiCancel, GiScissors, GiFruitBowl, GiWeightScale } from "react-icons/gi";
import { hasPermission } from "@/lib/auth";
import { esAdministrador } from "@/lib/laborEstados";

// Estructura del menú como datos, no JSX repetido — permite ordenar los
// submenús alfabéticamente y filtrarlos por el buscador con la misma lógica
// en vez de cuatro bloques de render casi idénticos. El orden de las
// SECCIONES de nivel 1 (Maestros, Racimos, ...) se respeta tal cual está acá
// (no se ordena solo); lo que pidió el usuario es que los ITEMS DENTRO de
// cada sección salgan alfabéticos, ya que van creciendo con el tiempo.
export const NAV = [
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
  // PQR e incidentes: todos los usuarios los ven en todas las secciones (ver NAV_COMUNES).
  {
    type: "section",
    key: "pqrIncidentes",
    label: "Centro de atención",
    icon: FiMessageSquare,
    permKey: "pqr",
    pathPrefixes: ["/pqr", "/incidentes"],
    items: [
      { key: "incidentes", label: "Incidentes y accidentes", icon: FiAlertTriangle, permKey: "incidentes", href: "/incidentes" },
      { key: "pqr", label: "PQR", icon: FiMessageSquare, permKey: "pqr", href: "/pqr" },
    ],
  },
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

// Permisos del usuario actual por opción del menú (`permKey` de NAV).
export function permisosMenu() {
  return {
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
    incidentes: true,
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
  };
}

// Páginas de un módulo del menú que el usuario puede abrir (vacío = no tiene acceso).
export function paginasPermitidas(navKey, perms) {
  const entry = NAV.find((e) => e.key === navKey);
  if (!entry || !(entry.permKey === null || perms[entry.permKey])) return [];
  return entry.type === "link" ? [entry] : entry.items.filter((i) => perms[i.permKey]);
}
