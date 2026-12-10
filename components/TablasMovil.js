"use client";

// Celular: convierte las tablas de la página en tarjetas (una por fila) sin tocar cada pantalla. A cada celda le pone como
// título el encabezado de su columna (data-label) y marca la tabla con data-tarjetas; el estilo está en globals.css.
// Se salta: tablas con la clase «no-tarjetas» (o dentro de un elemento con esa clase), sin encabezado, con encabezado de
// varias filas, de 2 columnas o menos, o de más de 12 columnas (matrices). Las celdas que ya traen data-label (pantallas ajustadas a mano) se respetan.
import { useEffect } from "react";
import { useEsMovil } from "@/lib/menuMovil";

function columnas(tabla) {
  const filas = tabla.tHead?.rows;
  if (!filas || filas.length !== 1) return null;
  const titulos = [];
  for (const th of filas[0].cells) {
    const texto = th.textContent.replace(/\s+/g, " ").trim();
    for (let i = 0; i < (th.colSpan || 1); i++) titulos.push(texto);
  }
  return titulos.length > 2 ? titulos : null;
}

function preparar(tabla) {
  if (tabla.closest(".no-tarjetas")) return;
  const titulos = columnas(tabla);
  if (!titulos) return;
  // Matrices anchas (p. ej. semanas × productos): se dejan como tabla con desplazamiento lateral, salvo que se ajustaran a mano.
  if (titulos.length > 12 && !tabla.classList.contains("tabla-tarjetas-movil")) return;
  tabla.setAttribute("data-tarjetas", "");
  for (const cuerpo of tabla.tBodies) {
    for (const fila of cuerpo.rows) {
      let col = 0;
      const celdas = [...fila.cells];
      // Filas de mensaje («Cargando…», «Sin datos») o de detalle desplegado: quedan a todo el ancho.
      if (celdas.length === 1 && (celdas[0].colSpan || 1) > 1) continue;
      celdas.forEach((td, i) => {
        const titulo = titulos[col] ?? "";
        col += td.colSpan || 1;
        if (td.hasAttribute("data-label")) return;
        const esUltima = i === celdas.length - 1;
        if (esUltima && (!titulo || /^acci/i.test(titulo))) {
          td.setAttribute("data-label", "");
          td.setAttribute("data-acciones-fila", "");
          return;
        }
        td.setAttribute("data-label", titulo);
      });
    }
  }
}

export default function TablasMovil() {
  const esMovil = useEsMovil();
  useEffect(() => {
    if (!esMovil) return undefined;
    const raiz = document.querySelector("main");
    if (!raiz) return undefined;
    let pendiente = null;
    const recorrer = () => {
      pendiente = null;
      raiz.querySelectorAll("table").forEach(preparar);
      document.querySelectorAll(".modal-shell table").forEach(preparar);
    };
    const programar = () => {
      if (!pendiente) pendiente = setTimeout(recorrer, 120);
    };
    recorrer();
    const obs = new MutationObserver(programar);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => {
      obs.disconnect();
      if (pendiente) clearTimeout(pendiente);
    };
  }, [esMovil]);
  return null;
}
