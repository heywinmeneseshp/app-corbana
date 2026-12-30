"use client";

// Cuando el navegador no deja enviar un formulario porque un campo no es válido (vacío obligatorio, más decimales de los
// permitidos, fuera de rango…), su aviso sale pequeño junto al campo y en formularios largos no se ve: parece que el botón no
// hace nada. Aquí se muestra un aviso visible con el nombre del campo y el motivo, y se lleva la vista al campo.
import { useEffect, useState } from "react";

function etiquetaDe(el) {
  if (el.id) {
    const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (l?.textContent.trim()) return l.textContent.trim();
  }
  const envolvente = el.closest("label");
  if (envolvente?.textContent.trim()) return envolvente.textContent.trim();
  // Patrón habitual: <div><label>Nombre</label><input/></div>
  let nodo = el;
  for (let i = 0; i < 4 && nodo; i += 1) {
    const l = nodo.parentElement?.querySelector(":scope > label, :scope > .form-label");
    if (l?.textContent.trim()) return l.textContent.trim();
    nodo = nodo.parentElement;
  }
  return el.getAttribute("aria-label") || el.placeholder || el.name || "Un campo";
}

export default function AvisoCampoInvalido() {
  const [aviso, setAviso] = useState(null);

  useEffect(() => {
    let mostrado = 0;
    const alInvalido = (e) => {
      const el = e.target;
      // Un aviso por intento de envío (el evento llega por cada campo inválido): se muestra el primero.
      if (Date.now() - mostrado < 500) return;
      mostrado = Date.now();
      const nombre = etiquetaDe(el).replace(/\s*\*\s*$/, "");
      setAviso({ nombre, motivo: el.validationMessage || "El valor no es válido.", t: Date.now() });
      try {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch {}
    };
    document.addEventListener("invalid", alInvalido, true);
    return () => document.removeEventListener("invalid", alInvalido, true);
  }, []);

  useEffect(() => {
    if (!aviso) return undefined;
    const id = setTimeout(() => setAviso(null), 8000);
    return () => clearTimeout(id);
  }, [aviso]);

  if (!aviso) return null;
  return (
    <div
      role="alert"
      className="position-fixed start-50 translate-middle-x shadow rounded-3 px-3 py-2 small d-flex align-items-start gap-2"
      style={{ top: 16, zIndex: 3000, background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", maxWidth: "min(560px, 94vw)" }}
    >
      <div>
        <strong>No se puede guardar: revisa «{aviso.nombre}».</strong>
        <div>{aviso.motivo}</div>
      </div>
      <button type="button" className="btn btn-link btn-sm p-0 ms-2 text-danger text-decoration-none" aria-label="Cerrar" onClick={() => setAviso(null)}>
        ✕
      </button>
    </div>
  );
}
