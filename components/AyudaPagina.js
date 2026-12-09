"use client";

// Botón de información (i) fijo abajo a la derecha en todas las páginas: abre la ayuda de la página actual
// (lib/manual.json, generado con scripts/manual/generar.py), las novedades y el enlace al manual completo en PDF.
import { useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { FiDownload, FiInfo, FiStar } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";

// La ruta de la página coincide con la del manual; los segmentos [uuid] valen cualquier valor.
function buscarPagina(manual, ruta) {
  const partes = ruta.replace(/\/+$/, "").split("/");
  for (const m of manual.modulos) {
    for (const p of m.paginas) {
      const patron = p.ruta.replace(/\/+$/, "").split("/");
      if (patron.length === partes.length && patron.every((s, i) => s === partes[i] || /^\[.+\]$/.test(s))) return { modulo: m.modulo, ...p };
    }
  }
  return null;
}

function Secciones({ secciones }) {
  return secciones.map((s, i) => (
    <div key={i} className="mb-3">
      {s.titulo && <p className="fw-semibold mb-1">{s.titulo}</p>}
      {s.texto && <p className="text-secondary mb-1">{s.texto}</p>}
      {s.items && (
        <ul className="text-secondary ps-3 mb-0">
          {s.items.map((it, j) => (
            <li key={j}>{it}</li>
          ))}
        </ul>
      )}
    </div>
  ));
}

export default function AyudaPagina() {
  const ruta = usePathname() || "/";
  const [manual, setManual] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [verNovedades, setVerNovedades] = useState(false);

  const abrir = async () => {
    // El manual se carga solo al abrir la ayuda, para no pesar en cada página.
    if (!manual) setManual((await import("@/lib/manual.json")).default);
    setVerNovedades(false);
    setAbierto(true);
  };

  const pagina = manual ? buscarPagina(manual, ruta) : null;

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
            <div className="small fw-normal text-body">
              {verNovedades ? (
                <Secciones secciones={manual.novedades.secciones} />
              ) : pagina ? (
                <>
                  <p className="text-secondary mb-1">
                    {pagina.modulo} → {pagina.titulo}
                  </p>
                  {pagina.resumen && <p className="mb-3">{pagina.resumen}</p>}
                  <Secciones secciones={pagina.secciones} />
                </>
              ) : (
                <p className="text-secondary">Esta página todavía no tiene ayuda propia. Consulta el manual completo.</p>
              )}
              <div className="d-flex flex-wrap gap-2 border-top pt-3">
                <a href={manual.pdf} target="_blank" rel="noopener" className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-2">
                  <FiDownload /> Manual completo (PDF)
                </a>
                <button type="button" className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-2" onClick={() => setVerNovedades((v) => !v)}>
                  <FiStar /> {verNovedades ? "Volver a la ayuda" : "Novedades"}
                </button>
              </div>
            </div>
          </ModalShell>,
          document.body,
        )}
    </>
  );
}
