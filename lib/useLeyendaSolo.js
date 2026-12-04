"use client";

// Gráficas de línea: clic en una leyenda deja solo esa serie; otro clic en la misma vuelve a mostrar todas.
// `grupo` separa las gráficas que viven en el mismo componente.
//   const ley = useLeyendaSolo();
//   <Legend onClick={(o) => ley.click("g0", o)} />  <Line hide={ley.oculta("g0", "clave")} ... />
import { useState } from "react";

export default function useLeyendaSolo() {
  const [activa, setActiva] = useState(null); // { grupo, clave }
  return {
    click: (grupo, o) => setActiva((a) => (a && a.grupo === grupo && a.clave === o?.dataKey ? null : { grupo, clave: o?.dataKey })),
    oculta: (grupo, clave) => !!activa && activa.grupo === grupo && activa.clave !== clave,
  };
}
