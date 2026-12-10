"use client";

// Pantalla de inicio: elige la sección con la que vas a trabajar. El menú lateral muestra solo sus módulos.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiDroplet, FiPackage, FiMap, FiTruck, FiBarChart2, FiCloud, FiUsers } from "react-icons/fi";
import { AREAS, EVENTO_AREA, areaPorKey, conInicio, getArea, getUltimaArea, setArea } from "@/lib/areas";
import { getCurrentUser } from "@/lib/auth";
import { useMarca } from "@/lib/marca";
import AppLogo from "@/components/AppLogo";

const ICONOS = { sanidad: FiDroplet, inventarios: FiPackage, fincas: FiMap, comercializadora: FiTruck, clima: FiCloud, rrhh: FiUsers, reportes: FiBarChart2 };

export default function SelectorArea() {
  const router = useRouter();
  const { nombreApp } = useMarca();
  const [abierto, setAbierto] = useState(false);
  const [ultima, setUltima] = useState(null);

  useEffect(() => {
    const revisar = () => {
      setAbierto(!getArea());
      setUltima(getUltimaArea());
    };
    revisar();
    window.addEventListener(EVENTO_AREA, revisar);
    return () => window.removeEventListener(EVENTO_AREA, revisar);
  }, []);

  if (!abierto) return null;
  const usuario = getCurrentUser();
  const elegir = (key) => {
    setArea(key);
    const area = areaPorKey(key);
    router.push(conInicio(area) ? "/" : area.entrada || "/");
  };

  return (
    <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3" style={{ zIndex: 2000, background: "var(--brand-50, #f0f7f2)", overflowY: "auto" }}>
      <div style={{ maxWidth: 980, width: "100%" }}>
        <div className="text-center mb-4">
          <div className="d-inline-flex align-items-center gap-2 mb-2" style={{ color: "var(--brand-900, #14532d)" }}>
            <AppLogo size={34} color="currentColor" />
            <span className="fs-3 fw-bold">{nombreApp}</span>
          </div>
          <h1 className="h4 fw-semibold mb-1">Hola{usuario?.nombre ? `, ${usuario.nombre}` : ""}. ¿Con qué sección vas a trabajar?</h1>
          <p className="text-secondary small mb-0">El menú mostrará solo los módulos de esa sección. Puedes cambiarla cuando quieras desde el menú.</p>
        </div>
        <div className="row g-3 justify-content-center">
          {AREAS.map((a) => {
            const Icono = ICONOS[a.key];
            return (
              <div key={a.key} className="col-12 col-sm-6 col-lg-4">
                <button
                  type="button"
                  onClick={() => elegir(a.key)}
                  className="card border-0 shadow-sm rounded-4 w-100 h-100 text-start p-4 position-relative"
                  style={{ cursor: "pointer", borderTop: `4px solid ${a.color}`, transition: "transform .12s, box-shadow .12s" }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-3px)")}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = "none")}
                >
                  {ultima === a.key && <span className="badge bg-light text-secondary border position-absolute" style={{ top: 12, right: 12, fontWeight: 500 }}>Última usada</span>}
                  <span className="d-inline-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 48, height: 48, background: `${a.color}1a`, color: a.color }}>
                    <Icono size={24} />
                  </span>
                  <span className="d-block fw-semibold fs-5 text-dark">{a.label}</span>
                  <span className="d-block small text-secondary mt-1">{a.descripcion}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
