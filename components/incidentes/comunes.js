"use client";

import { useEffect, useState } from "react";
import { FiChevronLeft, FiChevronRight, FiDownload, FiPaperclip, FiX } from "react-icons/fi";
import { apiFetchBlob } from "@/lib/api";

export const TIPOS = [
  { id: "ACCIDENTE_TRABAJO", label: "Accidente de trabajo" },
  { id: "INCIDENTE", label: "Incidente sin lesionados" },
  { id: "EQUIPO", label: "Daño a equipo" },
  { id: "AMBIENTAL", label: "Ambiental (derrame, deriva)" },
  { id: "CULTIVO", label: "Daño al cultivo" },
  { id: "ROBO", label: "Robo" },
  { id: "OTRO", label: "Otro" },
];
export const GRAVEDADES = [
  { id: "LEVE", label: "Leve", color: "#15803d", fondo: "#dcfce7" },
  { id: "MODERADO", label: "Moderado", color: "#a16207", fondo: "#fef9c3" },
  { id: "GRAVE", label: "Grave", color: "#c2410c", fondo: "#ffedd5" },
  { id: "CRITICO", label: "Crítico", color: "#b91c1c", fondo: "#fee2e2" },
];
export const ESTADOS = [
  { id: "REPORTADO", label: "Reportado", color: "#b45309", fondo: "#fef3c7" },
  { id: "EN_INVESTIGACION", label: "En investigación", color: "#1d4ed8", fondo: "#dbeafe" },
  { id: "CERRADO", label: "Cerrado", color: "#15803d", fondo: "#dcfce7" },
];
export const tipoTexto = (t) => TIPOS.find((x) => x.id === t)?.label || t;
// Fechas sin hora («2026-12-18»): se muestran tal cual, sin pasar por la zona horaria.
export const fecha = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
export const fechaHora = (f) => (f ? new Date(f).toLocaleString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

export function Etiqueta({ lista, id }) {
  const e = lista.find((x) => x.id === id) || lista[0];
  return (
    <span className="badge rounded-1 fw-medium" style={{ background: e.fondo, color: e.color }}>
      {e.label}
    </span>
  );
}

export const MAX_ARCHIVOS = 10;
export const MAX_MB = 60;
const ACEPTA = "image/*,video/mp4,video/quicktime,video/webm,.pdf,.doc,.docx,.xls,.xlsx";

// Botón para elegir archivos; `onElegir` recibe los que caben (y avisa de los que pesan de más).
export function BotonArchivos({ onElegir, disabled, texto = "Adjuntar archivos" }) {
  return (
    <label className={`btn btn-outline-secondary btn-sm rounded-1 d-inline-flex align-items-center gap-1 mb-0 ${disabled ? "disabled" : ""}`}>
      <FiPaperclip /> {texto}
      <input
        type="file"
        multiple
        accept={ACEPTA}
        hidden
        disabled={disabled}
        onChange={(e) => {
          const todos = Array.from(e.target.files || []);
          e.target.value = "";
          const pesados = todos.filter((a) => a.size > MAX_MB * 1024 * 1024);
          if (pesados.length) alert(`Pesan más de ${MAX_MB} MB y no se agregan: ${pesados.map((a) => a.name).join(", ")}`);
          const validos = todos.filter((a) => !pesados.includes(a));
          if (validos.length) onElegir(validos);
        }}
      />
    </label>
  );
}

export function formularioArchivos(archivos) {
  const fd = new FormData();
  archivos.forEach((a) => fd.append("archivos", a));
  return fd;
}

// Archivo a pantalla completa, sin salir de la página (incidentes y PQRS). Lo que el navegador no muestra se descarga.
export function VisorArchivos({ lista, inicio, onClose, ruta = "/incidentes/adjuntos" }) {
  const [idx, setIdx] = useState(inicio);
  const [estado, setEstado] = useState({ cargando: true });
  const archivo = lista[idx];

  useEffect(() => {
    let vigente = true;
    let url = null;
    apiFetchBlob(`${ruta}/${archivo.uuid}/archivo`)
      .then((blob) => {
        if (!vigente) return;
        url = URL.createObjectURL(blob);
        setEstado({ url, mime: archivo.mime || blob.type || "" });
      })
      .catch((e) => vigente && setEstado({ error: e.message }));
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [archivo, ruta]);

  const ir = (n) => {
    setEstado({ cargando: true });
    setIdx((idx + n + lista.length) % lista.length);
  };
  useEffect(() => {
    const tecla = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onClose]);

  const { url, mime = "", cargando, error } = estado;
  const ajuste = { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" };
  return (
    <div className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column" style={{ background: "rgba(0,0,0,0.85)", zIndex: 1080 }} role="dialog" aria-label={archivo.nombre}>
      <div className="d-flex align-items-center gap-3 text-white px-3 py-2">
        <span className="small text-truncate me-auto">{archivo.nombre} {lista.length > 1 && `(${idx + 1} de ${lista.length})`}</span>
        {url && (
          <a href={url} download={archivo.nombre} className="text-white" title="Descargar" aria-label="Descargar">
            <FiDownload size={18} />
          </a>
        )}
        <button type="button" className="btn btn-link btn-sm p-0 text-white" onClick={onClose} title="Cerrar" aria-label="Cerrar">
          <FiX size={22} />
        </button>
      </div>
      <div className="flex-grow-1 d-flex align-items-center justify-content-center gap-2 px-2 pb-3" style={{ minHeight: 0 }}>
        {lista.length > 1 && (
          <button type="button" className="btn btn-link p-1 text-white" onClick={() => ir(-1)} aria-label="Anterior"><FiChevronLeft size={28} /></button>
        )}
        <div className="flex-grow-1 h-100 d-flex align-items-center justify-content-center" style={{ minWidth: 0 }}>
          {cargando && <span className="text-white small">Cargando...</span>}
          {error && <span className="text-white small">{error}</span>}
          {url && mime.startsWith("image/") && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={archivo.nombre} style={ajuste} onError={() => setEstado({ url, mime: "no-visible" })} />
          )}
          {url && mime.startsWith("video/") && <video src={url} controls autoPlay style={ajuste} onError={() => setEstado({ url, mime: "no-visible" })} />}
          {url && mime === "application/pdf" && <iframe src={url} title={archivo.nombre} className="w-100 h-100 border-0 bg-white" />}
          {url && !/^(image|video)\/|^application\/pdf$/.test(mime) && (
            <a href={url} download={archivo.nombre} className="btn btn-light btn-sm rounded-1 d-inline-flex align-items-center gap-1">
              <FiDownload /> Este archivo no se puede ver aquí: descárgalo
            </a>
          )}
        </div>
        {lista.length > 1 && (
          <button type="button" className="btn btn-link p-1 text-white" onClick={() => ir(1)} aria-label="Siguiente"><FiChevronRight size={28} /></button>
        )}
      </div>
    </div>
  );
}
