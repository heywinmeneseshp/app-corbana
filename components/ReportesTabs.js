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
  // En la sección Reportes estas vistas son opciones del submenú Producción; en las demás (Fincas) van como pestañas.
  if (getArea() === "reportes") return null;
  const visibles = TABS.filter((t) => hasPermission(t.permCode));
  if (visibles.length < 2) return null;

  // Pestañas con subrayado: la activa en verde; las demás en gris que se resalta al pasar el mouse.
  return (
    <div className="reportes-tabs mb-2" style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "1fr", boxShadow: "inset 0 -1px 0 #e2e8f0", gap: 0, overflowX: "auto", overflowY: "hidden", scrollbarWidth: "thin" }}>
      {visibles.map((t) => {
        const activo = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`reportes-tab d-flex align-items-center justify-content-center gap-1 px-2 py-1 small text-nowrap text-decoration-none ${activo ? "activo" : ""}`}
            aria-current={activo ? "page" : undefined}
          >
            <t.icon size={13} /> {t.label}
          </Link>
        );
      })}
      <style jsx global>{`
        .reportes-tab {
          color: #64748b;
          border-bottom: 2px solid transparent;
          transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
        }
        /* Centradas; con margen automático (y no justify-content) para que, si no caben, el scroll no corte las primeras. */
        a.reportes-tab:first-of-type {
          margin-left: auto;
        }
        a.reportes-tab:last-of-type {
          margin-right: auto;
        }
        .reportes-tab:hover {
          color: #fff;
          background: #166534;
        }
        .reportes-tab.activo {
          color: #fff;
          background: #166534;
          font-weight: 600;
          border-bottom-color: #166534;
        }
      `}</style>
    </div>
  );
}
