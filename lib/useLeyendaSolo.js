"use client";

// Gráficas de línea: clic en una leyenda deja solo esa serie; Ctrl + clic suma o quita series;
// clic en la única visible vuelve a mostrar todas. `grupo` separa las gráficas del mismo componente.
//   const ley = useLeyendaSolo();
//   <Legend onClick={(o, i, e) => ley.click("g0", o, e)} />  <Line hide={ley.oculta("g0", "clave")} ... />
import { useState } from "react";

export default function useLeyendaSolo() {
  const [activa, setActiva] = useState(null); // { grupo, claves: Set }
  return {
    click: (grupo, o, e) =>
      setActiva((a) => {
        const k = o?.dataKey;
        const previas = a && a.grupo === grupo ? a.claves : null;
        if (e?.ctrlKey || e?.metaKey) {
          const nuevo = new Set(previas ?? []);
          if (nuevo.has(k)) nuevo.delete(k);
          else nuevo.add(k);
          return nuevo.size ? { grupo, claves: nuevo } : null;
        }
        return previas && previas.size === 1 && previas.has(k) ? null : { grupo, claves: new Set([k]) };
      }),
    oculta: (grupo, clave) => !!activa && activa.grupo === grupo && !activa.claves.has(clave),
  };
}
