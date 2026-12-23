"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";

/**
 * Selector de "chips" con autocompletar: muestra solo lo ya asignado como
 * pastillas removibles, y un input que sugiere lo disponible para agregar.
 * No llama a ninguna API — el padre decide qué hacer con `onChange` y
 * cuándo persistir (normalmente con un botón "Guardar" aparte).
 *
 * `items` / `selected`: arreglos de { uuid, label, sublabel? }.
 */
// `compact`: input pequeño y etiquetas finas, en el mismo recuadro (para formularios densos).
// `boton`: texto de un botón para agregar (se busca, se elige de la lista y se agrega con el botón o Enter).
// `sinChips`: no muestra los seleccionados (el padre los pinta donde quiera).
export default function TagPicker({ items, selected, onChange, placeholder, compact = false, boton = "", sinChips = false }) {
  const [pendiente, setPendiente] = useState(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [dropdownRect, setDropdownRect] = useState(null);
  const inputRef = useRef(null);

  const updateDropdownRect = () => {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setDropdownRect({ top: r.bottom + 4, left: r.left, width: r.width });
  };

  const selectedUuids = useMemo(() => new Set(selected.map((s) => s.uuid)), [selected]);

  const suggestions = useMemo(() => {
    const disponibles = items.filter((item) => !selectedUuids.has(item.uuid));
    const q = query.trim().toLowerCase();
    if (!q) return disponibles.slice(0, 50);
    return disponibles
      .filter((item) => item.label.toLowerCase().includes(q) || item.sublabel?.toLowerCase().includes(q))
      .slice(0, 8);
  }, [items, selectedUuids, query]);

  const addItem = (item) => {
    if (boton) {
      // Con botón: elegir de la lista solo deja el nombre listo; se agrega con el botón.
      setPendiente(item);
      setQuery(item.label);
      setFocused(false);
      return;
    }
    onChange([...selected, item]);
    setQuery("");
    setFocused(false);
  };

  const agregarPendiente = () => {
    const q = query.trim().toLowerCase();
    const item = pendiente && pendiente.label === query ? pendiente : suggestions.find((x) => x.label.toLowerCase() === q) || (q && suggestions.length === 1 ? suggestions[0] : null);
    if (!item || selectedUuids.has(item.uuid)) return;
    onChange([...selected, item]);
    setPendiente(null);
    setQuery("");
  };

  const removeItem = (uuid) => {
    onChange(selected.filter((s) => s.uuid !== uuid));
  };

  return (
    <div>
      <div className={`position-relative ${compact ? "mb-1" : "mb-2"} ${boton ? "d-flex gap-1" : ""}`}>
        <input
          ref={inputRef}
          type="text"
          className={compact ? "form-control form-control-sm rounded-3" : "form-control rounded-3"}
          placeholder={placeholder || "Buscar para agregar..."}
          value={query}
          onKeyDown={(e) => {
            if (boton && e.key === "Enter") {
              e.preventDefault();
              agregarPendiente();
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setPendiente(null);
            // Tras agregar uno la lista se cierra pero el input sigue con el foco: al escribir se vuelve a abrir.
            updateDropdownRect();
            setFocused(true);
          }}
          onFocus={() => {
            updateDropdownRect();
            setFocused(true);
          }}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
        />
        {boton && (
          <button type="button" className="btn btn-sm btn-brand rounded-1 text-nowrap flex-shrink-0" onClick={agregarPendiente} disabled={!query.trim()}>
            {boton}
          </button>
        )}
        {focused &&
          suggestions.length > 0 &&
          dropdownRect &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className="bg-white border rounded-3 shadow-sm"
              // Sin esto el input pierde el foco al presionar y la lista se cierra antes de que el clic termine
              // (un clic lento o arrastrar la barra de desplazamiento no agregaba nada).
              onMouseDown={(e) => e.preventDefault()}
              style={{
                position: "fixed",
                top: dropdownRect.top,
                left: dropdownRect.left,
                width: dropdownRect.width,
                zIndex: 1100,
                maxHeight: "min(50vh, 20rem)",
                overflowY: "auto",
              }}
            >
              {suggestions.map((item) => (
                <button
                  key={item.uuid}
                  type="button"
                  className="btn btn-light btn-sm w-100 text-start rounded-0 border-0 py-2 px-3 small"
                  onClick={() => addItem(item)}
                >
                  {item.label}
                  {item.sublabel && <span className="text-secondary ms-2">{item.sublabel}</span>}
                </button>
              ))}
            </div>,
            document.body,
          )}
      </div>

      {!sinChips && <div className={`d-flex flex-wrap ${compact ? "gap-1" : "border rounded-3 p-2 gap-2"}`} style={compact ? undefined : { minHeight: "3rem" }}>
        {selected.length === 0 && <span className="text-secondary small px-1">{compact ? "Sin asignar." : "Nada asignado todavía."}</span>}
        {selected.map((item) => (
          <span key={item.uuid} className={`badge rounded-pill bg-brand d-inline-flex align-items-center ${compact ? "gap-1 py-1 px-2 fw-medium" : "gap-2 py-2 px-3"}`}>
            {item.label}
            <button
              type="button"
              className="btn-close btn-close-white"
              style={{ fontSize: "0.6rem" }}
              onClick={() => removeItem(item.uuid)}
              aria-label="Quitar"
            ></button>
          </span>
        ))}
      </div>}
    </div>
  );
}
