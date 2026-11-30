"use client";

import { useEffect, useRef } from "react";
import { getCurrentUser } from "@/lib/auth";

// Borrador local de un formulario: guarda lo digitado en el navegador (localStorage) mientras se escribe, para que no se pierda
// si se apaga el equipo o se cierra la página, y lo restaura al volver. Al registrar con éxito se llama `descartar()`.
//
// - `clave`: nombre del formulario (se separa por usuario).
// - `valores`: objeto con lo que se guarda (debe ser serializable).
// - `aplicar(guardado)`: restaura los valores en el estado del formulario.
// - `listo`: restaurar solo cuando terminó la carga inicial (así la carga no pisa lo restaurado).
// - `hayDatos(valores)`: si no hay nada digitado, se borra el borrador en vez de guardarlo.
export function useBorradorLocal(clave, valores, aplicar, { listo = true, hayDatos = () => true } = {}) {
  const restaurado = useRef(false);
  const llave = `borrador:${clave}:${getCurrentUser()?.uuid || "anon"}`;
  const json = JSON.stringify(valores);

  // Restaurar una sola vez, cuando el formulario ya cargó.
  useEffect(() => {
    if (!listo || restaurado.current) return;
    restaurado.current = true;
    try {
      const guardado = localStorage.getItem(llave);
      if (guardado) aplicar(JSON.parse(guardado));
    } catch {
      // Sin almacenamiento o borrador dañado: se sigue sin restaurar.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, llave]);

  // Guardar cada cambio (después de restaurar, para no pisar el borrador con el formulario vacío).
  useEffect(() => {
    if (!restaurado.current) return;
    try {
      if (hayDatos(valores)) localStorage.setItem(llave, json);
      else localStorage.removeItem(llave);
    } catch {
      // Almacenamiento lleno o bloqueado: no se guarda el borrador.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json, llave]);

  return {
    descartar: () => {
      try {
        localStorage.removeItem(llave);
      } catch {
        // nada
      }
    },
  };
}

export default useBorradorLocal;
