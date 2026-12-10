"use client";

// Franja que avisa cuando el equipo está sin internet: se ven los datos guardados y no se puede guardar.
import { useEffect, useState } from "react";
import { FiWifiOff } from "react-icons/fi";

export default function AvisoSinConexion() {
  const [enLinea, setEnLinea] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  if (enLinea) return null;
  return (
    <div className="d-flex align-items-center justify-content-center gap-2 px-3 py-1 small flex-shrink-0" style={{ background: "#fef3c7", color: "#92400e" }} role="status">
      <FiWifiOff /> Sin conexión: estás viendo los últimos datos guardados. Para guardar cambios necesitas internet.
    </div>
  );
}
