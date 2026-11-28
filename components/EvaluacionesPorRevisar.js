"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import VisitaLaborModal from "@/components/reportes/VisitaLaborModal";

// Al abrir la web, si el usuario tiene un rol configurado como revisor de Evaluación de Labores y hay evaluaciones sin revisar de
// sus fincas (que no registró él), se le abre la primera. Al revisarla y cerrar, pasa a la siguiente. Si la cierra sin revisar,
// no se le vuelve a mostrar hasta que abra la web de nuevo (recargar o iniciar sesión).
export default function EvaluacionesPorRevisar({ bloqueado = false } = {}) {
  const [pendientes, setPendientes] = useState([]);
  const [omitidas, setOmitidas] = useState(() => new Set());

  const cargar = () =>
    apiFetch("/labores-culturales/visitas/por-revisar")
      .then((d) => setPendientes(d?.items || []))
      .catch(() => setPendientes([]));

  useEffect(() => {
    cargar();
  }, []);

  const actual = pendientes.find((p) => !omitidas.has(p.visitaUuid));
  if (bloqueado || !actual) return null;

  return (
    <VisitaLaborModal
      key={actual.visitaUuid}
      visitaUuid={actual.visitaUuid}
      modoRevision
      onChanged={() => {}}
      onClose={() => {
        // Revisada o no, se quita de la cola de esta sesión; al recargar la lista, las revisadas ya no vienen.
        setOmitidas((s) => new Set(s).add(actual.visitaUuid));
        cargar();
      }}
    />
  );
}
