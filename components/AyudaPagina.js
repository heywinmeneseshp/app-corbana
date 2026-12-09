"use client";

// Botón de información (i) fijo abajo a la derecha en todas las páginas: abre la ayuda de la página actual (lib/manual.json),
// las novedades y los PDF del manual (de la sección y completo).
import { useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { FiInfo, FiStar } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { buscarPagina, cargarManual, ContenidoAyuda, Secciones } from "@/components/ManualAyuda";

export default function AyudaPagina() {
  const ruta = usePathname() || "/";
  const [manual, setManual] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [verNovedades, setVerNovedades] = useState(false);

  const abrir = async () => {
    setManual(await cargarManual());
    setVerNovedades(false);
    setAbierto(true);
  };

  const pagina = manual ? buscarPagina(manual, ruta) : null;
  const botonNovedades = (
    <button type="button" className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-2" onClick={() => setVerNovedades((v) => !v)}>
      <FiStar /> {verNovedades ? "Volver a la ayuda" : "Novedades"}
    </button>
  );

  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-light border shadow-sm rounded-circle d-flex align-items-center justify-content-center text-secondary"
        style={{ position: "fixed", right: 16, bottom: 16, width: 36, height: 36, zIndex: 1040, opacity: 0.9 }}
        onClick={abrir}
        aria-label="Ayuda de esta página"
        title="¿Cómo se usa esta página?"
      >
        <FiInfo size={18} />
      </button>
      {abierto &&
        manual &&
        createPortal(
          <ModalShell
            title={verNovedades ? `Novedades — ${manual.novedades.fecha}` : pagina ? pagina.titulo : "Ayuda"}
            onClose={() => setAbierto(false)}
            size="lg"
          >
            {verNovedades ? (
              <div className="small fw-normal text-body">
                <Secciones secciones={manual.novedades.secciones} />
                <div className="d-flex flex-wrap gap-2 border-top pt-3 mt-3">{botonNovedades}</div>
              </div>
            ) : (
              <ContenidoAyuda manual={manual} pagina={pagina} extra={botonNovedades} />
            )}
          </ModalShell>,
          document.body,
        )}
    </>
  );
}
