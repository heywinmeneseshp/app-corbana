"use client";

// Pantalla de inicio: elige la sección con la que vas a trabajar. El menú lateral muestra solo sus módulos.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiDroplet, FiPackage, FiMap, FiTruck, FiBarChart2, FiCloud, FiUsers } from "react-icons/fi";
import { AREAS, EVENTO_AREA, areaPorKey, conInicio, getArea, getUltimaArea, setArea } from "@/lib/areas";
import { getCurrentUser } from "@/lib/auth";
import { useMarca } from "@/lib/marca";

const ICONOS = { sanidad: FiDroplet, inventarios: FiPackage, fincas: FiMap, comercializadora: FiTruck, clima: FiCloud, rrhh: FiUsers, reportes: FiBarChart2 };

// Se muestra dentro de la app (con el menú lateral), en lugar de la página, mientras no se haya elegido sección.
export default function SelectorArea({ children = null }) {
  const router = useRouter();
  const { nombreApp } = useMarca();
  // El layout solo pinta en el cliente, así que se puede leer sessionStorage al iniciar.
  const [abierto, setAbierto] = useState(() => !getArea());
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
  const usuario = getCurrentUser();
  const elegir = (key) => {
    setArea(key);
    const area = areaPorKey(key);
    router.push(conInicio(area) ? "/" : area.entrada || "/");
  };

  return (
    <div style={{ background: "#f8fafc", minHeight: "100%" }}>
      <div className="d-flex align-items-center px-4 text-white fw-semibold" style={{ background: "#166534", height: 60, fontSize: "1.1rem", position: "sticky", top: 0, zIndex: 5 }}>
        {nombreApp} · Secciones
      </div>
      <div className="mx-auto px-3 py-5" style={{ maxWidth: 1120 }}>
        <div className="text-center mb-5">
          <div className="fw-bold mb-2" style={{ color: "#166534", letterSpacing: "0.3em", fontSize: "0.8rem" }}>
            BANARICA S.A.
          </div>
          <h1 className="fw-bold mb-2" style={{ fontSize: "2.4rem", color: "#0f172a" }}>
            {nombreApp}
          </h1>
          <p className="mb-0" style={{ color: "#475569" }}>
            {usuario?.nombre ? `Hola, ${usuario.nombre}. ` : ""}Selecciona la sección con la que deseas trabajar
          </p>
        </div>
        <div className="row g-4 justify-content-center">
          {AREAS.map((a) => {
            const Icono = ICONOS[a.key];
            return (
              <div key={a.key} className="col-12 col-md-6 col-xl-4">
                <button
                  type="button"
                  onClick={() => elegir(a.key)}
                  className="w-100 h-100 bg-white text-center d-flex flex-column align-items-center position-relative"
                  style={{ border: "1px solid #166534", borderRadius: 14, padding: "2.25rem 1.5rem", cursor: "pointer", transition: "box-shadow .15s, transform .15s" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = "0 8px 24px rgba(22,101,52,0.15)";
                    e.currentTarget.style.transform = "translateY(-2px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = "none";
                    e.currentTarget.style.transform = "none";
                  }}
                >
                  {ultima === a.key && (
                    <span className="badge position-absolute" style={{ top: 12, right: 12, background: "#e7f0ea", color: "#166534", fontWeight: 500 }}>
                      Última usada
                    </span>
                  )}
                  <span className="d-inline-flex align-items-center justify-content-center rounded-circle mb-4" style={{ width: 80, height: 80, background: "#e7f0ea", color: "#166534" }}>
                    <Icono size={32} />
                  </span>
                  <span className="d-block fw-bold mb-3" style={{ fontSize: "1.2rem", color: "#0f172a" }}>
                    {a.label}
                  </span>
                  <span className="d-block" style={{ color: "#64748b", fontSize: "0.95rem" }}>
                    {a.descripcion}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        <p className="text-center small mt-5 mb-0" style={{ color: "#64748b" }}>
          Maestros y Configuración están disponibles en todas las secciones. Puedes cambiar de sección desde el menú.
        </p>
      </div>
    </div>
  );
}
