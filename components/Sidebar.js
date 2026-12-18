"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FiDollarSign, FiAward, FiCloud, FiHome, FiBarChart2, FiChevronRight, FiChevronLeft, FiChevronsRight, FiUsers, FiMap, FiPackage, FiDroplet, FiSearch, FiX, FiDatabase } from "react-icons/fi";
import { GiCargoShip } from "react-icons/gi";
import { useMarca } from "@/lib/marca";
import AppLogo from "@/components/AppLogo";
import { EVENTO_MENU_MOVIL, useEsMovil } from "@/lib/menuMovil";
import { areasVisibles, EVENTO_AREA, NAV_COMUNES, areaPorKey, conInicio, entradaDe, getArea, pedirArea, setArea } from "@/lib/areas";
import { NAV, permisosMenu } from "@/lib/navegacion";

const ICONO_AREA = { sanidad: FiDroplet, inventarios: FiPackage, fincas: FiMap, comercializadora: GiCargoShip, rrhh: FiUsers, clima: FiCloud, reportes: FiBarChart2, maestros: FiDatabase, cajaMenor: FiDollarSign, certificaciones: FiAward };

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
    setPerms(permisosMenu());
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
    const enArea = (entry) => buscandoTodo || (area ? area.nav.includes(entry.key) || (NAV_COMUNES.includes(entry.key) && entry.key !== "configuracion" && !(area.sinMaestros && entry.key === "maestros")) : entry.key === "configuracion" || (["pqr", "incidentes"].includes(entry.key) && areasVisibles().length === 0));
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
                  router.push(conInicio(a) ? "/" : entradaDe(a));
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
