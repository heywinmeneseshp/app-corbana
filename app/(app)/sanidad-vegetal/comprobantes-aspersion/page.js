"use client";

import FirmaDibujoModal from "@/components/FirmaDibujoModal";
import { prepararKmlParaEarth } from "@/lib/kmlEarth";
import InfoModulo from "@/components/InfoModulo";
import CiclosAspersion from "@/components/aspersion/CiclosAspersion";
import IndicadoresAspersion from "@/components/aspersion/IndicadoresAspersion";
import { useEffect, useState } from "react";
import { useAbrirDesdeNotificacion } from "@/lib/abrirDesdeNotificacion";
import { FiEye, FiEdit2, FiRotateCcw, FiSearch, FiFileText, FiXCircle, FiMail, FiTrash2, FiRefreshCcw, FiCornerUpLeft } from "react-icons/fi";
import JSZip from "jszip";
import { apiFetch, apiFetchBlob, apiFetchFormData } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";
import DetalleComprobanteModal from "@/components/aspersion/DetalleComprobanteModal";
import PilotoAsistentes from "@/components/aspersion/PilotoAsistentes";
import EquiposAspersion, { equiposDesdeComprobante, equiposParaApi, nuevoEquipo } from "@/components/aspersion/EquiposAspersion";
import RecorridoKml from "@/components/aspersion/RecorridoKml";
import ManipuladoresPicker from "@/components/aspersion/ManipuladoresPicker";
import { verComprobanteAspersionPdf, generarComprobanteAspersionPdfBlob } from "@/lib/comprobanteAspersionExport";
import HoraMilitar from "@/components/HoraMilitar";

const MEDIO_LABEL = { AVION: "Avión", DRON: "Dron", TERRESTRE: "Terrestre" };

function fmtFecha(v) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short", hourCycle: "h23" });
}

const num = (v) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString("es-CO", { maximumFractionDigits: 2 }));

function EstadoBadge({ estado }) {
  const estilos = {
    EMITIDO: { fondo: "#d1fae5", color: "#047857", texto: "Emitido" },
    BORRADOR: { fondo: "#fef3c7", color: "#b45309", texto: "Borrador" },
    ANULADO: { fondo: "#fee2e2", color: "#b91c1c", texto: "Anulado" },
  };
  const e = estilos[estado] || estilos.BORRADOR;
  return (
    <span className="badge rounded-pill small" style={{ backgroundColor: e.fondo, color: e.color }}>
      {e.texto}
    </span>
  );
}

export default function ComprobantesAspersionPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pestana, setPestana] = useState("comprobantes");
  // «?pestana=ciclos» (p. ej. desde Indicadores → Ciclos por finca) abre directo la pestaña Ciclos.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("pestana") === "ciclos") setPestana("ciclos"); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  const [fincas, setFincas] = useState([]);
  const [semanas, setSemanas] = useState([]);

  // `filtros` es lo que se escribe; `aplicados` lo que realmente se consulta
  // (se aplican con el botón Filtrar o con Enter).
  const [filtros, setFiltros] = useState({ search: "", estado: "", fincaUuid: "", semanaUuid: "", desde: "", hasta: "" });
  const [aplicados, setAplicados] = useState({ search: "", estado: "", fincaUuid: "", semanaUuid: "", desde: "", hasta: "" });
  // Ver los comprobantes eliminados (borrado lógico) para restaurarlos.
  const [verEliminados, setVerEliminados] = useState(false);

  const [edicion, setEdicion] = useState(null);
  // Drones de Inventarios → Equipos, para elegir la aeronave cuando la aspersión es con dron.
  const [drones, setDrones] = useState(null);
  // Anulación: { comprobante, motivo, error }.
  const [anulacion, setAnulacion] = useState(null);
  // Detalle al hacer clic en la fila: { comprobante, cargando }.
  const [detalleModal, setDetalleModal] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [anulando, setAnulando] = useState(false);
  const [procesandoUuid, setProcesandoUuid] = useState("");

  const puedeEditar = hasPermission("sanidad_vegetal.comprobantes_aspersion.editar");
  const puedeEmitir = hasPermission("sanidad_vegetal.comprobantes_aspersion.emitir");
  // Anular reemplazó al borrado; el mismo permiso permite regenerar el borrador.
  const puedeAnular = hasPermission("sanidad_vegetal.comprobantes_aspersion.anular");
  // Eliminar (borrado lógico): el comprobante deja de verse; la aspersión queda ejecutada y el inventario descontado.
  const puedeEliminar = hasPermission("sanidad_vegetal.comprobantes_aspersion.eliminar");

  function alternarEliminados() {
    const v = !verEliminados;
    setVerEliminados(v);
    if (page === 1) load(aplicados, 1, v);
    else setPage(1);
  }

  async function restaurar(c) {
    if (!window.confirm(`¿Restaurar el comprobante ${c.numero}? Vuelve a la lista con el estado que tenía.`)) return;
    setProcesandoUuid(c.uuid);
    setError("");
    try {
      await apiFetch(`/comprobantes-aspersion/${c.uuid}/restaurar`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesandoUuid("");
    }
  }

  async function eliminar(c) {
    if (!window.confirm(`¿Eliminar el comprobante ${c.numero}? La aspersión queda ejecutada y los insumos siguen descontados del inventario.`)) return;
    setProcesandoUuid(c.uuid);
    setError("");
    try {
      await apiFetch(`/comprobantes-aspersion/${c.uuid}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcesandoUuid("");
    }
  }

  async function load(f = aplicados, p = page, eliminados = verEliminados) {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ page: String(p), limit: "20" });
      if (f.search) qs.set("search", f.search);
      if (f.estado) qs.set("estado", f.estado);
      if (f.fincaUuid) qs.set("fincaUuid", f.fincaUuid);
      if (f.semanaUuid) qs.set("semanaUuid", f.semanaUuid);
      if (f.desde) qs.set("fechaAspersionDesde", f.desde);
      if (f.hasta) qs.set("fechaAspersionHasta", f.hasta);
      if (eliminados) qs.set("eliminados", "true");
      const { items: rows, meta: m } = await apiFetch(`/comprobantes-aspersion?${qs}`);
      setItems(rows);
      setMeta(m);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiFetch("/fincas?limit=100&soloOperativas=true")
      .then((r) => setFincas(r.items || []))
      .catch(() => {});
    // Semanas del año actual y del anterior, la más reciente primero (sin las que aún no empiezan).
    const anio = new Date().getFullYear();
    const hoy = new Date().toISOString().slice(0, 10);
    Promise.all([apiFetch(`/semanas?limit=60&anio=${anio}`), apiFetch(`/semanas?limit=60&anio=${anio - 1}`)])
      .then(([a, b]) =>
        setSemanas(
          [...(a.items || []), ...(b.items || [])]
            .filter((s) => String(s.fechaInicio).slice(0, 10) <= hoy)
            .sort((x, y) => String(y.fechaInicio).localeCompare(String(x.fechaInicio))),
        ),
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  function aplicarFiltros(e) {
    e?.preventDefault();
    setAplicados(filtros);
    if (page === 1) load(filtros, 1);
    else setPage(1);
  }

  function limpiarFiltros() {
    const vacios = { search: "", estado: "", fincaUuid: "", semanaUuid: "", desde: "", hasta: "" };
    setFiltros(vacios);
    setAplicados(vacios);
    if (page === 1) load(vacios, 1);
    else setPage(1);
  }

  // El listado NO trae los insumos de la mezcla (por rendimiento): para el
  // PDF y la edición se pide el detalle completo del comprobante.
  async function obtenerDetalle(c) {
    try {
      return await apiFetch(`/comprobantes-aspersion/${c.uuid}`);
    } catch (err) {
      setError(err.message);
      return null;
    }
  }

  // Desde una notificación: abre el detalle de ese comprobante.
  useAbrirDesdeNotificacion(async (uuid) => {
    const detalle = await obtenerDetalle({ uuid });
    if (detalle) setDetalleModal({ comprobante: detalle, cargando: false });
  });

  async function abrirDetalle(c) {
    setDetalleModal({ comprobante: c, cargando: true });
    const detalle = await obtenerDetalle(c);
    if (detalle) setDetalleModal((m) => (m && m.comprobante.uuid === c.uuid ? { comprobante: detalle, cargando: false } : m));
    else setDetalleModal(null);
  }

  async function verPdf(c) {
    const detalle = await obtenerDetalle(c);
    if (detalle) verComprobanteAspersionPdf(detalle);
  }

  async function abrirEdicionConDetalle(c, opciones = {}) {
    const detalle = await obtenerDetalle(c);
    if (detalle) abrirEdicion(detalle, opciones);
  }

  function abrirEdicion(c, { volverADetalle = false } = {}) {
    if (drones === null) {
      apiFetch("/comprobantes-aspersion/participantes-disponibles")
        .then((d) => setDrones(d.drones || []))
        .catch(() => setDrones([]));
    }
    setEdicion({
      comprobante: c,
      volverADetalle,
      piloto: c.piloto || "",
      // Con dron: piloto del listado de colaboradores y asistentes.
      pilotoColaboradorUuid: c.pilotoColaborador?.uuid || "",
      asistentesUuids: (c.participantes || []).filter((p) => p.rol === "ASISTENTE").map((p) => p.colaborador.uuid),
      // Con dron, dividida entre varios equipos; null = un solo piloto y dron.
      equipos: (c.equipos || []).length ? equiposDesdeComprobante(c) : null,
      medio: c.medio || c.aspersion?.medio || "",
      hectareasAplicadas: c.hectareasAplicadas !== null && c.hectareasAplicadas !== undefined ? String(Number(c.hectareasAplicadas)) : "",
      galonesTotales: c.galonesTotales !== null && c.galonesTotales !== undefined ? String(Number(c.galonesTotales)) : "",
      observaciones: c.observaciones || "",
      aeronave: c.aeronave || "",
      volumenAplicacionHa: c.volumenAplicacionHa != null ? String(Number(c.volumenAplicacionHa)) : "",
      temperaturaInicial: c.temperaturaInicial != null ? String(Number(c.temperaturaInicial)) : "",
      temperaturaFinal: c.temperaturaFinal != null ? String(Number(c.temperaturaFinal)) : "",
      velocidadViento: c.velocidadViento != null ? String(Number(c.velocidadViento)) : "",
      humedadRelativaFinal: c.humedadRelativaFinal != null ? String(Number(c.humedadRelativaFinal)) : "",
      horaInicio: c.horaInicio || "",
      horaFinal: c.horaFinal || "",
      // Datos del reporte operacional de fumigación.
      alturaVuelo: c.alturaVuelo || "",
      anchoDeposicion: c.anchoDeposicion != null ? String(Number(c.anchoDeposicion)) : "",
      tiempoReentrada: c.tiempoReentrada != null ? String(Number(c.tiempoReentrada)) : "4",
      tiempoCarencia: c.tiempoCarencia != null ? String(Number(c.tiempoCarencia)) : "0",
      manipuladores: (c.manipuladores || []).map((m) => ({ manipuladorUuid: m.manipuladorUuid || null, nombre: m.nombre || "", documento: m.documento || "" })),
      error: "",
    });
  }


  // Galones y volumen/ha son de la ejecución: solo se completan si quedaron vacíos; el resto se edita en el borrador.
  const FIJOS = ["galonesTotales", "volumenAplicacionHa"];
  const vacio = (k) => {
    const v = edicion?.comprobante?.[k];
    return v === null || v === undefined || v === "";
  };

  // La edición solo guarda el borrador: se aprueba (emite) desde el detalle del comprobante (clic en la fila).
  async function guardarEdicion() {
    const m = edicion;
    const dividida = m.medio === "DRON" && Array.isArray(m.equipos) && m.equipos.length > 1;
    let equiposApi = null;
    if (dividida) {
      const r = equiposParaApi(m.equipos, Number(m.hectareasAplicadas));
      if (r.error) {
        setEdicion({ ...m, error: r.error });
        return;
      }
      equiposApi = r.equipos;
    }
    const teniaEquipos = (m.comprobante.equipos || []).length > 0;
    setGuardando(true);
    try {
      // Los datos de la ejecución (hectáreas, galones, aeronave, clima y horario) no se editan en el borrador.
      const body = {
        ...(dividida ? {} : { piloto: m.medio === "TERRESTRE" ? null : m.piloto.trim() || null }),
        ...(m.medio === "DRON" && !dividida ? { pilotoColaboradorUuid: m.pilotoColaboradorUuid || null, asistentesUuids: m.asistentesUuids } : {}),
        // Equipos: se envían si está dividida, o vacíos para quitar la división.
        ...(dividida ? { equipos: equiposApi } : m.medio === "DRON" && teniaEquipos ? { equipos: [] } : {}),
        medio: m.medio || null,
        observaciones: m.observaciones.trim() || null,
        // Datos de la ejecución que estaban vacíos y se completaron.
        ...Object.fromEntries(
          ["galonesTotales", "volumenAplicacionHa", "velocidadViento", "temperaturaInicial", "temperaturaFinal", "humedadRelativaFinal", "horaInicio", "horaFinal"]
            // Dividida: el clima y el horario del comprobante se calculan de los equipos.
            .filter((k) => !dividida || FIJOS.includes(k))
            .filter((k) => String(m[k] ?? "").trim() !== "" && (!FIJOS.includes(k) || vacio(k)))
            .map((k) => [k, k.startsWith("hora") ? m[k] : Number(String(m[k]).replace(",", "."))]),
        ),
        ...(m.medio === "DRON" && !dividida ? { aeronave: m.aeronave || null } : {}),
        alturaVuelo: m.alturaVuelo.trim() || null,
        anchoDeposicion: m.anchoDeposicion === "" ? null : Number(m.anchoDeposicion),
        tiempoReentrada: m.tiempoReentrada === "" ? null : Number(m.tiempoReentrada),
        tiempoCarencia: m.tiempoCarencia === "" ? null : Number(m.tiempoCarencia),
        manipuladores: m.manipuladores.filter((x) => x.nombre.trim()).map((x) => ({ manipuladorUuid: x.manipuladorUuid || null, nombre: x.nombre.trim(), documento: (x.documento || "").trim() })),
      };
      const actualizado = await apiFetch(`/comprobantes-aspersion/${m.comprobante.uuid}`, { method: "PUT", body: JSON.stringify(body) });
      setItems((prev) => prev.map((it) => (it.uuid === actualizado.uuid ? actualizado : it)));
      setEdicion(null);
      // Si se llegó a la edición desde «Aprobar» en el detalle (faltaban datos), se vuelve al detalle para aprobarlo.
      if (m.volverADetalle) abrirDetalle(actualizado);
    } catch (err) {
      setEdicion({ ...m, error: err.message });
    } finally {
      setGuardando(false);
    }
  }

  // Ventana para dibujar la firma la primera vez que se aprueba ({ resolve } mientras está abierta).
  const [pedirFirma, setPedirFirma] = useState(null);

  // Devuelve true si quedó emitido (aprobado).
  async function emitir(c) {
    const faltan = [
      c.medio !== "TERRESTRE" && !c.piloto && "el piloto",
      c.medio === "DRON" && !c.pilotoColaborador && c.piloto && "el piloto del listado de colaboradores (con dron)",
      !(Number(c.hectareasAplicadas) > 0) && "las hectáreas aplicadas",
      c.medio !== "TERRESTRE" && !c.kmlNombre && "el recorrido (archivo KML o KMZ)",
    ].filter(Boolean);
    if (faltan.length) {
      // Faltan datos obligatorios: se explica cuáles y se abre la edición para completarlos.
      alert(`No se puede aprobar el comprobante ${c.numero} porque falta ${faltan.join(", ")}.

Se abrirá la edición para completarlo.`);
      setDetalleModal(null);
      abrirEdicionConDetalle(c, { volverADetalle: true });
      return false;
    }
    if (!confirm(`¿Aprobar (emitir) el comprobante ${c.numero}? Después ya no se podrá editar.`)) return false;
    setProcesandoUuid(c.uuid);
    try {
      let actualizado;
      try {
        actualizado = await apiFetch(`/comprobantes-aspersion/${c.uuid}/emitir`, { method: "POST", body: JSON.stringify({}) });
      } catch (err) {
        // Primera vez que esta persona aprueba sin firma en su perfil: se dibuja, se guarda en el perfil y se reintenta.
        if (!err.errores?.some((e) => e.field === "firma")) throw err;
        const firma = await new Promise((resolve) => setPedirFirma({ resolve }));
        setPedirFirma(null);
        if (!firma) return false;
        actualizado = await apiFetch(`/comprobantes-aspersion/${c.uuid}/emitir`, { method: "POST", body: JSON.stringify({ firma }) });
      }
      setItems((prev) => prev.map((it) => (it.uuid === actualizado.uuid ? actualizado : it)));
      return true;
    } catch (err) {
      setError(err.message);
      alert(err.message);
      return false;
    } finally {
      setProcesandoUuid("");
    }
  }

  // Aprobar desde el modal de detalle: emite y vuelve a cargar el detalle (queda en Emitido).
  // Enviar por correo (solo emitido): el PDF con el mapa del recorrido y el KMZ (el KML guardado, comprimido) a los destinatarios
  // configurados para la finca.
  async function enviarCorreo(c) {
    if (!confirm(`¿Enviar el comprobante ${c.numero} por correo a los destinatarios de la finca?`)) return;
    setProcesandoUuid(c.uuid);
    try {
      const detalle = await obtenerDetalle(c);
      if (!detalle) return;
      const { blob, nombre } = await generarComprobanteAspersionPdfBlob(detalle);
      const fd = new FormData();
      fd.append("pdf", blob, nombre);
      if ((detalle.kmls || []).length) {
        const zip = new JSZip();
        if (detalle.kmls.length === 1) {
          zip.file("doc.kml", prepararKmlParaEarth(await (await apiFetchBlob(`/comprobantes-aspersion/${detalle.uuid}/kml/${detalle.kmls[0].uuid}`)).text()));
        } else {
          // Varios recorridos: cada uno en su archivo y un doc.kml que los enlaza (Google Earth los abre todos).
          const enlaces = [];
          for (const [i, k] of detalle.kmls.entries()) {
            const archivo = `recorridos/${i + 1}.kml`;
            zip.file(archivo, prepararKmlParaEarth(await (await apiFetchBlob(`/comprobantes-aspersion/${detalle.uuid}/kml/${k.uuid}`)).text()));
            const nombreXml = String(k.nombre || archivo).replace(/[<>&"]/g, "");
            enlaces.push(`<NetworkLink><name>${nombreXml}</name><Link><href>${archivo}</href></Link></NetworkLink>`);
          }
          zip.file("doc.kml", `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Recorridos ${detalle.numero}</name>${enlaces.join("")}</Document></kml>`);
        }
        const kmz = await zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.google-earth.kmz" });
        fd.append("kmz", kmz, `Recorrido-${detalle.numero}.kmz`);
      }
      const actualizado = await apiFetchFormData(`/comprobantes-aspersion/${c.uuid}/correo`, fd);
      setItems((prev) => prev.map((it) => (it.uuid === actualizado.uuid ? { ...it, correoEnviadoEn: actualizado.correoEnviadoEn } : it)));
      setDetalleModal((d) => (d?.comprobante?.uuid === actualizado.uuid ? { comprobante: actualizado, cargando: false } : d));
      alert(`Comprobante ${c.numero} enviado${detalle.kmlNombre ? " con el PDF y el KMZ del recorrido" : ""}.`);
    } catch (err) {
      alert(err.message);
    } finally {
      setProcesandoUuid("");
    }
  }

  async function aprobarDesdeDetalle(c) {
    if (await emitir(c)) {
      const detalle = await obtenerDetalle(c);
      if (detalle) setDetalleModal({ comprobante: detalle, cargando: false });
    }
  }

  // Devuelve un comprobante emitido a borrador para corregirlo (luego se vuelve a aprobar).
  async function volverABorrador(c) {
    if (!confirm(`¿Devolver ${c.numero} a borrador para editarlo? Se quita la aprobación y habrá que volver a aprobarlo (y reenviar el correo si ya se envió).`)) return;
    try {
      const actualizado = await apiFetch(`/comprobantes-aspersion/${c.uuid}/borrador`, { method: "POST" });
      setItems((prev) => prev.map((it) => (it.uuid === actualizado.uuid ? actualizado : it)));
      setDetalleModal((d) => (d?.comprobante?.uuid === actualizado.uuid ? { comprobante: actualizado, cargando: false } : d));
    } catch (err) {
      alert(err.message);
    }
  }

  // Anular reemplaza al borrado: el comprobante queda como histórico (con el
  // motivo y quién lo anuló) y su aspersión queda sin documento vigente, así
  // que desde ahí se puede regenerar un borrador.
  function abrirAnulacion(c) {
    setAnulacion({ comprobante: c, motivo: "", error: "" });
  }

  async function confirmarAnulacion() {
    const m = anulacion;
    if (!m) return;
    setAnulando(true);
    try {
      const actualizado = await apiFetch(`/comprobantes-aspersion/${m.comprobante.uuid}/anular`, {
        method: "POST",
        body: JSON.stringify({ motivo: m.motivo.trim() }),
      });
      setItems((prev) => prev.map((it) => (it.uuid === actualizado.uuid ? actualizado : it)));
      // Si estaba abierto el detalle de ese comprobante, se refresca con la anulación.
      setDetalleModal((d) => (d?.comprobante?.uuid === actualizado.uuid ? { comprobante: actualizado, cargando: false } : d));
      setAnulacion(null);
    } catch (err) {
      setAnulacion({ ...m, error: err.message });
    } finally {
      setAnulando(false);
    }
  }

  // Crea un borrador nuevo con los datos del anulado (la aspersión no se vuelve
  // a ejecutar). El anulado se conserva para auditoría.
  async function regenerar(c) {
    if (
      !confirm(
        `¿Regenerar un borrador desde ${c.numero}? Se copiarán los datos de la aplicación y el comprobante anulado se conserva como histórico.`,
      )
    ) {
      return;
    }
    setProcesandoUuid(c.uuid);
    try {
      const nuevo = await apiFetch(`/comprobantes-aspersion/${c.uuid}/regenerar`, { method: "POST", body: JSON.stringify({}) });
      await load();
      setDetalleModal({ comprobante: nuevo, cargando: false });
    } catch (err) {
      setError(err.message);
      alert(err.message);
    } finally {
      setProcesandoUuid("");
    }
  }

  return (
    <RequirePermission code="menu.sanidad_vegetal.comprobantes_aspersion">
      {pedirFirma && (
        <FirmaDibujoModal
          texto="Es la primera vez que apruebas un comprobante: dibuja tu firma. Quedará guardada en tu perfil y no se volverá a pedir."
          onGuardar={(dataUrl) => pedirFirma.resolve(dataUrl)}
          onCancelar={() => pedirFirma.resolve(null)}
        />
      )}
      <div className="px-2 px-md-3 py-2">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div>
            <h1 className="fw-bold h4 mb-1 d-flex align-items-center gap-2">
              <FiFileText /> Comprobante de aspersiones <InfoModulo titulo={"Comprobante de aspersiones"} secciones={[{"titulo": "Para qué sirve", "texto": "Se genera en borrador al ejecutar una aspersión. Complétalo y emítelo."}, {"titulo": "Qué incluye el PDF", "items": ["La mezcla y las hectáreas.", "El piloto.", "Los galones.", "Quién ejecutó la aspersión."]}]} />
            </h1>
            <p className="text-secondary small mb-0">
              Se genera en borrador al ejecutar una aspersión. Complétalo y emítelo; el PDF muestra la mezcla, las hectáreas, el
              piloto, los galones y quién ejecutó.
            </p>
          </div>
        </div>

        <ul className="nav nav-tabs mb-3">
          {[["comprobantes", "Comprobantes"], ["ciclos", "Ciclos"], ["indicadores", "Indicadores"]].map(([key, label]) => (
            <li key={key} className="nav-item">
              <button type="button" className={`nav-link ${pestana === key ? "active fw-semibold" : "text-secondary"}`} onClick={() => setPestana(key)}>
                {label}
              </button>
            </li>
          ))}
        </ul>

        {pestana === "ciclos" && <CiclosAspersion />}
        {pestana === "indicadores" && <IndicadoresAspersion onVerCiclos={() => setPestana("ciclos")} />}

        {pestana === "comprobantes" && (
        <>
        <div className="card border-0 rounded-2 mb-3" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
          <form className="card-body p-3 row g-2 align-items-end" onSubmit={aplicarFiltros}>
            <div className="col-12 col-md-2">
              <label className="form-label small mb-1">Buscar</label>
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white">
                  <FiSearch />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="N.°, piloto, finca o mezcla"
                  value={filtros.search}
                  onChange={(e) => setFiltros((f) => ({ ...f, search: e.target.value }))}
                />
              </div>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small mb-1">Finca</label>
              <select
                className="form-select form-select-sm rounded-3"
                value={filtros.fincaUuid}
                onChange={(e) => setFiltros((f) => ({ ...f, fincaUuid: e.target.value }))}
              >
                <option value="">Todas</option>
                {fincas.map((f) => (
                  <option key={f.uuid} value={f.uuid}>
                    {f.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small mb-1">Semana</label>
              <select
                className="form-select form-select-sm rounded-3"
                value={filtros.semanaUuid}
                onChange={(e) => setFiltros((f) => ({ ...f, semanaUuid: e.target.value }))}
              >
                <option value="">Todas</option>
                {semanas.map((s) => (
                  <option key={s.uuid} value={s.uuid}>
                    {s.codigo}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-3">
              <label className="form-label small mb-1">Fecha de aspersión</label>
              <div className="input-group input-group-sm">
                <input
                  type="date"
                  className="form-control"
                  title="Desde"
                  value={filtros.desde}
                  max={filtros.hasta || undefined}
                  onChange={(e) => setFiltros((f) => ({ ...f, desde: e.target.value }))}
                />
                <span className="input-group-text bg-white px-1">a</span>
                <input
                  type="date"
                  className="form-control"
                  title="Hasta"
                  value={filtros.hasta}
                  min={filtros.desde || undefined}
                  onChange={(e) => setFiltros((f) => ({ ...f, hasta: e.target.value }))}
                />
              </div>
            </div>
            <div className="col-6 col-md-1">
              <label className="form-label small mb-1">Estado</label>
              <select
                className="form-select form-select-sm rounded-3"
                value={filtros.estado}
                onChange={(e) => setFiltros((f) => ({ ...f, estado: e.target.value }))}
              >
                <option value="">Todos</option>
                <option value="BORRADOR">Borrador</option>
                <option value="EMITIDO">Emitido</option>
                <option value="ANULADO">Anulado</option>
              </select>
            </div>
            <div className="col-12 col-md-2 d-flex gap-2">
              <button type="submit" className="btn btn-brand btn-sm rounded-3">
                Filtrar
              </button>
              {puedeEliminar && (
                <button
                  type="button"
                  className={`btn btn-sm rounded-3 text-nowrap ${verEliminados ? "btn-danger" : "btn-outline-secondary"}`}
                  onClick={alternarEliminados}
                  title="Ver los comprobantes eliminados para restaurarlos"
                >
                  <FiTrash2 size={13} className="me-1" />
                  {verEliminados ? "Viendo eliminados" : "Ver eliminados"}
                </button>
              )}
              {(Object.values(aplicados).some(Boolean) || Object.values(filtros).some(Boolean)) && (
                <button type="button" className="btn btn-sm btn-link text-secondary text-decoration-none" onClick={limpiarFiltros}>
                  Limpiar
                </button>
              )}
            </div>
          </form>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        {/* Misma vista que la tabla de Programación de Aspersiones. */}
        <div className="card border-0 rounded-2 overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,.06)" }}>
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0 align-middle text-nowrap text-center tabla-tarjetas-movil" style={{ fontSize: "0.72rem" }}>
              <thead>
                <tr className="table-light text-secondary" style={{ borderBottom: "1px solid #e9ecef" }}>
                  <th className="fw-medium">Número</th>
                  <th className="fw-medium text-nowrap">Semana</th>
                  <th className="fw-medium text-nowrap" title="Fecha en que estaba programada la aspersión">Fecha</th>
                  <th className="fw-medium">Finca</th>
                  <th className="fw-medium">Mezcla</th>
                  <th className="fw-medium text-nowrap">Vehículo</th>
                  <th className="fw-medium text-nowrap">Ha aplicadas</th>
                  <th className="fw-medium">Estado</th>
                  <th className="fw-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary py-3 small">
                      Cargando...
                    </td>
                  </tr>
                )}
                {!loading && items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary py-3 small">
                      No hay comprobantes. Se crean automáticamente al ejecutar una aspersión.
                    </td>
                  </tr>
                )}
                {!loading &&
                  items.map((c) => {
                    const borrador = c.estado === "BORRADOR";
                    const anulado = c.estado === "ANULADO";
                    const ocupado = procesandoUuid === c.uuid;
                    return (
                      <tr
                        key={c.uuid}
                        style={{ cursor: verEliminados ? "default" : "pointer", opacity: anulado || verEliminados ? 0.7 : 1 }}
                        title={verEliminados ? `Eliminado el ${fmtFecha(c.deletedAt)}` : "Ver el detalle de la aspersión"}
                        onClick={() => !verEliminados && abrirDetalle(c)}
                      >
                        <td data-label="Número" className="text-secondary">{c.numero}</td>
                        <td data-label="Semana" className="fw-medium text-nowrap">{c.aspersion?.semana?.codigo || "—"}</td>
                        <td data-label="Fecha de aplicación" className="text-nowrap" title={`Ejecución registrada: ${fmtFecha(c.ejecutadoEn)}`}>
                          {c.aspersion?.fecha ? new Date(`${String(c.aspersion.fecha).slice(0, 10)}T12:00:00-05:00`).toLocaleDateString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium" }) : fmtFecha(c.ejecutadoEn)}
                        </td>
                        <td data-label="Finca">{c.aspersion?.finca?.nombre || "—"}</td>
                        <td data-label="Mezcla" className="text-secondary text-start" style={{ lineHeight: 1.2, whiteSpace: "normal", minWidth: 200, maxWidth: 300 }}>{c.aspersion?.mezcla?.nombre || c.aspersion?.mezcla?.codigo || "—"}</td>
                        <td data-label="Vehículo" className="text-secondary text-nowrap">{MEDIO_LABEL[c.medio] || "—"}</td>
                        <td data-label="Ha aplicadas" className="text-secondary">{c.hectareasAplicadas != null ? Number(c.hectareasAplicadas).toFixed(2) : "—"}</td>
                        <td data-label="Estado">
                          <EstadoBadge estado={c.estado} />
                        </td>
                        <td className="celda-acciones" onClick={(e) => e.stopPropagation()} style={{ cursor: "default" }}>
                          <div className="d-flex justify-content-center gap-1 flex-nowrap">
                          {verEliminados ? (
                            <button type="button" className="btn btn-sm btn-link p-1 d-inline-flex align-items-center gap-1 text-success text-decoration-none" title="Restaurar el comprobante" disabled={ocupado} onClick={() => restaurar(c)}>
                              <FiRefreshCcw size={15} /> Restaurar
                            </button>
                          ) : (
                          <>
                          <button type="button" className="btn btn-sm btn-link p-1 d-inline-flex text-secondary" title="Ver PDF" onClick={() => verPdf(c)}>
                            <FiEye size={15} />
                          </button>
                          {c.estado === "EMITIDO" && puedeEmitir && (
                            <button
                              type="button"
                              className="btn btn-sm btn-link p-1 d-inline-flex"
                              style={{ color: c.correoEnviadoEn ? "#16a34a" : "#64748b" }}
                              title={c.correoEnviadoEn ? `Enviado el ${new Date(c.correoEnviadoEn).toLocaleString("es-CO")} — enviar de nuevo` : "Enviar por correo (PDF + KMZ)"}
                              disabled={procesandoUuid === c.uuid}
                              onClick={() => enviarCorreo(c)}
                            >
                              <FiMail size={15} />
                            </button>
                          )}
                          {c.estado === "EMITIDO" && puedeEmitir && (
                            <button type="button" className="btn btn-sm btn-link p-1 d-inline-flex text-warning" title="Devolver a borrador para editarlo" disabled={ocupado} onClick={() => volverABorrador(c)}>
                              <FiCornerUpLeft size={15} />
                            </button>
                          )}
                          {borrador && puedeEditar && (
                            <button type="button" className="btn btn-sm btn-link p-1 d-inline-flex text-secondary" title="Editar" onClick={() => abrirEdicionConDetalle(c)}>
                              <FiEdit2 size={15} />
                            </button>
                          )}
                          {!anulado && puedeAnular && (
                            <button
                              type="button"
                              className="btn btn-sm btn-link p-1 d-inline-flex"
                              style={{ color: "#dc2626" }}
                              title="Anular comprobante"
                              disabled={ocupado}
                              onClick={() => abrirAnulacion(c)}
                            >
                              <FiXCircle size={15} />
                            </button>
                          )}
                          {anulado && c.puedeRegenerar && puedeAnular && (
                            <button
                              type="button"
                              className="btn btn-sm btn-link p-1 d-inline-flex"
                              style={{ color: "#166534" }}
                              title="Regenerar borrador desde este comprobante anulado"
                              disabled={ocupado}
                              onClick={() => regenerar(c)}
                            >
                              <FiRotateCcw size={15} />
                            </button>
                          )}
                          {puedeEliminar && (
                            <button type="button" className="btn btn-sm btn-link p-1 d-inline-flex text-danger" title="Eliminar comprobante" disabled={ocupado} onClick={() => eliminar(c)}>
                              <FiTrash2 size={15} />
                            </button>
                          )}
                          </>
                          )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-3">
          <span className="small text-secondary">
            Página {meta.page} de {meta.totalPages} ({meta.total} comprobante(s))
          </span>
          {meta.totalPages > 1 && (
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-sm btn-outline-secondary rounded-3" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Anterior
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary rounded-3"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              >
                Siguiente
              </button>
            </div>
          )}
        </div>

        {detalleModal && (
          <DetalleComprobanteModal
            comprobante={detalleModal.comprobante}
            cargando={detalleModal.cargando}
            onClose={() => setDetalleModal(null)}
            onAprobar={puedeEmitir ? aprobarDesdeDetalle : undefined}
            aprobando={procesandoUuid === detalleModal.comprobante.uuid}
            onEnviar={puedeEmitir ? enviarCorreo : undefined}
            enviando={procesandoUuid === detalleModal.comprobante.uuid}
          />
        )}

        {edicion && (
          <ModalShell title={`Editar comprobante ${edicion.comprobante.numero}`} onClose={() => setEdicion(null)} width="60rem">
            <div className="rounded-3 p-2 mb-3 small" style={{ backgroundColor: "#f0fdf4" }}>
              <div>
                <strong>{edicion.comprobante.aspersion?.finca?.nombre}</strong> ·{" "}
                {edicion.comprobante.aspersion?.mezcla?.nombre || edicion.comprobante.aspersion?.mezcla?.codigo}
              </div>
              <div className="text-secondary">
                {num(edicion.comprobante.hectareasProgramadas)} ha programadas · aspersión {edicion.comprobante.aspersion?.numero}
              </div>
              <div className="text-secondary mt-1">
                Insumos: {(edicion.comprobante.insumos || []).map((i) => i.nombre).join(" · ") || "—"}
              </div>
            </div>
            {edicion.error && <div className="alert alert-danger py-2 small">{edicion.error}</div>}
            <div className="row g-2 align-items-end">
              <div className="col-12 small fw-semibold text-success border-bottom pb-1 mt-3">Equipo de aplicación</div>
              <div className="col-md-3">
                <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Aplicado con</label>
                <select
                  className="form-select form-select-sm rounded-3"
                  value={edicion.medio}
                  onChange={(e) => setEdicion((m) => ({ ...m, medio: e.target.value }))}
                >
                  <option value="">—</option>
                  <option value="AVION">Avión</option>
                  <option value="DRON">Dron</option>
                  <option value="TERRESTRE">Terrestre</option>
                </select>
              </div>
              {/* Con dron: un piloto y un dron, o dividida entre varios equipos (no en comprobantes de varias partes por días). */}
              {edicion.medio === "DRON" && (edicion.comprobante.partes || []).length <= 1 && (
                <div className="col-12 d-flex align-items-center">
                  <span className="small fw-medium">{edicion.equipos ? "Dividida entre varios pilotos y drones" : "Un piloto y un dron"}</span>
                  <button
                    type="button"
                    className="btn btn-sm btn-link ms-auto p-0 text-decoration-none"
                    onClick={() =>
                      setEdicion((m) =>
                        m.equipos
                          ? { ...m, equipos: null }
                          : {
                              ...m,
                              equipos: [
                                nuevoEquipo({ pilotoColaboradorUuid: m.pilotoColaboradorUuid, piloto: m.piloto, aeronave: m.aeronave, asistentesUuids: [...(m.asistentesUuids || [])] }),
                                nuevoEquipo({ asistentesUuids: [...(m.asistentesUuids || [])] }),
                              ],
                            },
                      )
                    }
                  >
                    {edicion.equipos ? "Volver a un solo equipo" : "Dividir entre varios pilotos / drones"}
                  </button>
                </div>
              )}
              {edicion.medio === "DRON" && edicion.equipos ? (
                <div className="col-12">
                  <EquiposAspersion equipos={edicion.equipos} onChange={(equipos) => setEdicion((m) => ({ ...m, equipos }))} drones={drones} hectareasTotal={Number(edicion.hectareasAplicadas) || 0} />
                  {!(edicion.comprobante.equipos || []).length && <div className="small text-secondary mt-1">Guarda el borrador para subir el KML de cada equipo.</div>}
                </div>
              ) : (
                <div className="col-12">
                  <PilotoAsistentes medio={edicion.medio} valor={edicion} onChange={(patch) => setEdicion((m) => ({ ...m, ...patch }))} />
                </div>
              )}
<div className="col-12 small fw-semibold text-success border-bottom pb-1 mt-3">Aplicación</div>
                            <div className="col-md-3">
                <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Hectáreas aplicadas *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-control form-control-sm rounded-3"
                  value={edicion.hectareasAplicadas}
                  disabled
                  title="Dato de la ejecución: no se edita en el borrador"
                  onChange={(e) => setEdicion((m) => ({ ...m, hectareasAplicadas: e.target.value }))}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Galones totales</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="form-control form-control-sm rounded-3"
                  value={edicion.galonesTotales}
                  disabled={!vacio("galonesTotales")}
                  title={vacio("galonesTotales") ? "No se registró al ejecutar: puedes completarlo" : "Dato de la ejecución: no se edita en el borrador"}
                  onChange={(e) => setEdicion((m) => ({ ...m, galonesTotales: e.target.value }))}
                />
              </div>
              {edicion.medio !== "TERRESTRE" && !(edicion.medio === "DRON" && edicion.equipos) && (
              <div className="col-md-3">
                <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">{edicion.medio === "DRON" ? "Dron" : "Aeronave"}</label>
                {edicion.medio === "DRON" ? (
                  <select className="form-select form-select-sm rounded-3" value={edicion.aeronave} onChange={(e) => setEdicion((m) => ({ ...m, aeronave: e.target.value }))}>
                    <option value="">Elige el dron</option>
                    {/* El valor guardado se conserva aunque no esté en la lista (p. ej. escrito antes a mano). */}
                    {edicion.aeronave && !(drones || []).some((d) => d.nombre === edicion.aeronave) && <option value={edicion.aeronave}>{edicion.aeronave}</option>}
                    {(drones || []).map((d) => (
                      <option key={d.uuid} value={d.nombre}>
                        {d.nombre}
                        {d.codigo ? ` (${d.codigo})` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    maxLength={150}
                    className="form-control form-control-sm rounded-3"
                    value={edicion.aeronave}
                    disabled
                    title="Dato de la ejecución: no se edita en el borrador"
                    onChange={(e) => setEdicion((m) => ({ ...m, aeronave: e.target.value }))}
                  />
                )}
              </div>
              )}
              <div className="col-md-3">
                <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Volumen (gal/ha)</label>
                <input
                  type="number"
                  step="0.01" min="0"
                  className="form-control form-control-sm rounded-3"
                  value={edicion.volumenAplicacionHa}
                  disabled={!vacio("volumenAplicacionHa")}
                  title={vacio("volumenAplicacionHa") ? "No se registró al ejecutar: puedes completarlo" : "Dato de la ejecución: no se edita en el borrador"}
                  onChange={(e) => setEdicion((m) => ({ ...m, volumenAplicacionHa: e.target.value }))}
                />
              </div>
              {/* Dividida entre equipos: el clima y el horario se registran en cada equipo. */}
              {!(edicion.medio === "DRON" && edicion.equipos) && (
                <>
                <div className="col-12 small fw-semibold text-success border-bottom pb-1 mt-3">Clima y horario</div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Viento (km/h)</label>
                  <input
                    type="number"
                    step="0.1" min="0"
                    className="form-control form-control-sm rounded-3"
                    value={edicion.velocidadViento}
                    onChange={(e) => setEdicion((m) => ({ ...m, velocidadViento: e.target.value }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Temp. inicial (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm rounded-3"
                    value={edicion.temperaturaInicial}
                    onChange={(e) => setEdicion((m) => ({ ...m, temperaturaInicial: e.target.value }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Temp. final (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm rounded-3"
                    value={edicion.temperaturaFinal}
                    onChange={(e) => setEdicion((m) => ({ ...m, temperaturaFinal: e.target.value }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Humedad final (%)</label>
                  <input
                    type="number"
                    step="0.1" min="0" max="100"
                    className="form-control form-control-sm rounded-3"
                    value={edicion.humedadRelativaFinal}
                    onChange={(e) => setEdicion((m) => ({ ...m, humedadRelativaFinal: e.target.value }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Hora inicio</label>
                  <HoraMilitar
                    value={edicion.horaInicio}
                    onChange={(v) => setEdicion((m) => ({ ...m, horaInicio: v }))}
                  />
                </div>
                <div className="col-md-2">
                  <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Hora final</label>
                  <HoraMilitar
                    value={edicion.horaFinal}
                    onChange={(v) => setEdicion((m) => ({ ...m, horaFinal: v }))}
                  />
                </div>
                </>
              )}
              <div className="col-12 small fw-semibold text-success border-bottom pb-1 mt-3">Reporte operacional de fumigación</div>
              {[
                ...(edicion.medio === "TERRESTRE" ? [] : [["alturaVuelo", "Altura de vuelo", "text", "col-md-3", "Ej. Promedio 4 metros"]]),
                ["anchoDeposicion", "Ancho de deposición (m)", "number", "col-md-3", ""],
                ["tiempoReentrada", "Tiempo de reentrada (h)", "number", "col-md-3", ""],
                ["tiempoCarencia", "Tiempo de carencia (h)", "number", "col-md-3", ""],
              ].map(([k, label, tipo, col, ph]) => (
                <div key={k} className={col}>
                  <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">{label}</label>
                  <input type={tipo} min={tipo === "number" ? "0" : undefined} className="form-control form-control-sm rounded-3" placeholder={ph} value={edicion[k]} onChange={(e) => setEdicion((m) => ({ ...m, [k]: e.target.value }))} />
                </div>
              ))}
              <div className="col-md-6">
                <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Manipuladores de plaguicidas</label>
                <ManipuladoresPicker valor={edicion.manipuladores} onChange={(v) => setEdicion((m) => ({ ...m, manipuladores: v }))} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-medium mb-1 text-nowrap text-truncate d-block">Observaciones</label>
                <textarea
                  className="form-control form-control-sm rounded-3"
                  rows={2}
                  maxLength={1000}
                  value={edicion.observaciones}
                  onChange={(e) => setEdicion((m) => ({ ...m, observaciones: e.target.value }))}
                />
              </div>
              {/* Terrestre: sin recorrido KML. El KML se guarda apenas se sube (no espera al botón Guardar). */}
              {edicion.medio !== "TERRESTRE" && (
                <div className="col-12 mt-3">
                  <RecorridoKml comprobante={edicion.comprobante} editable onCambio={(act) => setEdicion((m) => ({ ...m, comprobante: act }))} />
                </div>
              )}
            </div>
            <div className="d-flex justify-content-end gap-2 mt-3">
              <button type="button" className="btn btn-sm btn-link text-secondary text-decoration-none" onClick={() => setEdicion(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-brand btn-sm rounded-3" disabled={guardando} onClick={() => guardarEdicion()}>
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </ModalShell>
        )}

        {anulacion && (
          <ModalShell title={`Anular comprobante ${anulacion.comprobante.numero}`} onClose={() => setAnulacion(null)} width="32rem">
            <p className="small text-secondary mb-2">
              El comprobante no se borra: queda registrado como <strong>anulado</strong> con el motivo y quién lo hizo. La
              aspersión seguirá ejecutada y desde ese registro podrás <strong>regenerar un borrador</strong> con los mismos datos.
            </p>
            <label className="form-label small fw-medium mb-1">Motivo de la anulación *</label>
            <textarea
              className="form-control form-control-sm rounded-3"
              rows={3}
              maxLength={500}
              autoFocus
              value={anulacion.motivo}
              onChange={(e) => setAnulacion((m) => ({ ...m, motivo: e.target.value }))}
            />
            <div className="form-text">Mínimo 5 caracteres. Queda guardado en el comprobante.</div>
            {anulacion.error && <div className="alert alert-danger py-2 small mt-2">{anulacion.error}</div>}
            <div className="d-flex justify-content-end gap-2 mt-3">
              <button type="button" className="btn btn-sm btn-link text-secondary text-decoration-none" onClick={() => setAnulacion(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger rounded-3"
                disabled={anulando || anulacion.motivo.trim().length < 5}
                onClick={() => confirmarAnulacion()}
              >
                {anulando ? "Anulando..." : "Anular comprobante"}
              </button>
            </div>
          </ModalShell>
        )}
        </>
        )}
      </div>
    </RequirePermission>
  );
}
