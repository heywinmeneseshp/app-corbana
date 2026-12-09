"use client";

// Ícono "i" junto al título de un módulo: abre la ayuda de la página desde el manual (lib/manual.json), con los botones
// del manual de la sección y el completo en PDF. `secciones` ([{ titulo, texto?, items? }]) solo se usa si la página
// no está en el manual.
import { useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { FiInfo } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import { buscarPagina, cargarManual, ContenidoAyuda } from "@/components/ManualAyuda";

export default function InfoModulo({ titulo, secciones }) {
  const ruta = usePathname();
  const [manual, setManual] = useState(null);
  const [abierto, setAbierto] = useState(false);

  const abrir = async () => {
    setAbierto(true);
    try {
      setManual(await cargarManual());
    } catch {
      // Sin manual se muestran las secciones propias.
    }
  };

  const encontrada = manual ? buscarPagina(manual, ruta) : null;
  // El texto del manual reemplaza al propio solo cuando salió de esta misma ayuda (deCodigo); los «i» de pestañas o
  // gráficos internos conservan su explicación y suman los PDF de la sección.
  const pagina = encontrada && (encontrada.deCodigo || !secciones) ? encontrada : null;

  return (
    <>
      <button
        type="button"
        className="btn btn-link p-0 ms-2 text-secondary d-inline-flex align-middle"
        onClick={abrir}
        aria-label="¿Cómo funciona?"
        title="¿Cómo funciona?"
      >
        <FiInfo size={16} />
      </button>
      {abierto &&
        createPortal(
          <ModalShell title={titulo} onClose={() => setAbierto(false)} size="lg">
            <ContenidoAyuda manual={manual} pagina={pagina} respaldo={secciones} pdfModulo={encontrada} />
          </ModalShell>,
          document.body,
        )}
    </>
  );
}
