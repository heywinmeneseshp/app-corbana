"use client";

import { useEffect } from "react";

// Registra el service worker de la PWA (solo en producción, para no interferir con la recarga en desarrollo).
export default function RegistrarPwa() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
