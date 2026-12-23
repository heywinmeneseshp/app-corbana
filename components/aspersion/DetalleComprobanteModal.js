"use client";

// Detalle completo de un comprobante de aspersión: datos de la aspersión, de la aplicación (piloto, clima, horas) y los
// insumos con las cantidades DEFINITIVAS — lo que se descontó del inventario al ejecutarla — y la dosis aplicada por
// hectárea (cantidad ÷ hectáreas de la aspersión).
import { FiCheck, FiMail } from "react-icons/fi";
import ModalShell from "@/components/ModalShell";
import RecorridoKml from "@/components/aspersion/RecorridoKml";

const MEDIO_LABEL = { AVION: "Avión", DRON: "Dron", TERRESTRE: "Terrestre" };

function fmtFechaHora(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short", hourCycle: "h23" });
}

const num = (v, dec = 2) =>
  v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString("es-CO", { maximumFractionDigits: dec });

const nombreUsuario = (u) => (u ? [u.nombre, u.apellido].filter(Boolean).join(" ") || u.usuario : "—");

const tipoLabel = (t) =>
  String(t)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());

// Un dato: etiqueta pequeña en mayúsculas y valor. `ancho`: columnas en pantallas medianas (3 = un cuarto de la fila).
function Dato({ label, children, ancho = 3 }) {
  const vacio = children === null || children === undefined || children === "";
  return (
    <div className={`col-6 col-md-${ancho}`}>
      <div className="h-100 rounded-3 px-2 py-1" style={{ backgroundColor: "#f8faf9", border: "1px solid #eef2ef" }}>
        <div className="text-uppercase text-secondary fw-semibold" style={{ fontSize: "0.6rem", letterSpacing: "0.03em" }}>
          {label}
        </div>
        <div className="fw-medium small text-break">{vacio ? "—" : children}</div>
      </div>
    </div>
  );
}

// Sección en tarjeta con encabezado verde claro.
function Seccion({ titulo, children }) {
  return (
    <div className="card border-0 rounded-3 mb-3" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.07)" }}>
      <div className="px-3 py-2 fw-semibold small rounded-top-3" style={{ color: "#166534", backgroundColor: "#ecfdf3", borderBottom: "1px solid #d1fae5" }}>
        {titulo}
      </div>
      <div className="p-2">
        <div className="row g-2">{children}</div>
      </div>
    </div>
  );
}

// Indicador grande del resumen de arriba.
function Resumen({ label, valor, sub }) {
  return (
    <div className="col-6 col-md-3">
      <div className="h-100 rounded-3 p-2 text-white" style={{ background: "linear-gradient(135deg, #166534, #15803d)" }}>
        <div className="text-uppercase fw-semibold" style={{ fontSize: "0.6rem", opacity: 0.85, letterSpacing: "0.03em" }}>
          {label}
        </div>
        <div className="fw-bold" style={{ fontSize: "1.05rem", lineHeight: 1.2 }}>
          {valor || "—"}
        </div>
        {sub && <div style={{ fontSize: "0.68rem", opacity: 0.85 }}>{sub}</div>}
      </div>
    </div>
  );
}

// `onAprobar(c)`: si viene (permiso de emitir) y el comprobante está en borrador, muestra al final el botón «Aprobar».
// `onEnviar(c)`: con el comprobante ya emitido, botón «Enviar por correo» (PDF con el mapa + KMZ del recorrido).
export default function DetalleComprobanteModal({ comprobante: c, cargando, onClose, onAprobar, aprobando = false, onEnviar, enviando = false }) {
  const a = c?.aspersion || {};
  const hectareas = Number(a.hectareas) || 0;
  const emitido = c?.estado === "EMITIDO";
  const anulado = c?.estado === "ANULADO";
  // Solo un borrador se puede aprobar: ni el emitido ni el anulado.
  const esBorrador = c?.estado === "BORRADOR";
  const badge = anulado
    ? { fondo: "#fee2e2", color: "#b91c1c", texto: "Anulado" }
    : emitido
      ? { fondo: "#d1fae5", color: "#047857", texto: "Emitido" }
      : { fondo: "#fef3c7", color: "#b45309", texto: "Borrador" };

  return (
    <ModalShell title={c ? `Comprobante ${c.numero}` : "Comprobante"} onClose={onClose} width="60rem">
      {cargando || !c ? (
        <p className="text-secondary small py-4 text-center mb-0">Cargando...</p>
      ) : (
        <>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
            <span className="badge rounded-pill small" style={{ backgroundColor: badge.fondo, color: badge.color }}>
              {badge.texto}
            </span>
            <span className="small text-secondary">
              Aspersión {a.numero || "—"}
              {emitido && c.emitidoEn ? ` · emitido el ${fmtFechaHora(c.emitidoEn)} por ${nombreUsuario(c.emitidoPor)}` : ""}
              {anulado && c.anuladoEn ? ` · anulado el ${fmtFechaHora(c.anuladoEn)} por ${nombreUsuario(c.anuladoPor)}` : ""}
            </span>
          </div>

          {anulado && (
            <div className="alert alert-danger py-2 small">
              <div className="fw-semibold mb-1">Comprobante anulado</div>
              <div className="mb-0">Motivo: {c.motivoAnulacion || "—"}</div>
              {c.puedeRegenerar && (
                <div className="text-secondary mt-1">
                  Esta aspersión quedó sin comprobante vigente: puedes regenerar un borrador desde la lista.
                </div>
              )}
            </div>
          )}

          {/* Resumen */}
          <div className="row g-2 mb-3">
            <Resumen label="Finca" valor={a.finca?.nombre} sub={a.semana?.codigo} />
            <Resumen
              label="Fecha de aplicación"
              valor={a.fecha ? new Date(`${String(a.fecha).slice(0, 10)}T12:00:00-05:00`).toLocaleDateString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium" }) : "—"}
              sub={`Registrada: ${fmtFechaHora(c.ejecutadoEn)}`}
            />
            <Resumen label="Hectáreas aplicadas" valor={num(c.hectareasAplicadas)} sub={`de ${num(c.hectareasProgramadas)} programadas`} />
            <Resumen label="Volumen por hectárea" valor={c.volumenAplicacionHa != null ? `${num(c.volumenAplicacionHa)} gal/ha` : "—"} sub={`${num(c.galonesTotales)} galones en total`} />
          </div>

          <Seccion titulo="Aspersión">
            <Dato label="Mezcla" ancho={12}>
              {a.mezcla?.nombre || a.mezcla?.codigo}
            </Dato>
            <Dato label="Tipo">{Array.isArray(a.tipo) && a.tipo.length ? a.tipo.map(tipoLabel).join(", ") : null}</Dato>
            <Dato label="Vehículo">{MEDIO_LABEL[c.medio || a.medio]}</Dato>
            {!["DRON", "TERRESTRE"].includes(c.medio || a.medio) && <Dato label="Pista">{a.pista?.nombre}</Dato>}
            <Dato label="Almacén">{a.almacen?.nombre}</Dato>
            <Dato label="Representante Corbana">{a.representanteCorbanaNombre}</Dato>
            <Dato label="Administrador de finca">{a.administradorFincaNombre}</Dato>
            <Dato label="Programó">{nombreUsuario(a.usuario)}</Dato>
            <Dato label="Ejecutó">{nombreUsuario(c.ejecutadoPor)}</Dato>
          </Seccion>

          <Seccion titulo="Aplicación">
            {/* Terrestre: sin piloto ni aeronave. */}
            {/* Dividida entre varios equipos: piloto, dron, hectáreas y asistentes de cada uno. */}
            {(c.equipos || []).map((e) => (
              <Dato key={e.uuid} label={`Equipo ${e.orden}`} ancho={12}>
                {e.piloto?.nombre || "—"}
                {e.pilotoVisible && e.piloto && e.pilotoVisible.uuid !== e.piloto.uuid ? ` (PDF: ${e.pilotoVisible.nombre})` : ""} · {e.aeronave || "—"} · {num(e.hectareas)} ha
                {(e.asistentes || []).length ? ` · Asistentes: ${e.asistentes.map((x) => x.nombre).join(", ")}` : ""}
                {e.horaInicio || e.horaFinal ? ` · ${e.horaInicio || "—"} a ${e.horaFinal || "—"}` : ""}
                {e.temperaturaInicial != null || e.temperaturaFinal != null ? ` · ${num(e.temperaturaInicial, 1)} °C a ${num(e.temperaturaFinal, 1)} °C` : ""}
                {e.velocidadViento != null ? ` · viento ${num(e.velocidadViento, 1)} km/h` : ""}
                {e.humedadRelativaFinal != null ? ` · HR ${num(e.humedadRelativaFinal, 1)} %` : ""}
                {(c.kmls || []).some((k) => k.equipoUuid === e.uuid) ? "" : " · sin KML"}
              </Dato>
            ))}
            {c.medio !== "TERRESTRE" && !(c.equipos || []).length && (
              <>
                <Dato label={c.medio === "DRON" ? "Piloto del dron" : "Piloto"} ancho={6}>
                  {c.pilotoColaborador?.nombre || c.piloto}
                </Dato>
                {c.pilotoVisible && c.pilotoColaborador && c.pilotoVisible.uuid !== c.pilotoColaborador.uuid && <Dato label="Piloto certificado (PDF)">{c.pilotoVisible.nombre}</Dato>}
                <Dato label="Aeronave">{c.aeronave}</Dato>
              </>
            )}
            {!(c.equipos || []).length && (c.participantes || []).some((p) => p.rol === "ASISTENTE") && (
              <Dato label="Asistentes" ancho={12}>
                {c.participantes
                  .filter((p) => p.rol === "ASISTENTE")
                  .map((p) => p.colaborador.nombre)
                  .join(", ")}
              </Dato>
            )}
            <Dato label="Horario">{c.horaInicio || c.horaFinal ? `${c.horaInicio || "—"} a ${c.horaFinal || "—"}` : null}</Dato>
            <Dato label="Altura de vuelo">{c.alturaVuelo && /^\s*\d+([.,]\d+)?\s*$/.test(c.alturaVuelo) ? `${String(c.alturaVuelo).trim()} m` : c.alturaVuelo}</Dato>
            <Dato label="Ancho de deposición">{c.anchoDeposicion != null ? `${num(c.anchoDeposicion, 1)} m` : null}</Dato>
            <Dato label="Temperatura">
              {c.temperaturaInicial != null || c.temperaturaFinal != null ? `${num(c.temperaturaInicial, 1)} °C a ${num(c.temperaturaFinal, 1)} °C` : null}
            </Dato>
            <Dato label="Velocidad del viento">{c.velocidadViento != null ? `${num(c.velocidadViento, 1)} km/h` : null}</Dato>
            <Dato label="Humedad relativa final">{c.humedadRelativaFinal != null ? `${num(c.humedadRelativaFinal, 1)} %` : null}</Dato>
          </Seccion>

          <Seccion titulo="Seguridad">
            <Dato label="Persona que autoriza" ancho={6}>
              {c.emitidoPor ? nombreUsuario(c.emitidoPor) : <span className="text-secondary fw-normal">Pendiente de aprobación</span>}
            </Dato>
            <Dato label="Tiempo de reentrada">{c.tiempoReentrada != null ? `${num(c.tiempoReentrada, 0)} h` : null}</Dato>
            <Dato label="Tiempo de carencia">{c.tiempoCarencia != null ? `${num(c.tiempoCarencia, 0)} h` : null}</Dato>
            <Dato label="Manipuladores de plaguicidas" ancho={12}>
              {(c.manipuladores || []).length ? c.manipuladores.map((m) => `${m.nombre}${m.documento ? ` (CC ${m.documento})` : ""}`).join(", ") : null}
            </Dato>
          </Seccion>

          {(c.partes || []).length > 1 && (
            <div className="mb-3">
              <div className="fw-semibold small mb-2" style={{ color: "#166534" }}>
                Aspersiones parciales
              </div>
              <div className="table-responsive">
                <table className="table table-sm mb-0 align-middle" style={{ fontSize: "0.72rem" }}>
                  <thead>
                    <tr className="table-light text-secondary">
                      <th className="fw-medium">Parte</th>
                      <th className="fw-medium">Aspersión</th>
                      <th className="fw-medium">Fecha</th>
                      <th className="fw-medium text-end">Hectáreas</th>
                      <th className="fw-medium">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.partes.map((p, i) => (
                      <tr key={`${p.aspersion}-${i}`}>
                        <td>{i + 1}</td>
                        <td>{p.aspersion || "—"}</td>
                        <td>{p.fecha}</td>
                        <td className="text-end fw-semibold">{num(p.hectareas)}</td>
                        <td>{p.observaciones || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Recorrido (KML): vista previa del mapa y descarga; se sube al editar el borrador. */}
          {c.medio !== "TERRESTRE" && (
            <div className="mb-3">
              <RecorridoKml comprobante={c} />
            </div>
          )}

          <div className="fw-semibold small mb-2" style={{ color: "#166534" }}>
            Receta y cantidades utilizadas
          </div>
          <div className="card border-0 rounded-2 overflow-hidden mb-2" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
            <div className="table-responsive">
              <table className="table table-sm table-hover mb-0 align-middle" style={{ fontSize: "0.72rem" }}>
                <thead>
                  <tr className="table-light text-secondary" style={{ borderBottom: "1px solid #e9ecef" }}>
                    <th className="fw-medium">Insumo</th>
                    <th className="fw-medium">Unidad</th>
                    <th className="fw-medium text-end" title="Concentración configurada en el insumo">Concentración</th>
                    <th className="fw-medium text-end" title="Dosis por hectárea configurada en el insumo">Dosis configurada</th>
                    <th className="fw-medium text-end" title="Cantidad utilizada ÷ hectáreas de la aspersión">Dosis aplicada</th>
                    <th className="fw-medium text-end">Cantidad utilizada</th>
                  </tr>
                </thead>
                <tbody>
                  {(c.insumos || []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-3 small">
                        Sin insumos registrados.
                      </td>
                    </tr>
                  )}
                  {(c.insumos || []).map((i, idx) => (
                    <tr key={`${i.nombre}-${idx}`}>
                      <td className="fw-medium">
                        {i.nombre}
                        {i.esPrincipal && (
                          <span className="badge rounded-pill ms-2" style={{ backgroundColor: "#dcfce7", color: "#166534" }}>
                            Principal
                          </span>
                        )}
                        {i.esSecundario && (
                          <span className="badge rounded-pill ms-2" style={{ backgroundColor: "#e0f2fe", color: "#0369a1" }}>
                            Secundario
                          </span>
                        )}
                        {(i.esPrincipal || i.esSecundario) && i.mostrarEnComprobante === false && (
                          <span className="badge rounded-pill ms-2 text-secondary" style={{ backgroundColor: "#f1f5f9" }} title="Configurado en la mezcla para no mostrarse en el comprobante">
                            No se muestra en el PDF
                          </span>
                        )}
                        {i.esAdicional && (
                          <span className="badge rounded-pill ms-2" style={{ backgroundColor: "#fef3c7", color: "#b45309" }} title="Agregado a esta aspersión; no está en la receta de la mezcla">
                            Adicional
                          </span>
                        )}
                      </td>
                      <td className="text-secondary">{i.unidad?.simbolo || i.unidad?.nombre || "—"}</td>
                      <td className="text-secondary text-end">{i.concentracionIa || "—"}</td>
                      <td className="text-secondary text-end">{i.dosisPorHectarea != null ? `${num(i.dosisPorHectarea, 3)} ${i.dosisUnidad?.simbolo || i.unidad?.simbolo || ""}/ha` : "—"}</td>
                      <td className="text-secondary text-end">
                        {i.cantidad != null && hectareas > 0 ? `${num(i.cantidad / hectareas, 2)} ${i.unidad?.simbolo || ""}/ha` : "—"}
                      </td>
                      <td className="text-end fw-semibold">
                        {i.cantidad != null ? `${num(i.cantidad, /^agua$/i.test((i.nombre || "").trim()) ? 0 : 4)} ${i.unidad?.simbolo || ""}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-secondary mb-3" style={{ fontSize: "0.68rem" }}>
            Cantidades definitivas: son las que se descontaron del inventario al ejecutar la aspersión ({num(hectareas)} ha).
          </p>

          {(c.observaciones || a.observaciones) && (
            <div className="mb-1">
              <div className="fw-semibold small mb-1" style={{ color: "#166534" }}>
                Observaciones
              </div>
              {a.observaciones && <p className="small mb-1">Programación: {a.observaciones}</p>}
              {c.observaciones && <p className="small mb-0">Aplicación: {c.observaciones}</p>}
            </div>
          )}

          <div className="d-flex flex-wrap align-items-center justify-content-end gap-2 border-top pt-3 mt-3">
            {esBorrador && onAprobar && (!c.piloto || !(Number(c.hectareasAplicadas) > 0) || !c.kmlNombre) && (
              <span className="small text-secondary me-auto">
                Para aprobarlo falta {[!c.piloto && "el piloto", !(Number(c.hectareasAplicadas) > 0) && "las hectáreas aplicadas", !c.kmlNombre && "el recorrido (KML o KMZ)"].filter(Boolean).join(", ")}: se abrirá la edición.
              </span>
            )}
            <button type="button" className="btn btn-sm btn-outline-secondary rounded-3" onClick={onClose}>
              Cerrar
            </button>
            {esBorrador && onAprobar && (
              <button
                type="button"
                className="btn btn-sm btn-brand rounded-3 d-flex align-items-center gap-1"
                disabled={aprobando}
                onClick={() => onAprobar(c)}
              >
                <FiCheck /> {aprobando ? "Aprobando..." : "Aprobar comprobante"}
              </button>
            )}
            {c.estado === "EMITIDO" && onEnviar && (
              <button
                type="button"
                className="btn btn-sm btn-brand rounded-3 d-flex align-items-center gap-1"
                disabled={enviando}
                title={c.correoEnviadoEn ? `Enviado el ${new Date(c.correoEnviadoEn).toLocaleString("es-CO")}: se enviará de nuevo` : "Enviar el PDF y el KMZ por correo"}
                onClick={() => onEnviar(c)}
              >
                <FiMail /> {enviando ? "Enviando..." : c.correoEnviadoEn ? "Reenviar" : "Enviar por correo"}
              </button>
            )}
          </div>
        </>
      )}
    </ModalShell>
  );
}
