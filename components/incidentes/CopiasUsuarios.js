"use client";

import { useState } from "react";
import { FiX } from "react-icons/fi";

const etiqueta = (u) => (u.usuario ? `${u.nombre} (${u.usuario})` : u.nombre);

// Usuarios en copia: al escribir se sugieren; al elegir uno se agrega como etiqueta y el campo se limpia.
// `actuales`: los ya guardados, para mostrar su nombre aunque estén inactivos.
export default function CopiasUsuarios({ usuarios, actuales, value, onChange }) {
  const [texto, setTexto] = useState("");
  const disponibles = usuarios.filter((u) => !value.includes(u.uuid));
  const nombreDe = (uuid) => [...usuarios, ...actuales].find((u) => u.uuid === uuid)?.nombre || "Usuario";

  function agregar(t) {
    const buscado = t.trim().toLowerCase();
    const u = disponibles.find((x) => etiqueta(x).toLowerCase() === buscado);
    if (!u) return false;
    onChange([...value, u.uuid]);
    setTexto("");
    return true;
  }

  return (
    <>
      <label className="form-label small fw-medium mb-1" htmlFor="inc-copias">En copia</label>
      <input
        id="inc-copias"
        className="form-control form-control-sm"
        list="inc-usuarios"
        autoComplete="off"
        placeholder="Escribe el nombre de un usuario y elígelo"
        value={texto}
        onChange={(e) => agregar(e.target.value) || setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault(); // Enter no envía el reporte: agrega la única coincidencia
          const t = texto.trim().toLowerCase();
          const hallados = t ? disponibles.filter((u) => etiqueta(u).toLowerCase().includes(t)) : [];
          if (hallados.length === 1) agregar(etiqueta(hallados[0]));
        }}
        onBlur={() => setTexto("")}
      />
      <datalist id="inc-usuarios">
        {disponibles.map((u) => <option key={u.uuid} value={etiqueta(u)} />)}
      </datalist>
      {value.length > 0 && (
        <div className="d-flex flex-wrap gap-1 mt-1">
          {value.map((uuid) => (
            <span key={uuid} className="badge rounded-1 fw-normal d-inline-flex align-items-center gap-1" style={{ background: "#166534", color: "#fff" }}>
              {nombreDe(uuid)}
              <button type="button" className="btn btn-link btn-sm p-0 text-white lh-1" aria-label={`Quitar ${nombreDe(uuid)}`} onClick={() => onChange(value.filter((x) => x !== uuid))}><FiX /></button>
            </span>
          ))}
        </div>
      )}
      <div className="form-text mt-0">Podrán ver este incidente y les llega un aviso en la campana y por correo.</div>
    </>
  );
}
