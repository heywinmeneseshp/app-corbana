"use client";

// Aviso de «Sin conexión a internet». No basta con navigator.onLine (puede decir que hay red con un wifi sin internet, y al
// abrir la PWA sin señal la página sale del equipo): además se prueba el servidor al abrir, cada 30 s y al volver la red.
import { useEffect, useState } from "react";
import { FiWifiOff } from "react-icons/fi";
import { API_URL } from "@/lib/api";

const URL_SALUD = `${API_URL.replace(/\/api\/v1\/?$/, "")}/health`;

async function hayInternet() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  try {
    const res = await fetch(`${URL_SALUD}?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    return res.ok;
  } catch {
    return false;
  }
}

export default function AvisoSinConexion() {
  const [enLinea, setEnLinea] = useState(true);
  useEffect(() => {
    let vivo = true;
    const revisar = () => hayInternet().then((ok) => vivo && setEnLinea(ok));
    const off = () => setEnLinea(false);
    revisar();
    const id = setInterval(revisar, 30000);
    window.addEventListener("online", revisar);
    window.addEventListener("offline", off);
    return () => {
      vivo = false;
      clearInterval(id);
      window.removeEventListener("online", revisar);
      window.removeEventListener("offline", off);
    };
  }, []);
  if (enLinea) return null;
  return (
    <div className="d-flex align-items-center justify-content-center gap-2 px-3 py-2 small flex-shrink-0 fw-medium" style={{ background: "#fef3c7", color: "#92400e" }} role="alert">
      <FiWifiOff className="flex-shrink-0" />
      <span>No tienes conexión a internet. Estás viendo los últimos datos guardados; para guardar cambios necesitas internet.</span>
    </div>
  );
}
