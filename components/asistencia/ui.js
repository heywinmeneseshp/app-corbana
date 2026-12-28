"use client";

// Piezas visuales compartidas por todo el módulo de Asistencia (mismo estilo en cada pestaña).

export const COLORES = {
  verde: "#166534",
  verdeClaro: "#dcfce7",
  ambar: "#b45309",
  ambarClaro: "#fef3c7",
  rojo: "#b91c1c",
  rojoClaro: "#fee2e2",
  azul: "#1d4ed8",
  azulClaro: "#dbeafe",
  gris: "#475569",
  grisClaro: "#f1f5f9",
  violeta: "#6d28d9",
  violetaClaro: "#ede9fe",
};

const PALETA_AVATAR = ["#166534", "#0f766e", "#1d4ed8", "#7c3aed", "#b45309", "#be123c", "#0369a1", "#4d7c0f"];

// Círculo con las iniciales del colaborador (color estable según el nombre).
export function Avatar({ nombre = "", size = 30 }) {
  const partes = String(nombre).trim().split(/\s+/).filter(Boolean);
  const iniciales = ((partes[0]?.[0] || "") + (partes.length > 2 ? partes[2]?.[0] || "" : partes[1]?.[0] || "")).toUpperCase() || "?";
  let h = 0;
  for (const c of String(nombre)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      className="rounded-circle d-inline-flex align-items-center justify-content-center text-white fw-semibold flex-shrink-0"
      style={{ width: size, height: size, fontSize: size * 0.38, background: PALETA_AVATAR[h % PALETA_AVATAR.length] }}
      aria-hidden="true"
    >
      {iniciales}
    </span>
  );
}

// Nombre del colaborador con avatar y una línea secundaria (cargo, sitio...).
export function Persona({ nombre, detalle, size = 30 }) {
  return (
    <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
      <Avatar nombre={nombre} size={size} />
      <div style={{ minWidth: 0 }}>
        <div className="fw-semibold text-truncate" style={{ color: "#0f172a" }}>
          {nombre || "—"}
        </div>
        {detalle && (
          <div className="text-secondary text-truncate" style={{ fontSize: "0.72rem" }}>
            {detalle}
          </div>
        )}
      </div>
    </div>
  );
}

const TONOS = {
  verde: [COLORES.verdeClaro, COLORES.verde],
  ambar: [COLORES.ambarClaro, COLORES.ambar],
  rojo: [COLORES.rojoClaro, COLORES.rojo],
  azul: [COLORES.azulClaro, COLORES.azul],
  gris: [COLORES.grisClaro, COLORES.gris],
  violeta: [COLORES.violetaClaro, COLORES.violeta],
};

// Etiqueta de estado (Entrada, Incompleta, Fuera del perímetro...).
export function Etiqueta({ tono = "gris", icono: Icono, children, title }) {
  const [bg, fg] = TONOS[tono] || TONOS.gris;
  return (
    <span className="badge rounded-pill fw-semibold d-inline-flex align-items-center gap-1" style={{ background: bg, color: fg, fontSize: "0.7rem" }} title={title}>
      {Icono && <Icono size={11} />}
      {children}
    </span>
  );
}

// Encabezado de una sección o pestaña: icono en círculo, título y subtítulo; acciones a la derecha.
export function Encabezado({ icono: Icono, titulo, subtitulo, children, grande }) {
  return (
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div className="d-flex align-items-center gap-3">
        {Icono && (
          <span
            className="rounded-circle d-flex align-items-center justify-content-center text-white flex-shrink-0"
            style={{ width: grande ? 44 : 36, height: grande ? 44 : 36, background: "linear-gradient(135deg,#16a34a,#0d9488)" }}
          >
            <Icono size={grande ? 21 : 17} />
          </span>
        )}
        <div>
          <div className={`fw-bold mb-0 ${grande ? "h4" : "h6"}`} style={{ color: "#0f172a" }}>
            {titulo}
          </div>
          {subtitulo && <div className="text-secondary small">{subtitulo}</div>}
        </div>
      </div>
      {children && <div className="d-flex flex-wrap align-items-center gap-2">{children}</div>}
    </div>
  );
}

// Tarjeta de indicador: valor grande con icono y detalle.
export function Indicador({ icono: Icono, titulo, valor, detalle, tono = "verde", onClick, activo }) {
  const [bg, fg] = TONOS[tono] || TONOS.verde;
  return (
    <div
      className={`h-100 bg-white rounded-4 p-3 d-flex align-items-center gap-3 ${onClick ? "asis-indicador-clic" : ""}`}
      style={{ border: `1px solid ${activo ? fg : "#e2e8f0"}`, cursor: onClick ? "pointer" : undefined, boxShadow: "0 1px 2px rgba(15,23,42,.04)" }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      {Icono && (
        <span className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 40, height: 40, background: bg, color: fg }}>
          <Icono size={19} />
        </span>
      )}
      <div style={{ minWidth: 0 }}>
        <div className="text-secondary text-truncate" style={{ fontSize: "0.75rem" }}>
          {titulo}
        </div>
        <div className="fw-bold lh-sm" style={{ fontSize: "1.35rem", color: "#0f172a" }}>
          {valor}
        </div>
        {detalle && (
          <div className="text-secondary text-truncate" style={{ fontSize: "0.7rem" }}>
            {detalle}
          </div>
        )}
      </div>
    </div>
  );
}

// Pestañas con icono y contador.
export function Pestanas({ items, valor, onChange }) {
  return (
    <div className="asis-pestanas d-flex flex-wrap gap-1 p-1 mb-3 rounded-4" style={{ background: "#f1f5f9" }}>
      {items.map(({ id, texto, icono: Icono, contador, tonoContador = "ambar" }) => {
        const activo = id === valor;
        return (
          <button
            key={id}
            type="button"
            className="btn btn-sm rounded-3 d-flex align-items-center gap-2 border-0 px-3"
            style={{
              background: activo ? "#fff" : "transparent",
              color: activo ? COLORES.verde : "#475569",
              fontWeight: activo ? 700 : 500,
              boxShadow: activo ? "0 1px 3px rgba(15,23,42,.12)" : "none",
            }}
            onClick={() => onChange(id)}
          >
            {Icono && <Icono size={15} />}
            {texto}
            {contador > 0 && (
              <span className="badge rounded-pill" style={{ background: TONOS[tonoContador][1], color: "#fff", fontSize: "0.65rem" }}>
                {contador}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// Tarjeta blanca de filtros (todos los filtros en una sola franja).
export function PanelFiltros({ children, onLimpiar, hayFiltros }) {
  return (
    <div className="bg-white rounded-4 p-3 mb-3" style={{ border: "1px solid #e2e8f0" }}>
      <div className="row g-2 align-items-end">{children}</div>
      {hayFiltros && onLimpiar && (
        <button type="button" className="btn btn-sm btn-link p-0 mt-2 text-decoration-none" onClick={onLimpiar}>
          Quitar filtros
        </button>
      )}
    </div>
  );
}

// Tarjeta contenedora de una tabla o un bloque.
export function Tarjeta({ children, className = "", titulo, acciones }) {
  return (
    <div className={`bg-white rounded-4 overflow-hidden ${className}`} style={{ border: "1px solid #e2e8f0" }}>
      {(titulo || acciones) && (
        <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom" style={{ background: "#f8fafc" }}>
          <div className="fw-semibold small" style={{ color: "#0f172a" }}>
            {titulo}
          </div>
          {acciones}
        </div>
      )}
      {children}
    </div>
  );
}

// Mensaje vacío con icono.
export function Vacio({ icono: Icono, texto }) {
  return (
    <div className="text-center text-secondary py-5">
      {Icono && <Icono size={28} className="mb-2 opacity-50" />}
      <div className="small">{texto}</div>
    </div>
  );
}

export function Cargando({ texto = "Cargando..." }) {
  return (
    <div className="d-flex justify-content-center align-items-center py-5 text-secondary">
      <div className="spinner-border spinner-border-sm me-2" role="status" />
      <span className="small">{texto}</span>
    </div>
  );
}

// Paginación compacta.
export function Paginacion({ meta, pagina, setPagina }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="d-flex justify-content-between align-items-center px-3 py-2 border-top small text-secondary">
      <span>
        {meta.total} registro(s) · página {meta.page} de {meta.totalPages}
      </span>
      <div className="d-flex gap-1">
        <button type="button" className="btn btn-sm btn-outline-secondary rounded-1" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>
          Anterior
        </button>
        <button type="button" className="btn btn-sm btn-outline-secondary rounded-1" disabled={pagina >= meta.totalPages} onClick={() => setPagina((p) => p + 1)}>
          Siguiente
        </button>
      </div>
    </div>
  );
}

// Barra de progreso de horas frente a una meta.
export function BarraHoras({ horas, meta, ancho = 90 }) {
  const pct = meta ? Math.min(100, (horas / meta) * 100) : 0;
  const color = !meta ? "#94a3b8" : horas >= meta ? "#16a34a" : horas >= meta * 0.8 ? "#d97706" : "#dc2626";
  return (
    <div className="rounded-pill overflow-hidden" style={{ width: ancho, height: 6, background: "#e2e8f0" }} title={meta ? `${Math.round(pct)} % de la meta` : undefined}>
      <div style={{ width: `${pct}%`, height: "100%", background: color }} />
    </div>
  );
}

// Fechas AAAA-MM-DD → texto legible agrupando días seguidos: «lun 21 a jue 24 dic, sáb 26 dic».
const DIAS_TXT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES_TXT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const fechasLegibles = (fechas) => {
  const d = (f) => new Date(`${f}T12:00:00Z`);
  const txt = (f, mes) => `${DIAS_TXT[d(f).getUTCDay()]} ${Number(f.slice(8, 10))}${mes ? ` ${MESES_TXT[Number(f.slice(5, 7)) - 1]}` : ""}`;
  const grupos = [];
  for (const f of [...fechas].sort()) {
    const g = grupos[grupos.length - 1];
    if (g && (d(f) - d(g.hasta)) / 86400000 === 1) g.hasta = f;
    else grupos.push({ desde: f, hasta: f });
  }
  return grupos.map((g) => (g.desde === g.hasta ? txt(g.desde, true) : `${txt(g.desde, g.desde.slice(5, 7) !== g.hasta.slice(5, 7))} a ${txt(g.hasta, true)}`)).join(", ");
};
export const fechaLegible = (f) => fechasLegibles([f]);

// Estilo base de las tablas del módulo.
export const ESTILO_TABLA = { fontSize: "0.8rem" };
export const CLASE_TABLA = "table table-hover align-middle mb-0 asis-tabla";
