"use client";

// Banner superior de la app: a la izquierda la sección elegida (con «Cambiar») o, en la pantalla de secciones, el
// saludo; a la derecha Mi perfil y Cerrar sesión.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiLogOut, FiRepeat, FiUser } from "react-icons/fi";
import { EVENTO_AREA, areaPorKey, getArea, pedirArea } from "@/lib/areas";
import { clearSession, getCurrentUser } from "@/lib/auth";

const BOTON = "btn btn-sm d-inline-flex align-items-center gap-1 text-white border-0";
const FONDO_BOTON = { background: "rgba(255,255,255,0.12)" };

export default function BarraSeccion() {
  const router = useRouter();
  // El layout solo pinta en el cliente: se puede leer sessionStorage al iniciar.
  const [areaKey, setAreaKey] = useState(() => getArea());
  useEffect(() => {
    const leer = () => setAreaKey(getArea());
    window.addEventListener(EVENTO_AREA, leer);
    return () => window.removeEventListener(EVENTO_AREA, leer);
  }, []);
  const area = areaPorKey(areaKey);
  const usuario = getCurrentUser();
  const salir = () => {
    clearSession();
    router.push("/login");
  };
  return (
    <div className="d-flex align-items-center justify-content-between gap-3 px-4 text-white flex-shrink-0" style={{ background: "#166534", height: 52 }}>
      {area ? (
        <div className="d-flex align-items-center gap-2">
          <span className="small text-white-50">Sección</span>
          <span className="fw-semibold">{area.label}</span>
          <button type="button" onClick={pedirArea} className={`${BOTON} ms-2`} style={FONDO_BOTON} title="Cambiar de sección">
            <FiRepeat size={14} /> Cambiar
          </button>
        </div>
      ) : (
        <span style={{ fontSize: "0.9rem", opacity: 0.95 }}>
          {usuario?.nombre && (
            <>
              Hola, <strong>{usuario.nombre}</strong>.{" "}
            </>
          )}
          Selecciona la sección con la que deseas trabajar
        </span>
      )}
      <div className="d-flex align-items-center gap-2 flex-shrink-0">
        <Link href="/profile" className={`${BOTON} text-decoration-none`} style={FONDO_BOTON} title="Mi perfil">
          <FiUser size={14} /> Mi perfil
        </Link>
        <button type="button" onClick={salir} className={BOTON} style={FONDO_BOTON} title="Cerrar sesión">
          <FiLogOut size={14} /> Cerrar sesión
        </button>
      </div>
    </div>
  );
}
