"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import PrecipitacionDiariaModal from "@/components/PrecipitacionDiariaModal";
import AreaLoteModal from "@/components/AreaLoteModal";
import PreviewRolBanner from "@/components/PreviewRolBanner";
import EvaluacionesPorRevisar from "@/components/EvaluacionesPorRevisar";
import AyudaPagina from "@/components/AyudaPagina";
import SelectorArea from "@/components/SelectorArea";
import BarraSeccion from "@/components/BarraSeccion";
import AvisoCampoInvalido from "@/components/AvisoCampoInvalido";
import AvisoSinConexion from "@/components/AvisoSinConexion";
import TablasMovil from "@/components/TablasMovil";
import CambioPasswordObligatorio from "@/components/CambioPasswordObligatorio";

export default function AppLayout({ children }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  // Avisos al abrir, uno tras otro (lluvia → hectáreas → evaluaciones por revisar): null = cargando, true = abierto, false = nada.
  const [lluvia, setLluvia] = useState(null);
  const [areas, setAreas] = useState(null);

  useEffect(() => {
    if (!localStorage.getItem("corbana_user")) {
      // Guarda la página pedida (p. ej. el enlace de un correo) para volver a ella después de iniciar sesión.
      try {
        sessionStorage.setItem("corbana_volver_a", window.location.pathname + window.location.search);
      } catch {}
      router.replace("/login");
      return;
    }
    setReady(true);
  }, [router]);

  if (!ready) return null;

  // Alto fijo (no "min-vh-100") a propósito: así el div raíz tiene una
  // altura real y no una que dependa del contenido, que es lo que hacía
  // que el Sidebar (con height: 100%, relativo a esta fila) se quedara
  // corto — .min-h-0 de Bootstrap no existe en la versión instalada acá,
  // así que ese min-height nunca se aplicaba. Con altura real en cada
  // nivel, "main" es el único que scrollea (overflowY auto), Sidebar y el
  // banner quedan fijos arriba sin necesidad de position:sticky.
  return (
    <div className="d-flex flex-column" style={{ height: "100dvh" }}>
      <PreviewRolBanner />
      <div className="d-flex" style={{ flex: "1 1 auto", minHeight: 0 }}>
        <Sidebar />
        <div className="flex-grow-1 min-w-0 d-flex flex-column" style={{ minHeight: 0, minWidth: 0 }}>
          <BarraSeccion />
          <AvisoSinConexion />
          <main
            className="flex-grow-1 min-w-0"
            style={{ backgroundColor: "var(--brand-50)", overflowX: "hidden", overflowY: "auto", minHeight: 0, padding: "8px 8px 0" }}
          >
            <SelectorArea>{children}</SelectorArea>
          </main>
        </div>
      </div>
      <PrecipitacionDiariaModal onEstado={setLluvia} />
      <AreaLoteModal bloqueado={lluvia !== false} onEstado={setAreas} />
      <EvaluacionesPorRevisar bloqueado={lluvia !== false || areas !== false} />
      <AyudaPagina />
      <TablasMovil />
      <CambioPasswordObligatorio />
      <AvisoCampoInvalido />
    </div>
  );
}
