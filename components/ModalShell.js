// `acciones`: botones opcionales en el encabezado, a la izquierda de la X (ej. descargar en PDF).
export default function ModalShell({ title, onClose, children, size, width, height, minHeight, fullscreen, acciones }) {
  const alto = fullscreen ? "100vh" : height || "85vh";
  return (
    <div
      className={`modal-shell-fondo position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center ${fullscreen ? "" : "p-3"}`}
      style={{ backgroundColor: "rgba(15,23,42,0.4)", zIndex: 1050 }}
    >
      <div
        className={`modal-shell bg-white shadow w-100 d-flex flex-column ${fullscreen ? "" : "rounded-4"}`}
        style={{
          maxWidth: fullscreen ? "100vw" : width || (size === "xl" ? "64rem" : size === "lg" ? "36rem" : "28rem"),
          maxHeight: alto,
          minHeight: fullscreen ? undefined : minHeight,
          height: fullscreen ? "100vh" : undefined,
        }}
      >
        <div className={`modal-shell-cabecera d-flex align-items-center justify-content-between gap-2 ${fullscreen ? "px-3 py-2 border-bottom" : "p-4 pb-0"}`}>
          <h3 className={`modal-shell-titulo fw-bold mb-0 ${fullscreen ? "h6" : "h5"}`}>{title}</h3>
          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            {acciones}
            <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar"></button>
          </div>
        </div>
        <div
          className={fullscreen ? "flex-grow-1 d-flex flex-column overflow-hidden" : "modal-shell-cuerpo p-4 overflow-y-auto"}
          style={{ maxHeight: fullscreen ? undefined : `calc(${alto} - 4rem)` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
