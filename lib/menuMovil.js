"use client";

// Menú lateral en el celular: se abre como panel encima de la página (botón ☰ del banner) y se cierra al navegar.
import { useEffect, useState } from "react";

export const EVENTO_MENU_MOVIL = "corbana-menu-movil";
const CONSULTA = "(max-width: 767.98px)";

export function abrirMenuMovil(abierto = true) {
  window.dispatchEvent(new CustomEvent(EVENTO_MENU_MOVIL, { detail: abierto }));
}

// true en pantallas angostas (celular).
export function useEsMovil() {
  const [movil, setMovil] = useState(() => typeof window !== "undefined" && window.matchMedia(CONSULTA).matches);
  useEffect(() => {
    const mq = window.matchMedia(CONSULTA);
    const cambio = () => setMovil(mq.matches);
    mq.addEventListener("change", cambio);
    return () => mq.removeEventListener("change", cambio);
  }, []);
  return movil;
}
