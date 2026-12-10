"use client";

// Al pulsar una notificación se navega a `ruta?abrir=<uuid>`; la página destino abre ese elemento. Si ya estaba en esa página
// (Next no la vuelve a montar) se avisa con un evento.
import { useEffect, useRef } from "react";

const EVENTO = "banarica:abrir-notificacion";

export function avisarAbrir(uuid) {
  if (uuid) setTimeout(() => window.dispatchEvent(new CustomEvent(EVENTO, { detail: uuid })), 300);
}

export function useAbrirDesdeNotificacion(abrir) {
  const fn = useRef(abrir);
  useEffect(() => {
    fn.current = abrir;
  });
  useEffect(() => {
    let ultimo = null;
    const ejecutar = (uuid) => {
      if (!uuid || uuid === ultimo) return;
      ultimo = uuid;
      fn.current(uuid);
      // Se limpia ?abrir= de la URL para que recargar no lo vuelva a abrir.
      const url = new URL(window.location.href);
      url.searchParams.delete("abrir");
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
      setTimeout(() => (ultimo = null), 1000);
    };
    ejecutar(new URLSearchParams(window.location.search).get("abrir"));
    const oir = (e) => ejecutar(e.detail);
    window.addEventListener(EVENTO, oir);
    return () => window.removeEventListener(EVENTO, oir);
  }, []);
}
