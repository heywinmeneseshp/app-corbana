"use client";

// Pantalla de inicio: elige la sección con la que vas a trabajar. El menú lateral muestra solo sus módulos.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { paginasPermitidas, permisosMenu } from "@/lib/navegacion";
import { areasVisibles, EVENTO_AREA, areaPorKey, conInicio, entradaDe, getArea, getUltimaArea, setArea, fijarArea } from "@/lib/areas";

const TEMA = { sanidad: "green", inventarios: "blue", fincas: "green", comercializadora: "green", rrhh: "teal", clima: "amber", reportes: "blue", maestros: "slate", cajaMenor: "teal", certificaciones: "blue", atencion: "amber" };

const ICONOS = {
  atencion: (
    <>
      <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
      <path d="M12 7v3.5" />
      <path d="M12 13.5h.01" />
    </>
  ),
  certificaciones: (
    <>
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </>
  ),
  cajaMenor: (
    <>
      <line x1="12" y1="2" x2="12" y2="22" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </>
  ),
  sanidad: (
    <>
      <path d="M12 3C7.5 8.2 5 11.7 5 15a7 7 0 0 0 14 0c0-3.3-2.5-6.8-7-12Z" />
      <path d="M12 18a3 3 0 0 0 3-3" />
      <circle cx="17.5" cy="17.5" r="3.2" />
      <path d="m19.9 19.9 1.6 1.6" />
    </>
  ),
  inventarios: (
    <>
      <path d="M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z" />
      <path d="m4.5 7.2 7.5 4.2 7.5-4.2" />
      <path d="M12 11.4V21" />
    </>
  ),
  fincas: (
    <>
      <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20V6.5Z" />
      <path d="M9 4v13.5" />
      <path d="M15 6.5V20" />
    </>
  ),
  comercializadora: (
    <>
      <path d="M3 14h18l-2.5 4.5H5.5L3 14Z" />
      <path d="M6 14V9h12v5" />
      <path d="M9 9V6h5v3" />
      <path d="M2 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    </>
  ),
  rrhh: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="17" cy="9.5" r="2.3" />
      <path d="M15.5 19a4.2 4.2 0 0 1 5-3.5" />
    </>
  ),
  clima: (
    <>
      <circle cx="16.5" cy="7.5" r="3" />
      <path d="M16.5 3v1" />
      <path d="M21 7.5h-1" />
      <path d="M19.7 4.3l-.7.7" />
      <path d="M8.5 19h8.5a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0-3.5 4.4A5.1 5.1 0 0 0 8.5 19Z" />
    </>
  ),
  maestros: (
    <>
      <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
      <path d="M5 5.5v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
      <path d="M5 11.5v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
    </>
  ),
  reportes: (
    <>
      <path d="M4 20h16" />
      <path d="M7 16v-5" />
      <path d="M12 16V7" />
      <path d="M17 16v-8" />
    </>
  ),
};

const GRAFICOS = {
  atencion: (
    <>
      <rect x="18" y="26" width="62" height="24" rx="6" fill="currentColor" opacity="0.14" />
      <rect x="50" y="56" width="66" height="24" rx="6" fill="currentColor" opacity="0.26" />
      <path d="M28 38 H66 M60 68 H104" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
    </>
  ),
  maestros: (
    <>
      <rect x="20" y="30" width="96" height="12" rx="3" fill="currentColor" opacity="0.12" />
      <rect x="20" y="48" width="96" height="12" rx="3" fill="currentColor" opacity="0.2" />
      <rect x="20" y="66" width="96" height="12" rx="3" fill="currentColor" opacity="0.28" />
      <circle cx="30" cy="36" r="2.5" fill="currentColor" opacity="0.4" />
      <circle cx="30" cy="54" r="2.5" fill="currentColor" opacity="0.4" />
      <circle cx="30" cy="72" r="2.5" fill="currentColor" opacity="0.4" />
    </>
  ),
  sanidad: (
    <>
      <path d="M0 72 Q22 60 40 64 T78 44 T130 30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.28" />
      <path d="M0 82 Q30 74 52 76 T92 60 T130 48" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.16" />
      <circle cx="40" cy="64" r="3" fill="currentColor" opacity="0.35" />
      <circle cx="78" cy="44" r="3" fill="currentColor" opacity="0.35" />
      <circle cx="112" cy="33" r="3" fill="currentColor" opacity="0.35" />
    </>
  ),
  inventarios: (
    <>
      <rect x="14" y="52" width="12" height="30" rx="2" fill="currentColor" opacity="0.16" />
      <rect x="34" y="40" width="12" height="42" rx="2" fill="currentColor" opacity="0.22" />
      <rect x="54" y="28" width="12" height="54" rx="2" fill="currentColor" opacity="0.28" />
      <rect x="74" y="46" width="12" height="36" rx="2" fill="currentColor" opacity="0.22" />
      <rect x="94" y="20" width="12" height="62" rx="2" fill="currentColor" opacity="0.34" />
      <path d="M12 76 H116" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
    </>
  ),
  fincas: (
    <>
      <path d="M0 70 L34 54 L64 62 L98 44 L130 52" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.28" />
      <path d="M0 70 L34 54 L64 62 L98 44 L130 52 V90 H0 Z" fill="currentColor" opacity="0.08" />
      <path d="M34 54 V90 M64 62 V90 M98 44 V90" stroke="currentColor" strokeWidth="1.6" opacity="0.18" />
      <circle cx="64" cy="62" r="3" fill="currentColor" opacity="0.35" />
    </>
  ),
  comercializadora: (
    <>
      <path d="M0 78 L26 68 L52 58 L78 40 L104 30 L130 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.3" />
      <path d="M0 78 L26 68 L52 58 L78 40 L104 30 L130 16 V90 H0 Z" fill="currentColor" opacity="0.07" />
      <path d="M104 30 L130 16" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" opacity="0.4" />
      <circle cx="78" cy="40" r="3" fill="currentColor" opacity="0.35" />
    </>
  ),
  rrhh: (
    <>
      <circle cx="70" cy="52" r="28" stroke="currentColor" strokeWidth="8" opacity="0.12" />
      <circle cx="70" cy="52" r="28" stroke="currentColor" strokeWidth="8" opacity="0.3" strokeDasharray="105 176" strokeLinecap="round" transform="rotate(-90 70 52)" />
      <circle cx="70" cy="52" r="12" fill="currentColor" opacity="0.1" />
    </>
  ),
  clima: (
    <>
      <path d="M8 30 C24 30 24 58 40 58 C56 58 56 42 72 42 C88 42 88 66 104 66 C116 66 122 52 130 52" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.28" />
      <path d="M20 78 L24 66 M40 80 L44 68 M60 78 L64 66 M80 80 L84 68 M100 78 L104 66" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.32" />
    </>
  ),
  reportes: (
    <>
      <path d="M0 74 L30 60 L56 66 L86 40 L130 28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
      <rect x="20" y="64" width="10" height="20" rx="2" fill="currentColor" opacity="0.16" />
      <rect x="50" y="56" width="10" height="28" rx="2" fill="currentColor" opacity="0.22" />
      <rect x="80" y="46" width="10" height="38" rx="2" fill="currentColor" opacity="0.28" />
      <rect x="110" y="36" width="10" height="48" rx="2" fill="currentColor" opacity="0.34" />
    </>
  ),
};

const CSS = `
/* Las filas se reparten el alto disponible (align-content: stretch) para que las tarjetas llenen la pantalla. */
.sa-cont { container-type: inline-size; }
.sa-grid { width: 100%; max-width: 1800px; margin: 0 auto; flex: 1 1 auto; min-height: 0; display: flex; flex-wrap: wrap; justify-content: center; align-content: stretch; gap: 20px; }
.sa-grid > .sa-card { flex: 0 0 calc((100% - 40px) / 3 - .1px); }
/* Según el ancho libre (sin el menú) caben más tarjetas por fila; --c4 y --c5 dependen de cuántas secciones hay, para que las filas queden parejas. */
@container (min-width: 1040px) { .sa-grid > .sa-card { flex-basis: calc((100% - (var(--c4) - 1) * 20px) / var(--c4) - .1px); } }
@container (min-width: 1300px) { .sa-grid > .sa-card { flex-basis: calc((100% - (var(--c5) - 1) * 20px) / var(--c5) - .1px); } }
.sa-card { --ac: #16a34a; --ac2: #4ade80; --acbg: rgba(22,163,74,.09); position: relative; background: #fff; border: 1px solid #e5e7eb; border-radius: 8px;
  box-shadow: 0 2px 6px rgba(15,23,42,.06); padding: 28px 22px 24px; min-height: 150px; display: flex; flex-direction: column; align-items: flex-start;
  text-align: left; cursor: pointer; overflow: hidden; width: 100%;
  transition: transform .25s cubic-bezier(.22,1,.36,1), box-shadow .25s cubic-bezier(.22,1,.36,1), border-color .25s ease; }
.sa-card.t-blue { --ac: #0284c7; --ac2: #38bdf8; --acbg: rgba(2,132,199,.09); }
.sa-card.t-teal { --ac: #0d9488; --ac2: #2dd4bf; --acbg: rgba(13,148,136,.09); }
.sa-card.t-slate { --ac: #475569; --ac2: #94a3b8; --acbg: rgba(71,85,105,.1); }
.sa-card.t-amber { --ac: #d97706; --ac2: #fbbf24; --acbg: rgba(217,119,6,.11); }
.sa-card::before { content: ""; position: absolute; top: 0; left: 0; width: 100%; height: 3px; transform: scaleX(0); transform-origin: left;
  transition: transform .3s cubic-bezier(.22,1,.36,1); z-index: 3; background: linear-gradient(90deg, var(--ac), var(--ac2)); }
.sa-card:hover::before { transform: scaleX(1); }
.sa-card:hover { transform: translateY(-6px); box-shadow: 0 16px 32px rgba(15,23,42,.16); }
.sa-card:focus-visible { outline: 2px solid var(--ac); outline-offset: 2px; }
.sa-graf { position: absolute; right: -8px; bottom: -6px; width: 130px; height: 90px; pointer-events: none; opacity: .85; color: var(--ac);
  transition: transform .35s cubic-bezier(.22,1,.36,1), opacity .35s ease; transform-origin: bottom right; }
.sa-card:hover .sa-graf { transform: scale(1.06); opacity: 1; }
.sa-badge { position: absolute; top: 12px; left: 22px; color: #16a34a; font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em;
  padding: 2px 0; border-bottom: 2px solid #16a34a; line-height: 1.2; z-index: 4; }
.sa-icon { position: absolute; top: 18px; right: 20px; width: 50px; height: 50px; display: flex; align-items: center; justify-content: center; border-radius: 12px;
  background: var(--acbg); color: var(--ac); transition: transform .28s cubic-bezier(.22,1,.36,1); z-index: 4; }
.sa-icon svg { width: 26px; height: 26px; }
.sa-card:hover .sa-icon { transform: scale(1.12) rotate(-4deg); }
.sa-title { font-size: 16px; font-weight: 700; color: #111827; margin: auto 0 7px; line-height: 1.3; letter-spacing: -.01em; padding-right: 64px; position: relative; z-index: 2; }
.sa-desc { font-size: 13px; color: #6b7280; line-height: 1.5; margin: 0; position: relative; z-index: 2; padding-right: 60px; transition: color .2s ease; }
.sa-card:hover .sa-desc { color: #4b5563; }
@media (prefers-reduced-motion: reduce) { .sa-card, .sa-card::before, .sa-icon, .sa-graf, .sa-desc { transition: none; } .sa-card:hover { transform: none; } }
@media (max-width: 960px) { .sa-grid > .sa-card { flex-basis: calc((100% - 20px) / 2); } }
/* Celular: dos columnas compactas, alto natural (se hace scroll vertical si no caben), sin la descripción. */
@media (max-width: 620px) {
  .sa-grid { gap: 10px; align-content: flex-start; flex: 0 0 auto; }
  .sa-grid > .sa-card { flex-basis: calc((100% - 10px) / 2); }
  .sa-card { min-height: 112px; padding: 12px 12px 12px; }
  .sa-card:hover { transform: none; }
  .sa-icon { top: 10px; right: auto; left: 12px; width: 38px; height: 38px; border-radius: 8px; }
  .sa-icon svg { width: 20px; height: 20px; }
  .sa-badge { top: 10px; left: auto; right: 10px; font-size: 9px; }
  .sa-title { font-size: 14px; padding-right: 0; margin: auto 0 0; }
  .sa-desc { display: none; }
  .sa-graf { width: 90px; height: 62px; opacity: .5; }
}
`;

// Se muestra dentro de la app (con el menú lateral), en lugar de la página, mientras no se haya elegido sección.
// Sección de una página (al entrar directo por un enlace o al abrir una notificación desde la pantalla de inicio).
function areaDeRuta(pathname) {
  const seg = pathname.split("/")[1];
  if (!seg) return null;
  const visibles = areasVisibles();
  return (
    visibles.find((x) => x.entrada && x.entrada.split("/")[1] === seg) ||
    visibles.find((x) => x.nav.some((k) => paginasPermitidas(k, permisosMenu()).some((p) => p.href === pathname))) ||
    visibles.find((x) => x.key === getUltimaArea()) ||
    visibles[0] ||
    null
  );
}

export default function SelectorArea({ children = null }) {
  const router = useRouter();
  const pathname = usePathname();
  // El layout solo pinta en el cliente, así que se puede leer sessionStorage al iniciar.
  const [abierto, setAbierto] = useState(() => {
    if (getArea()) return false;
    // Si se entra directo a una página (p. ej. el enlace de un correo), se elige sola la sección de esa página.
    const a = areaDeRuta(window.location.pathname);
    if (a) {
      fijarArea(a.key);
      return false;
    }
    return true;
  });

  // Estando en la pantalla de elegir sección, si se navega a otra página (p. ej. al tocar una notificación de la campana),
  // se elige sola la sección de esa página y se muestra la página (antes la URL cambiaba pero seguía viéndose el selector).
  useEffect(() => {
    if (!abierto || pathname === "/") return;
    const a = areaDeRuta(pathname);
    if (a) setArea(a.key);
  }, [abierto, pathname]);
  const [ultima, setUltima] = useState(() => getUltimaArea());

  useEffect(() => {
    const revisar = () => {
      setAbierto(!getArea());
      setUltima(getUltimaArea());
    };
    window.addEventListener(EVENTO_AREA, revisar);
    return () => window.removeEventListener(EVENTO_AREA, revisar);
  }, []);

  if (!abierto) return children ?? null;
  const secciones = areasVisibles();
  // Sin ninguna sección no hay qué elegir: las páginas comunes (perfil, PQRS) se abren igual.
  if (secciones.length === 0 && pathname !== "/") return children ?? null;
  // Dos filas parejas en pantalla ancha: entre 3 y 5 tarjetas por fila.
  const columnas = secciones.length === 4 ? 4 : Math.min(5, Math.max(3, Math.ceil(secciones.length / 2)));
  const elegir = (key) => {
    setArea(key);
    const area = areaPorKey(key);
    router.push(conInicio(area) ? "/" : entradaDe(area));
  };

  return (
    <div className="d-flex flex-column" style={{ background: "#f4f6f5", height: "100%", overflowY: "auto" }}>
      <style>{CSS}</style>
      <div className="sa-cont px-2 py-3 px-md-4 py-md-4 flex-grow-1 d-flex flex-column" style={{ minHeight: 0 }}>
        <div className="sa-grid" style={{ "--c4": Math.min(columnas, 4), "--c5": columnas }} aria-label="Secciones del sistema">
          {secciones.length === 0 && (
            <p className="text-secondary text-center w-100 my-auto">Todavía no tienes módulos asignados. Pídele a un administrador que te dé acceso.</p>
          )}
          {secciones.map((a) => (
            <button key={a.key} type="button" className={`sa-card t-${TEMA[a.key] || "green"}`} onClick={() => elegir(a.key)} aria-label={`Abrir la sección ${a.label}`}>
              {ultima === a.key && <span className="sa-badge">Última usada</span>}
              <span className="sa-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  {ICONOS[a.key]}
                </svg>
              </span>
              <svg className="sa-graf" viewBox="0 0 130 90" fill="none" aria-hidden="true">
                {GRAFICOS[a.key]}
              </svg>
              <span className="sa-title">{a.label}</span>
              <span className="sa-desc">{a.descripcion}</span>
            </button>
          ))}
        </div>
        {secciones.length > 0 && (
          <p className="text-center small mt-3 mb-0" style={{ color: "#64748b" }}>
            Solo ves las secciones en las que tienes módulos. Puedes cambiar de sección desde el menú.
          </p>
        )}
      </div>
    </div>
  );
}
