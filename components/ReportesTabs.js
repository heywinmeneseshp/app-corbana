"use client";

// Botones para saltar entre las vistas del menú Reportes sin volver al
// sidebar — cada página de Reportes (Detalle Semanal, Gráfico de Embolses,
// ...) monta esto arriba del título para que el usuario cambie de una a
// otra directamente. Solo muestra los botones para los que el usuario
// tiene permiso.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiBarChart2, FiTrendingUp, FiPackage, FiActivity, FiCheckCircle, FiMaximize, FiThermometer } from "react-icons/fi";
import { GiCancel } from "react-icons/gi";
import { hasPermission } from "@/lib/auth";
import { getArea } from "@/lib/areas";

const TABS = [
  { href: "/reportes/detalle-semanal", label: "Saldo y Movimientos", icon: FiBarChart2, permCode: "menu.racimos.movimientos_semana" },
  { href: "/reportes/grafico-embolses", label: "Gráfico de Embolses", icon: FiTrendingUp, permCode: "menu.racimos.reporte_embolses" },
  { href: "/reportes/grafico-repiques", label: "Gráfico de Repiques", icon: GiCancel, permCode: "menu.racimos.reporte_repiques" },
  { href: "/reportes/cajas-producidas", label: "Cajas Producidas", icon: FiPackage, permCode: "menu.reportes" },
  { href: "/reportes/ratio", label: "Ratio", icon: FiActivity, permCode: "menu.reportes" },
  { href: "/reportes/aprovechamiento", label: "Aprovechamiento", icon: FiCheckCircle, permCode: "menu.reportes" },
  { href: "/reportes/hectareas", label: "Hectáreas", icon: FiMaximize, permCode: "menu.reportes" },
  { href: "/reportes/uc-embolse", label: "UC por embolse", icon: FiThermometer, permCode: "menu.reportes" },
];

export default function ReportesTabs() {
  const pathname = usePathname();
  // Las vistas de Producción son opciones del submenú Producción en todas las secciones (Fincas y Reportes): sin pestañas.
  if (getArea() !== "con-pestanas") return null; // ninguna sección usa ya las pestañas
  const visibles = TABS.filter((t) => hasPermission(t.permCode));
  if (visibles.length < 2) return null;

  // Control segmentado: fondo gris suave, todas del mismo ancho; la activa en blanco con texto verde y sombra (se distingue
  // del hover, que solo tiñe de verde claro). Con scroll horizontal si no caben.
  return (
    <nav className="reportes-tabs mt-2 mb-3" aria-label="Vistas de reportes">
      {visibles.map((t) => {
        const activo = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`reportes-tab ${activo ? "activo" : ""}`}
            aria-current={activo ? "page" : undefined}
            title={t.label}
          >
            <t.icon size={14} className="flex-shrink-0" />
            <span>{t.label}</span>
          </Link>
        );
      })}
      <style jsx global>{`
        .reportes-tabs {
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: 1fr;
          gap: 4px;
          padding: 3px;
          background: #e6eee8;
          border-radius: 8px;
          overflow-x: auto;
          scrollbar-width: thin;
        }
        .reportes-tab {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 6px;
          font-size: 0.8125rem;
          color: #4b6354;
          font-weight: 500;
          white-space: nowrap;
          text-decoration: none;
          transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
        }
        .reportes-tab:hover {
          background: rgba(255, 255, 255, 0.55);
          color: #166534;
        }
        .reportes-tab.activo {
          background: #fff;
          color: #166534;
          font-weight: 700;
          box-shadow: 0 1px 2px rgba(20, 83, 45, 0.18);
        }
        .reportes-tab:focus-visible {
          outline: 2px solid #16a34a;
          outline-offset: 1px;
        }
      `}</style>
    </nav>
  );
}
