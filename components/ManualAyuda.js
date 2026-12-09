"use client";

// Piezas compartidas de la ayuda: el manual (lib/manual.json, generado con scripts/manual/generar.py), la búsqueda de la
// página actual y el contenido del modal con los PDF (manual de la sección y manual completo).
import { FiBookOpen, FiDownload } from "react-icons/fi";

let cache = null;
// El manual se carga solo al abrir una ayuda, para no pesar en cada página.
export async function cargarManual() {
  if (!cache) cache = (await import("@/lib/manual.json")).default;
  return cache;
}

// La ruta coincide con la del manual; los segmentos [uuid] valen cualquier valor.
export function buscarPagina(manual, ruta) {
  const partes = String(ruta || "/").replace(/\/+$/, "").split("/");
  for (const m of manual.modulos) {
    for (const p of m.paginas) {
      const patron = p.ruta.replace(/\/+$/, "").split("/");
      if (patron.length === partes.length && patron.every((s, i) => s === partes[i] || /^\[.+\]$/.test(s))) {
        return { ...p, modulo: m.modulo, pdfModulo: m.pdf };
      }
    }
  }
  return null;
}

export function Secciones({ secciones }) {
  return secciones.map((s, i) => (
    <div key={i} className={i < secciones.length - 1 ? "mb-3" : ""}>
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

// Ayuda de una página del manual. `respaldo`: secciones propias de la página si no está en el manual.
export function ContenidoAyuda({ manual, pagina, respaldo, extra, pdfModulo }) {
  // Manual de la sección: el de la página, o el de `pdfModulo` (página del manual) cuando se muestra la ayuda propia.
  const seccion = pagina || pdfModulo;
  return (
    <div className="small fw-normal text-body">
      {pagina ? (
        <>
          <p className="text-secondary mb-1">
            {pagina.modulo} → {pagina.titulo}
          </p>
          {pagina.resumen && <p className="mb-3">{pagina.resumen}</p>}
          <Secciones secciones={pagina.secciones} />
        </>
      ) : respaldo ? (
        <Secciones secciones={respaldo} />
      ) : (
        <p className="text-secondary">Esta página todavía no tiene ayuda propia. Consulta el manual completo.</p>
      )}
      {manual && (
        <div className="d-flex flex-wrap gap-2 border-top pt-3 mt-3">
          {seccion?.pdfModulo && (
            <a href={seccion.pdfModulo} target="_blank" rel="noopener" className="btn btn-sm btn-brand d-flex align-items-center gap-2">
              <FiBookOpen /> Manual de {seccion.modulo} (PDF)
            </a>
          )}
          <a href={manual.pdf} target="_blank" rel="noopener" className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-2">
            <FiDownload /> Manual completo (PDF)
          </a>
          {extra}
        </div>
      )}
    </div>
  );
}
