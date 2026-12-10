"use client";

// Banner superior de la app: a la izquierda la sección elegida (con «Cambiar») o, en la pantalla de secciones, el
// saludo; a la derecha Mi perfil y Cerrar sesión.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiLogOut, FiMenu, FiRepeat, FiUser } from "react-icons/fi";
import { abrirMenuMovil, useEsMovil } from "@/lib/menuMovil";
import { EVENTO_AREA, areaPorKey, getArea, pedirArea } from "@/lib/areas";
import { clearSession, getCurrentUser } from "@/lib/auth";
import CampanaNotificaciones from "@/components/CampanaNotificaciones";

const BOTON = "btn btn-sm d-inline-flex align-items-center gap-1 text-white border-0";
const FONDO_BOTON = { background: "rgba(255,255,255,0.12)" };
// Solo el ícono, sin fondo de botón.
const ICONO = "d-inline-flex align-items-center p-0 text-white text-decoration-none opacity-75 icono-barra";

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
  const esMovil = useEsMovil();
  const salir = () => {
    clearSession();
    router.push("/login");
  };
  return (
    <div className={`d-flex align-items-center justify-content-between gap-2 text-white flex-shrink-0 ${esMovil ? "px-2" : "px-4 gap-3"}`} style={{ background: "#166534", height: 52 }}>
      {esMovil && (
        <button type="button" className={`${ICONO} bg-transparent border-0 opacity-100 flex-shrink-0`} onClick={() => abrirMenuMovil(true)} title="Menú" aria-label="Abrir menú">
          <FiMenu size={22} />
        </button>
      )}
      {area ? (
        <div className="d-flex align-items-center gap-2 flex-grow-1" style={{ minWidth: 0 }}>
          {!esMovil && <span className="small text-white-50">Sección</span>}
          <span className="fw-semibold text-truncate">{area.label}</span>
          <button type="button" onClick={pedirArea} className={`${BOTON} ${esMovil ? "" : "ms-2"} flex-shrink-0`} style={FONDO_BOTON} title="Cambiar de sección">
            <FiRepeat size={14} /> {!esMovil && "Cambiar"}
          </button>
        </div>
      ) : (
        <span className="flex-grow-1 text-truncate" style={{ fontSize: esMovil ? "0.8rem" : "0.9rem", opacity: 0.95, minWidth: 0 }}>
          {usuario?.nombre && (
            <>
              Hola, <strong>{usuario.nombre}</strong>.{" "}
            </>
          )}
          Selecciona la sección con la que deseas trabajar
        </span>
      )}
      <div className="d-flex align-items-center gap-3 flex-shrink-0" style={{ lineHeight: 1 }}>
        <CampanaNotificaciones />
        <Link href="/profile" className={`${ICONO} gap-2`} title="Mi perfil">
          <FiUser size={19} />
          {usuario?.nombre && !esMovil && <span style={{ fontSize: "0.88rem" }}>{[usuario.nombre, usuario.apellido].filter(Boolean).join(" ")}</span>}
        </Link>
        <button type="button" onClick={salir} className={`${ICONO} bg-transparent border-0`} title="Cerrar sesión" aria-label="Cerrar sesión">
          <FiLogOut size={19} />
        </button>
      </div>
      <style jsx>{`
        :global(.icono-barra:hover) {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
}
