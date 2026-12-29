// Secciones de trabajo de la web: al entrar se elige una y el menú lateral muestra solo sus módulos
// (Maestros y Configuración se ven en todas). La elección vale para la sesión del navegador; al abrir la app de nuevo se vuelve a preguntar.
import { esAdminSinSimular, getCurrentUser, hasPermission } from "@/lib/auth";
import { paginasPermitidas, permisosMenu } from "@/lib/navegacion";

export const AREAS = [
  { key: "sanidad", label: "Sanidad Vegetal", descripcion: "Evaluaciones, aspersiones, mezclas, alertas, precipitación e informe ICA", color: "#15803d", maestros: ["fincas", "calendario", "estadioSigatoka", "zonas", "sanidadPistas"], nav: ["sanidadMonitoreo", "sanidadAspersionesMenu", "sanidadInformeIca", "sanidadColaboradores", "estacionMeteorologica"], entrada: "/sanidad-vegetal/evaluaciones" },
  { key: "inventarios", label: "Inventarios y Equipos", descripcion: "Artículos, stock, almacenes, conteos, equipos y mantenimiento", color: "#0369a1", nav: ["inventarios", "invAlmacenes", "equipos", "invCatalogo"], sinMaestros: true, entrada: "/inventarios" },
  {
    key: "fincas",
    label: "Fincas",
    descripcion: "Racimos, labores, producción, estimaciones y precalibración",
    color: "#a16207",
    // Orden del menú de la sección (se respeta tal cual).
    nav: ["racimos", "cajaNacional", "precalibracion", "estimaciones", "produccionSemanal", "labores", "estacionMeteorologica", "reportesResumenSemanal", "reportesProduccion", "reportesDescargas"],
    ordenNav: true,
    sinMaestros: true,
  },
  { key: "comercializadora", label: "Comercializadora", descripcion: "Proyección y programación de corte", color: "#7c3aed", nav: ["pronostico", "programacionCorte", "estacionMeteorologica", "reportesProduccion"] },
  { key: "rrhh", label: "Gestión de personal", descripcion: "Colaboradores, capacitaciones y asistencia", color: "#c2410c", nav: ["rrhhColaboradores", "rrhhCapacitaciones", "rrhhAsistencia"], entrada: "/maestros/colaboradores", sinMaestros: true },
  // La ven todos los usuarios: cualquiera reporta un incidente o envía una PQRS.
  { key: "atencion", label: "Incidentes y PQR", descripcion: "Incidentes y accidentes, peticiones, quejas, reclamos y sugerencias", color: "#b45309", nav: ["incidentes", "pqr"], entrada: "/incidentes", sinMaestros: true },
  { key: "reportes", label: "Reportes", descripcion: "Producción y gráficos de sanidad vegetal", color: "#be123c", nav: ["reportesProduccion", "reportesSanidad"], entrada: "/reportes/detalle-semanal", sinMaestros: true },
  { key: "certificaciones", label: "Certificaciones y auditorías", descripcion: "Certificados por finca, auditorías con lista de chequeo y hallazgos", color: "#0e7490", nav: ["certificaciones"], entrada: "/certificaciones", sinMaestros: true, permiso: "menu.certificaciones" },
  // Solo la ve quien tiene una caja menor asignada (permiso virtual que agrega la API) o quien las administra.
  { key: "cajaMenor", label: "Caja menor", descripcion: "Gastos, soportes, legalizaciones y saldo de tu caja menor", color: "#0f766e", nav: ["cajaMenor", "cajasMenores", "conceptosGasto"], entrada: "/caja-menor", sinMaestros: true, permiso: "menu.caja_menor" },
  // La ve el rol Administrador; otro usuario, solo si tiene maestros que no salen en ninguna de sus secciones.
  { key: "maestros", label: "Maestros", descripcion: "Fincas, usuarios, roles, calendario y demás datos base", color: "#475569", nav: ["maestros"], entrada: "/maestros/fincas", soloAdmin: true },
];

// Maestros (claves de opciones) que muestra el menú dentro de una sección.
const maestrosDe = (a, claves) => (a.key === "maestros" ? claves : a.sinMaestros ? [] : claves.filter((k) => !a.maestros || a.maestros.includes(k)));

// Secciones que puede elegir el usuario actual: solo las que tienen algún módulo que pueda abrir. Un módulo repetido en varias secciones
// (Estación meteorológica, reportes de producción) solo cuenta para la sección donde es el principal (el primero de `nav`); si no lo es en ninguna, sale en la primera que lo trae.
export function areasVisibles() {
  const perms = permisosMenu();
  const abre = (k) => paginasPermitidas(k, perms).length > 0;
  const posibles = AREAS.filter((a) => !a.soloAdmin && (!a.permiso || hasPermission(a.permiso)));
  const veces = (k) => posibles.filter((a) => a.nav.includes(k)).length;
  const elegidas = new Set(posibles.filter((a) => a.nav.some((k, i) => (i === 0 || veces(k) === 1) && abre(k))));
  for (const a of posibles) {
    if (a.nav.some((k) => abre(k) && ![...elegidas].some((e) => e.nav.includes(k)))) elegidas.add(a);
  }
  const maestros = paginasPermitidas("maestros", perms).map((i) => i.key);
  const alcanzables = new Set([...elegidas].flatMap((a) => maestrosDe(a, maestros)));
  const verMaestros = esAdminSinSimular() || maestros.some((k) => !alcanzables.has(k));
  return AREAS.filter((a) => elegidas.has(a) || (a.soloAdmin && verMaestros));
}

// Página a la que entra una sección: su `entrada` si el usuario puede abrirla; si no, la primera que sí pueda.
export function entradaDe(area) {
  const perms = permisosMenu();
  const hrefs = (area?.nav || []).flatMap((k) => paginasPermitidas(k, perms)).map((p) => p.href);
  return hrefs.includes(area?.entrada) ? area.entrada : hrefs[0] || area?.entrada || "/";
}

// El tablero de Inicio solo se muestra en estas secciones; las demás entran a `entrada`.
export const AREAS_CON_INICIO = ["fincas", "comercializadora"];
export const conInicio = (area) => !area || AREAS_CON_INICIO.includes(area.key);

// Siempre visibles, en cualquier sección.
export const NAV_COMUNES = ["maestros", "configuracion"];

const clave = () => `corbana_area_${getCurrentUser()?.uuid || ""}`;
export const EVENTO_AREA = "corbana-area";

export function getArea() {
  if (typeof window === "undefined") return null;
  // Una sección que ya no existe (p. ej. Clima) o que el usuario no puede ver cuenta como no elegida.
  const key = sessionStorage.getItem(clave());
  return key && areasVisibles().some((a) => a.key === key) ? key : null;
}

export function setArea(key) {
  sessionStorage.setItem(clave(), key);
  localStorage.setItem(`${clave()}_ultima`, key);
  window.dispatchEvent(new CustomEvent(EVENTO_AREA, { detail: key }));
}

// Elige la sección sin avisar al resto (se usa al montar, cuando se entra directo a una página).
export function fijarArea(key) {
  sessionStorage.setItem(clave(), key);
}

export function getUltimaArea() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(`${clave()}_ultima`) || null;
}

export function pedirArea() {
  sessionStorage.removeItem(clave());
  window.dispatchEvent(new CustomEvent(EVENTO_AREA, { detail: null }));
}

export const areaPorKey = (key) => AREAS.find((a) => a.key === key) || null;
