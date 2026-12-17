"use client";

import { useEffect, useState } from "react";
import { FiPlus, FiEdit2, FiTrash2, FiCheckCircle, FiX, FiFileText, FiEye } from "react-icons/fi";
import { apiFetch, apiFetchFormData, apiFetchTodos, apiFetchBlob } from "@/lib/api";
import { hasPermission } from "@/lib/auth";
import RequirePermission from "@/components/RequirePermission";
import ModalShell from "@/components/ModalShell";
import InfoModulo from "@/components/InfoModulo";
import OrdenChecklist, { CALIFICACIONES } from "@/components/mantenimiento/OrdenChecklist";
import OrdenHallazgos from "@/components/mantenimiento/OrdenHallazgos";
import OrdenServicio from "@/components/mantenimiento/OrdenServicio";
import { AYUDA_ORDENES } from "@/lib/ayudaEquipos";
import { TIPOS_MANTENIMIENTO, PRIORIDADES, ESTADOS_ORDEN, Insignia, TextoPrioridad, etiqueta, formatoFecha, hoyIso, dinero } from "@/lib/mantenimiento";

const clave = () => Math.random().toString(36).slice(2);
// Lectura que se pide al ejecutar según la periodicidad del plan (por días o meses basta la fecha de ejecución).
// Kilometraje y horómetro del tablero al terminar un mantenimiento (opcionales: se llenan solo si el equipo los tiene).
function LecturasCierre({ equipo, km, horas, onChange, col = "col-6" }) {
  const ult = (v, u) => (v != null && v !== "" ? `Última: ${Number(v).toLocaleString("es-CO")} ${u}` : "");
  // Solo la lectura que usa el equipo (Equipos → «Lectura que usa»); sin equipo elegido no se muestra nada.
  const medicion = equipo?.medicion || (equipo ? "AMBOS" : "NINGUNA");
  const conKm = medicion === "KM" || medicion === "AMBOS";
  const conHoras = medicion === "HORAS" || medicion === "AMBOS";
  const ancho = conKm && conHoras ? col : "col-12 col-sm-6";
  return (
    <>
      {conKm && (
        <div className={ancho}>
          <label className="form-label small fw-medium mb-1">Kilometraje al terminar (km)</label>
          <input type="number" min="0" step="any" className="form-control form-control-sm rounded-3" value={km} placeholder={ult(equipo?.kilometraje, "km")} onChange={(e) => onChange({ lecturaKm: e.target.value })} />
        </div>
      )}
      {conHoras && (
        <div className={ancho}>
          <label className="form-label small fw-medium mb-1">Horómetro al terminar (h)</label>
          <input type="number" min="0" step="any" className="form-control form-control-sm rounded-3" value={horas} placeholder={ult(equipo?.horometro, "h")} onChange={(e) => onChange({ lecturaHoras: e.target.value })} />
        </div>
      )}
    </>
  );
}

// Lecturas opcionales (p. ej. una planta eléctrica no tiene kilometraje): vacío = no se registra.
const numLectura = (v) => (String(v ?? "").trim() === "" ? null : Number(String(v).replace(",", ".")));

const vacio = () => ({
  equipoUuid: "",
  planUuid: "",
  programacionUuid: "",
  tipo: "PREVENTIVO",
  descripcion: "",
  fecha: hoyIso(),
  responsableUuid: "",
  almacenUuid: "",
  estado: "ABIERTA",
  prioridad: "MEDIA",
  observaciones: "",
  detalles: [],
  manoObra: [],
  servicios: [],
  // Solo al registrar un mantenimiento ya hecho: quién lo hizo (interno o un proveedor) y cuándo empezó.
  ejecutorTipo: "INTERNO",
  proveedorUuid: "",
  tecnicoResponsable: "",
  fechaInicio: "",
  recibidoPor: "",
});
// Borrador del «Registrar mantenimiento realizado» en el navegador: si se cierra la pestaña, se apaga el equipo o se va la luz,
// al volver a abrir el formulario se recupera lo escrito (los archivos de evidencia no se pueden guardar y hay que elegirlos de nuevo).
const CLAVE_BORRADOR = "corbana:borrador-mantenimiento-realizado";
const leerBorrador = () => {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_BORRADOR) || "null");
  } catch {
    return null;
  }
};
const borrarBorrador = () => {
  try {
    localStorage.removeItem(CLAVE_BORRADOR);
  } catch {}
};
const num = (v) => Number(String(v ?? "").replace(",", ".")) || 0;

// Órdenes de trabajo de mantenimiento: repuestos (salen del inventario al cerrar), mano de obra y servicios externos. Al cerrar, la
// programación de origen queda completada y, si el plan es por días/meses, se agenda la siguiente.
export default function OrdenesMantenimientoPage() {
  const [items, setItems] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [planes, setPlanes] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [repuestos, setRepuestos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [filtros, setFiltros] = useState({ equipoUuid: "", estado: "", tipo: "", search: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [cierre, setCierre] = useState(null); // { orden, almacenUuid, observaciones }
  const [expandidas, setExpandidas] = useState([]); // órdenes con el trabajo desplegado en la tabla
  const [eleccion, setEleccion] = useState(false); // «Nueva orden»: ¿registrar un mantenimiento ya hecho o abrir una orden?
  const [nuevoEquipo, setNuevoEquipo] = useState(null); // { codigo, nombre, marca, modelo, serie } mientras se crea desde la orden
  const [nuevoProveedor, setNuevoProveedor] = useState(null); // { nombre, identificacion }
  const [creandoCatalogo, setCreandoCatalogo] = useState(false);

  async function load(f = filtros) {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ limit: "100" });
      Object.entries(f).forEach(([k, v]) => v && qs.set(k, v));
      const { items: rows } = await apiFetchTodos(`/inventarios/ordenes-mantenimiento?${qs}`);
      setItems(rows);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    Promise.all([
      apiFetchTodos("/inventarios/equipos?limit=100"),
      apiFetchTodos("/inventarios/planes-mantenimiento?limit=100&estado=true"),
      apiFetch("/users?limit=100").catch(() => ({ items: [] })),
      apiFetch("/inventarios/almacenes?limit=100&estado=true"),
      // Los repuestos primero; el resto del catálogo también se puede usar en una orden.
      apiFetchTodos("/inventarios/articulos?limit=100&estado=true"),
      apiFetch("/inventarios/proveedores?limit=100").catch(() => ({ items: [] })),
    ])
      .then(([e, p, u, a, art, prov]) => {
        setEquipos(e.items || []);
        setPlanes(p.items || []);
        setUsuarios(u.items || []);
        setAlmacenes(a.items || []);
        setRepuestos([...(art.items || [])].sort((x, y) => (x.categoria?.tipo === "REPUESTO" ? 0 : 1) - (y.categoria?.tipo === "REPUESTO" ? 0 : 1) || x.nombre.localeCompare(y.nombre)));
        setProveedores(prov.items || []);
        // Desde Programaciones: ?nueva=1&programacionUuid=...&equipoUuid=...&planUuid=... abre la orden ya llena.
        const params = new URLSearchParams(window.location.search);
        if (params.get("nueva")) {
          const plan = (p.items || []).find((x) => x.uuid === params.get("planUuid"));
          // «Ejecutar» desde un plan o una programación: el mantenimiento ya se hizo, así que la orden se guarda y se cierra
          // (sin preguntar el estado), con su fecha de ejecución, la lectura del tablero (planes por km u horas) y la evidencia.
          setModal({
            editing: null,
            ejecutar: true,
            evidencias: [],
            form: {
              ...vacio(),
              lecturaKm: "",
              lecturaHoras: "",
              equipoUuid: params.get("equipoUuid") || "",
              planUuid: params.get("planUuid") || "",
              programacionUuid: params.get("programacionUuid") || "",
              tipo: plan?.tipo || "PREVENTIVO",
              descripcion: plan?.nombre || "",
              almacenUuid: (a.items || []).length === 1 ? a.items[0].uuid : "",
            },
          });
        }
      })
      .catch((err) => setError(err.message));
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const planElegido = modal?.ejecutar ? planes.find((p) => p.uuid === modal.form.planUuid) : null;
  const plantillaUuid = planElegido?.plantilla?.uuid || "";
  useEffect(() => {
    if (!modal?.ejecutar) return;
    if (!plantillaUuid) {
      if (modal.checklist) setModal((m) => ({ ...m, checklist: null, checklistDe: "" }));
      return;
    }
    if (modal.checklistDe === plantillaUuid) return;
    let vivo = true;
    apiFetch(`/inventarios/checklist-plantillas/${plantillaUuid}`)
      .then((p) => {
        if (!vivo) return;
        // Mismo orden en que la orden copia los ítems de la plantilla (sección y orden), para emparejarlos al guardar.
        const items = (p.secciones || []).flatMap((sec) => sec.items.map((descripcion) => ({ key: clave(), seccion: sec.seccion, descripcion, calificacion: "", observaciones: "" })));
        setModal((m) => (m ? { ...m, checklist: items, checklistDe: plantillaUuid, checklistNombre: p.nombre } : m));
      })
      .catch((err) => vivo && setFormError(`No se pudo cargar el checklist del plan: ${err.message}`));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal?.ejecutar, plantillaUuid]);
  // Guarda el borrador mientras se escribe (solo al registrar un mantenimiento nuevo ya hecho).
  useEffect(() => {
    if (!modal?.borrador) return; // solo el registro abierto desde «Nueva orden» (no el que viene de un plan)
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          CLAVE_BORRADOR,
          JSON.stringify({ guardadoEn: new Date().toISOString(), form: modal.form, checklist: modal.checklist || null, checklistDe: modal.checklistDe || "", checklistNombre: modal.checklistNombre || "" }),
        );
      } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [modal?.borrador, modal?.form, modal?.checklist, modal?.checklistDe, modal?.checklistNombre]);

  const setItemChecklist = (key, patch) => setModal((m) => ({ ...m, checklist: m.checklist.map((i) => (i.key === key ? { ...i, ...patch } : i)) }));

  function cambiarFiltro(patch) {
    const f = { ...filtros, ...patch };
    setFiltros(f);
    load(f);
  }

  // `ejecutar`: el mantenimiento ya se hizo; la orden se crea y se cierra de una vez, con quién lo hizo y la evidencia.
  async function abrir(orden, ejecutar = false) {
    setFormError("");
    setEleccion(false);
    setNuevoEquipo(null);
    setNuevoProveedor(null);
    if (!orden) {
      const almacenUuid = almacenes.length === 1 ? almacenes[0].uuid : "";
      const borrador = ejecutar ? leerBorrador() : null;
      setModal(
        ejecutar
          ? borrador?.form
            ? { editing: null, ejecutar: true, borrador: true, evidencias: [], borradorRecuperado: borrador.guardadoEn, form: { ...vacio(), ...borrador.form }, checklist: borrador.checklist || null, checklistDe: borrador.checklistDe || "", checklistNombre: borrador.checklistNombre || "" }
            : { editing: null, ejecutar: true, borrador: true, evidencias: [], form: { ...vacio(), tipo: "CORRECTIVO", lecturaKm: "", lecturaHoras: "", almacenUuid } }
          : { editing: null, form: { ...vacio(), almacenUuid } },
      );
      return;
    }
    try {
      const o = await apiFetch(`/inventarios/ordenes-mantenimiento/${orden.uuid}`);
      setModal({
        editing: o,
        form: {
          equipoUuid: o.equipo?.uuid || "",
          planUuid: o.plan?.uuid || "",
          programacionUuid: o.programacion?.uuid || "",
          tipo: o.tipo,
          descripcion: o.descripcion || "",
          fecha: String(o.fecha).slice(0, 10),
          responsableUuid: o.responsable?.uuid || "",
          almacenUuid: o.almacen?.uuid || "",
          estado: o.estado,
          prioridad: o.prioridad,
          observaciones: o.observaciones || "",
          detalles: (o.detalles || []).map((d) => ({ key: clave(), articuloUuid: d.articulo?.uuid || "", cantidad: String(Number(d.cantidad)), costoUnitario: String(Number(d.costoUnitario || 0)) })),
          manoObra: (o.manoObra || []).map((m) => ({
            key: clave(),
            descripcion: m.descripcion,
            horas: String(Number(m.horas || 0)),
            costoHora: String(Number(m.costoHora || 0)),
            responsableUuid: m.responsable?.uuid || "",
          })),
          servicios: (o.servicios || []).map((s) => ({ key: clave(), descripcion: s.descripcion, proveedor: s.proveedor || "", costo: String(Number(s.costo || 0)) })),
        },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  const setForm = (patch) => setModal((m) => ({ ...m, form: { ...m.form, ...patch } }));

  async function crearEquipo() {
    const d = nuevoEquipo;
    if (!d.codigo.trim() || !d.nombre.trim()) return setFormError("Escribe el código y el nombre del equipo nuevo.");
    setCreandoCatalogo(true);
    setFormError("");
    try {
      const body = { codigo: d.codigo.trim(), nombre: d.nombre.trim(), medicion: d.medicion };
      for (const k of ["marca", "modelo", "serie"]) if (d[k].trim()) body[k] = d[k].trim();
      const eq = await apiFetch("/inventarios/equipos", { method: "POST", body: JSON.stringify(body) });
      setEquipos((l) => [...l, eq].sort((a, b) => String(a.codigo).localeCompare(String(b.codigo))));
      setForm({ equipoUuid: eq.uuid, planUuid: "" });
      setNuevoEquipo(null);
    } catch (err) {
      setFormError(`No se pudo crear el equipo: ${err.message}`);
    } finally {
      setCreandoCatalogo(false);
    }
  }

  async function crearProveedor() {
    const d = nuevoProveedor;
    if (!d.nombre.trim()) return setFormError("Escribe el nombre del proveedor nuevo.");
    setCreandoCatalogo(true);
    setFormError("");
    try {
      const body = { nombre: d.nombre.trim() };
      if (d.identificacion.trim()) body.identificacion = d.identificacion.trim();
      const p = await apiFetch("/inventarios/proveedores", { method: "POST", body: JSON.stringify(body) });
      setProveedores((l) => [...l, p].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setForm({ proveedorUuid: p.uuid });
      setNuevoProveedor(null);
    } catch (err) {
      setFormError(`No se pudo crear el proveedor: ${err.message}`);
    } finally {
      setCreandoCatalogo(false);
    }
  }
  const setLinea = (lista, key, patch) => setModal((m) => ({ ...m, form: { ...m.form, [lista]: m.form[lista].map((x) => (x.key === key ? { ...x, ...patch } : x)) } }));
  const agregar = (lista, fila) => setModal((m) => ({ ...m, form: { ...m.form, [lista]: [...m.form[lista], { key: clave(), ...fila }] } }));
  const quitar = (lista, key) => setModal((m) => ({ ...m, form: { ...m.form, [lista]: m.form[lista].filter((x) => x.key !== key) } }));

  const totales = modal
    ? {
        repuestos: modal.form.detalles.reduce((a, d) => a + num(d.cantidad) * num(d.costoUnitario), 0),
        manoObra: modal.form.manoObra.reduce((a, m) => a + num(m.horas) * num(m.costoHora), 0),
        servicios: modal.form.servicios.reduce((a, s) => a + num(s.costo), 0),
      }
    : null;

  async function guardar(e) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const f = modal.form;
      const body = {
        equipoUuid: f.equipoUuid,
        planUuid: f.planUuid || null,
        programacionUuid: f.programacionUuid || null,
        tipo: f.tipo,
        descripcion: f.descripcion,
        fecha: f.fecha,
        responsableUuid: f.responsableUuid || null,
        almacenUuid: f.almacenUuid || null,
        estado: f.estado,
        prioridad: f.prioridad,
        observaciones: f.observaciones || null,
        detalles: f.detalles.filter((d) => d.articuloUuid && num(d.cantidad) > 0).map((d) => ({ articuloUuid: d.articuloUuid, cantidad: num(d.cantidad), costoUnitario: num(d.costoUnitario) })),
        manoObra: f.manoObra
          .filter((m) => m.descripcion.trim())
          .map((m) => ({ descripcion: m.descripcion.trim(), horas: num(m.horas), costoHora: num(m.costoHora), responsableUuid: m.responsableUuid || null })),
        servicios: f.servicios.filter((s) => s.descripcion.trim()).map((s) => ({ descripcion: s.descripcion.trim(), proveedor: s.proveedor || null, costo: num(s.costo) })),
      };
      if (modal.ejecutar) {
        if (!modal.evidencias?.length) throw new Error("Sube la evidencia del mantenimiento (al menos una foto, PDF o video).");
        if (f.ejecutorTipo === "EXTERNO" && !f.proveedorUuid) throw new Error("Escoge el proveedor que hizo el mantenimiento (o créalo con «+ Nuevo»).");
        if (f.fechaInicio && f.fechaInicio > f.fecha) throw new Error("La fecha de inicio no puede ser posterior a la fecha en que se terminó.");
        const checklist = modal.checklist || [];
        if (checklist.length && !body.descripcion?.trim()) body.descripcion = planes.find((p) => p.uuid === f.planUuid)?.nombre || modal.checklistNombre || "Mantenimiento según checklist";
        if (checklist.some((i) => !i.calificacion)) throw new Error("Califica todos los ítems del checklist (o márcalos con «Todo satisfactorio»).");
        body.estado = "ABIERTA";
        if (f.fechaInicio) body.fecha = f.fechaInicio;
        const creada = await apiFetch("/inventarios/ordenes-mantenimiento", { method: "POST", body: JSON.stringify(body) });
        try {
          // Quién hizo el mantenimiento (va al Formato de ejecución del servicio).
          if (f.ejecutorTipo === "EXTERNO" || f.tecnicoResponsable.trim() || f.recibidoPor.trim() || f.fechaInicio) {
            await apiFetch(`/inventarios/ordenes-mantenimiento/${creada.uuid}/servicio`, {
              method: "PUT",
              body: JSON.stringify({
                ejecutorTipo: f.ejecutorTipo,
                proveedorUuid: f.ejecutorTipo === "EXTERNO" ? f.proveedorUuid : null,
                tecnicoResponsable: f.tecnicoResponsable.trim() || null,
                fechaInicio: f.fechaInicio || f.fecha,
                recibidoPor: f.recibidoPor.trim() || null,
                fechaAceptacion: f.recibidoPor.trim() ? f.fecha : null,
              }),
            });
          }
          // Checklist del plan: la orden nace con los ítems de la plantilla; se les pone la calificación diligenciada.
          if (checklist.length) {
            const enOrden = await apiFetch(`/inventarios/ordenes-mantenimiento/${creada.uuid}/checklist`);
            const items = (enOrden.items || []).map((it, i) => ({ uuid: it.uuid, calificacion: checklist[i]?.calificacion || "PENDIENTE", observaciones: checklist[i]?.observaciones?.trim() || null }));
            if (items.length) await apiFetch(`/inventarios/ordenes-mantenimiento/${creada.uuid}/checklist`, { method: "PUT", body: JSON.stringify({ items }) });
          }
          // Evidencia (fotos, PDF o video) a Google Drive.
          if (modal.evidencias?.length) {
            const fd = new FormData();
            modal.evidencias.forEach((a) => fd.append("archivos", a));
            fd.append("tipo", "FOTO");
            await apiFetchFormData(`/inventarios/ordenes-mantenimiento/${creada.uuid}/adjuntos`, fd);
          }
          await apiFetch(`/inventarios/ordenes-mantenimiento/${creada.uuid}/cerrar`, {
            method: "POST",
            body: JSON.stringify({
              almacenUuid: f.almacenUuid || null,
              fechaEjecucion: f.fecha,
              lecturaKm: numLectura(f.lecturaKm),
              lecturaHoras: numLectura(f.lecturaHoras),
            }),
          });
        } catch (err) {
          // La orden ya quedó creada (abierta): se recarga la lista para que se pueda completar y cerrar desde allí.
          load();
          throw new Error(`La orden ${creada.numero || ""} quedó creada pero sin cerrar: ${err.message}`);
        }
      } else if (modal.editing) await apiFetch(`/inventarios/ordenes-mantenimiento/${modal.editing.uuid}`, { method: "PUT", body: JSON.stringify(body) });
      else await apiFetch("/inventarios/ordenes-mantenimiento", { method: "POST", body: JSON.stringify(body) });
      if (modal.borrador) borrarBorrador();
      setModal(null);
      load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function cerrarOrden() {
    setSaving(true);
    setError("");
    try {
      await apiFetch(`/inventarios/ordenes-mantenimiento/${cierre.orden.uuid}/cerrar`, {
        method: "POST",
        body: JSON.stringify({
          almacenUuid: cierre.almacenUuid || null,
          observaciones: cierre.observaciones || null,
          lecturaKm: numLectura(cierre.lecturaKm),
          lecturaHoras: numLectura(cierre.lecturaHoras),
        }),
      });
      setCierre(null);
      load();
    } catch (err) {
      setCierre((c) => ({ ...c, error: err.message }));
    } finally {
      setSaving(false);
    }
  }

  async function eliminar(orden) {
    if (!confirm(`¿Eliminar la orden ${orden.numero}?`)) return;
    try {
      await apiFetch(`/inventarios/ordenes-mantenimiento/${orden.uuid}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const editable = !modal?.editing || !["CERRADA", "CANCELADA"].includes(modal.editing.estado);
  // Pestañas de una orden ya creada: General (el formulario), Checklist y Hallazgos. El formulario se oculta, no se desmonta, para no perder lo escrito.
  const tabOrden = modal?.editing ? modal.tab || "general" : "general";
  const irA = (tab) => setModal((m) => ({ ...m, tab }));
  const [generandoInforme, setGenerandoInforme] = useState(false);
  const [errorInforme, setErrorInforme] = useState("");

  // Informe del servicio (PDF): Formato de ejecución + Anexo técnico, armado en el navegador con los datos de la orden, su checklist, hallazgos, servicio y partes.
  // Se abre en una pestaña aparte (no se descarga). La pestaña se abre ya al hacer clic para que el navegador no la bloquee.
  async function descargarInforme(ordenFila) {
    const orden = ordenFila?.uuid ? ordenFila : modal?.editing;
    if (!orden) return;
    setErrorInforme("");
    setGenerandoInforme(true);
    const ventana = window.open("", "_blank");
    if (ventana) ventana.document.write("<p style='font-family:sans-serif;padding:24px;color:#475569'>Generando el informe del servicio...</p>");
    try {
      const base = `/inventarios/ordenes-mantenimiento/${orden.uuid}`;
      const [completa, equipo, servicio, checklist, partes] = await Promise.all([
        apiFetch(base),
        apiFetch(`/inventarios/equipos/${orden.equipo?.uuid}`),
        apiFetch(`${base}/servicio`),
        apiFetch(`${base}/checklist`),
        apiFetch(`/inventarios/equipos/${orden.equipo?.uuid}/partes`).then((r) => r.asignadas || []).catch(() => []),
      ]);
      const { verInformeServicioPdf, prepararImagenes } = await import("@/lib/informeMantenimientoPdf");
      const imagenes = await prepararImagenes(servicio?.adjuntos, (a) => apiFetchBlob(`/inventarios/ordenes-mantenimiento/adjuntos/${a.uuid}/archivo`));
      verInformeServicioPdf({ orden: completa, equipo, servicio, checklist, partes, imagenes }, ventana);
    } catch (err) {
      ventana?.close();
      setErrorInforme(err.message);
      if (!modal) alert(`No se pudo generar el informe: ${err.message}`);
    } finally {
      setGenerandoInforme(false);
    }
  }
  // Al ejecutar la fila es Fecha · Tipo (· Lectura): repartida en partes iguales, sin huecos.
  const colFila = !modal?.ejecutar ? "col-6 col-md-3" : "col-12 col-sm-4";
  const planesDelEquipo = modal ? planes.filter((p) => !modal.form.equipoUuid || p.equipo?.uuid === modal.form.equipoUuid) : [];

  return (
    <RequirePermission code="menu.inventarios.ordenes">
      <div className="px-2 px-md-3 py-2">
        <div className="mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <h1 className="fw-bold h3 mb-1">
              Órdenes de mantenimiento <InfoModulo titulo="Órdenes de mantenimiento: cómo funcionan" secciones={AYUDA_ORDENES} />
            </h1>
            <p className="text-secondary mb-0">Trabajos sobre los equipos: repuestos, mano de obra y servicios. Al cerrar, los repuestos salen del inventario.</p>
          </div>
          {hasPermission("inventario.ordenes.crear") && (
            <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setEleccion(true)}>
              <FiPlus /> Nueva orden
            </button>
          )}
        </div>

        <div className="card border-0 shadow-sm rounded-4 p-3 mb-3">
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4">
              <label className="form-label small fw-medium mb-1">Equipo</label>
              <select className="form-select form-select-sm rounded-3" value={filtros.equipoUuid} onChange={(e) => cambiarFiltro({ equipoUuid: e.target.value })}>
                <option value="">Todos</option>
                {equipos.map((eq) => (
                  <option key={eq.uuid} value={eq.uuid}>
                    {eq.codigo} — {eq.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small fw-medium mb-1">Estado</label>
              <select className="form-select form-select-sm rounded-3" value={filtros.estado} onChange={(e) => cambiarFiltro({ estado: e.target.value })}>
                <option value="">Todos</option>
                {ESTADOS_ORDEN.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label small fw-medium mb-1">Tipo</label>
              <select className="form-select form-select-sm rounded-3" value={filtros.tipo} onChange={(e) => cambiarFiltro({ tipo: e.target.value })}>
                <option value="">Todos</option>
                {TIPOS_MANTENIMIENTO.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label small fw-medium mb-1">Buscar</label>
              <input
                type="text"
                className="form-control form-control-sm rounded-3"
                placeholder="Número o descripción..."
                value={filtros.search}
                onChange={(e) => setFiltros((f) => ({ ...f, search: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && load()}
              />
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0 align-middle small">
              <thead className="table-light">
                <tr>
                  <th>Número</th>
                  <th>Fecha</th>
                  <th>Equipo</th>
                  <th>Trabajo</th>
                  <th>Tipo</th>
                  <th>Prioridad</th>
                  <th className="text-end">Costo</th>
                  <th>Estado</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary py-4">
                      Cargando...
                    </td>
                  </tr>
                )}
                {!loading && items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center text-secondary py-4">
                      No hay órdenes para los filtros seleccionados.
                    </td>
                  </tr>
                )}
                {!loading &&
                  items.map((o) => {
                    const abierta = !["CERRADA", "CANCELADA"].includes(o.estado);
                    return (
                      <tr key={o.uuid}>
                        <td className="fw-medium text-nowrap">{o.numero}</td>
                        <td className="text-nowrap">{formatoFecha(o.fecha)}</td>
                        <td style={{ minWidth: "11rem", maxWidth: "15rem" }}>
                          <div className="fw-medium">{o.equipo?.codigo}</div>
                          <div className="small text-secondary text-truncate" title={o.equipo?.nombre}>
                            {o.equipo?.nombre}
                          </div>
                        </td>
                        <td style={{ minWidth: "18rem" }}>
                          {/* Trabajo resumido a 2 líneas; clic para verlo completo. */}
                          {(() => {
                            const abiertaFila = expandidas.includes(o.uuid);
                            const largo = (o.descripcion || "").length > 160;
                            return (
                              <>
                                <div
                                  style={abiertaFila ? { whiteSpace: "pre-line" } : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                                  title={abiertaFila ? undefined : o.descripcion}
                                >
                                  {o.descripcion}
                                </div>
                                {largo && (
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm p-0 text-decoration-none small"
                                    onClick={() => setExpandidas((l) => (abiertaFila ? l.filter((x) => x !== o.uuid) : [...l, o.uuid]))}
                                  >
                                    {abiertaFila ? "Ver menos" : "Ver más"}
                                  </button>
                                )}
                                {o.plan && <div className="small text-secondary">Plan: {o.plan.nombre}</div>}
                              </>
                            );
                          })()}
                        </td>
                        <td className="text-nowrap">{etiqueta(TIPOS_MANTENIMIENTO, o.tipo)}</td>
                        <td className="text-nowrap">
                          <TextoPrioridad value={o.prioridad} />
                        </td>
                        <td className="text-end text-nowrap">{dinero(o.costoTotal)}</td>
                        <td>
                          <Insignia lista={ESTADOS_ORDEN} value={o.estado} />
                          {o.fechaCierre && <div className="small text-secondary text-nowrap">{formatoFecha(o.fechaCierre)}</div>}
                        </td>
                        <td className="text-end text-nowrap">
                          <button type="button" className="btn btn-sm btn-link p-1 text-primary" title="Ver informe del servicio (PDF)" disabled={generandoInforme} onClick={() => descargarInforme(o)}>
                            <FiEye />
                          </button>
                          {abierta && hasPermission("inventario.ordenes.cerrar") && (
                            <button
                              type="button"
                              className="btn btn-sm btn-link p-1 text-success"
                              title="Cerrar orden (descuenta los repuestos del inventario)"
                              onClick={() => {
                                const eq = equipos.find((e) => e.uuid === o.equipo?.uuid);
                                const prev = (v) => (v != null && v !== "" ? String(Number(v)) : "");
                                setCierre({ orden: o, almacenUuid: o.almacen?.uuid || (almacenes.length === 1 ? almacenes[0].uuid : ""), observaciones: "", lecturaKm: prev(eq?.kilometraje), lecturaHoras: prev(eq?.horometro) });
                              }}
                            >
                              <FiCheckCircle />
                            </button>
                          )}
                          {hasPermission("inventario.ordenes.editar") && (
                            <button type="button" className="btn btn-sm btn-link p-1 text-secondary" title={abierta ? "Editar" : "Ver"} onClick={() => abrir(o)}>
                              <FiEdit2 />
                            </button>
                          )}
                          {abierta && hasPermission("inventario.ordenes.eliminar") && (
                            <button type="button" className="btn btn-sm btn-link p-1 text-danger" title="Eliminar" onClick={() => eliminar(o)}>
                              <FiTrash2 />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>

        {eleccion && (
          <ModalShell title="Nueva orden de mantenimiento" onClose={() => setEleccion(false)}>
            <p className="small text-secondary mb-3">¿El mantenimiento ya se hizo o está por hacerse?</p>
            <div className="d-grid gap-2">
              <button type="button" className="btn btn-outline-success btn-sm rounded-1 text-start p-3" onClick={() => abrir(null, true)}>
                <div className="fw-semibold">
                  <FiCheckCircle className="me-1" /> Registrar mantenimiento realizado
                </div>
                <div className="small text-secondary">Ya se hizo: se registra en un solo paso (quién lo hizo, repuestos, lecturas y evidencias) y la orden queda cerrada.</div>
              </button>
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 text-start p-3" onClick={() => abrir(null)}>
                <div className="fw-semibold">
                  <FiPlus className="me-1" /> Abrir orden de trabajo
                </div>
                <div className="small text-secondary">Está por hacerse o en curso: la orden queda abierta y se cierra cuando se termine.</div>
              </button>
            </div>
          </ModalShell>
        )}

        {modal && (
          <ModalShell
            title={modal.editing ? `${editable ? "Editar" : "Ver"} orden ${modal.editing.numero}` : modal.ejecutar ? "Registrar mantenimiento realizado" : "Nueva orden de mantenimiento"}
            onClose={() => setModal(null)}
            size="xl"
          >
            {modal.editing && (
              <div className="d-flex align-items-start gap-2 mb-3 flex-wrap">
              <ul className="nav nav-tabs flex-grow-1 mb-0">
                {[
                  ["general", "General"],
                  ["checklist", "Checklist"],
                  ["hallazgos", "Hallazgos"],
                  ["servicio", "Servicio y evidencias"],
                ].map(([id, label]) => (
                  <li key={id} className="nav-item">
                    <button type="button" className={`nav-link btn-sm py-1 ${tabOrden === id ? "active" : ""}`} onClick={() => irA(id)}>
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-inline-flex align-items-center gap-1" disabled={generandoInforme} onClick={() => descargarInforme()} title="Abre en una pestaña aparte el Formato de ejecución y el Anexo técnico de este servicio en PDF">
                <FiFileText /> {generandoInforme ? "Generando..." : "Informe del servicio (PDF)"}
              </button>
              </div>
            )}
            {errorInforme && <div className="alert alert-danger py-2 small">{errorInforme}</div>}
            {modal.editing && tabOrden === "checklist" && <OrdenChecklist ordenUuid={modal.editing.uuid} cerrada={!editable} onCambio={() => setModal((m) => ({ ...m, refrescar: (m.refrescar || 0) + 1 }))} />}
            {modal.editing && tabOrden === "hallazgos" && <OrdenHallazgos ordenUuid={modal.editing.uuid} refrescar={modal.refrescar || 0} />}
            {modal.editing && tabOrden === "servicio" && <OrdenServicio ordenUuid={modal.editing.uuid} />}
            {modal.ejecutar && modal.borradorRecuperado && (
              <div className="alert alert-info py-2 small d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span>
                  Se recuperó lo que llevabas escrito ({new Date(modal.borradorRecuperado).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}). Vuelve a elegir los archivos de evidencia.
                </span>
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none text-danger"
                  onClick={() => {
                    borrarBorrador();
                    abrir(null, true);
                  }}
                >
                  Descartar y empezar de nuevo
                </button>
              </div>
            )}
            <form onSubmit={guardar} style={tabOrden !== "general" ? { display: "none" } : undefined}>
              <fieldset disabled={!editable}>
                <div className="row g-2 mb-2">
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-medium mb-1 d-flex justify-content-between w-100">
                      <span>
                        Equipo <span className="text-danger">*</span>
                      </span>
                      {!modal.editing && !nuevoEquipo && hasPermission("inventario.equipos.crear") && (
                        <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-success" onClick={() => setNuevoEquipo({ codigo: "", nombre: "", marca: "", modelo: "", serie: "", medicion: "HORAS" })}>
                          + Nuevo equipo
                        </button>
                      )}
                    </label>
                    <select className="form-select form-select-sm rounded-3" required value={modal.form.equipoUuid} onChange={(e) => setForm({ equipoUuid: e.target.value, planUuid: "" })}>
                      <option value="">Selecciona...</option>
                      {equipos.map((eq) => (
                        <option key={eq.uuid} value={eq.uuid}>
                          {eq.codigo} — {eq.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label small fw-medium mb-1">Plan</label>
                    <select className="form-select form-select-sm rounded-3" value={modal.form.planUuid} onChange={(e) => setForm({ planUuid: e.target.value })}>
                      <option value="">Sin plan</option>
                      {planesDelEquipo.map((p) => (
                        <option key={p.uuid} value={p.uuid}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  {nuevoEquipo && (
                    <div className="col-12">
                      <div className="p-2 rounded-3 border">
                        <div className="small fw-semibold mb-1">Equipo nuevo</div>
                        <div className="row g-1">
                          {[
                            ["codigo", "Código *", "col-6 col-md-2"],
                            ["nombre", "Nombre *", "col-6 col-md-4"],
                            ["marca", "Marca", "col-4 col-md-2"],
                            ["modelo", "Modelo", "col-4 col-md-2"],
                            ["serie", "Serie", "col-4 col-md-2"],
                          ].map(([k, ph, col]) => (
                            <div key={k} className={col}>
                              <input type="text" maxLength={k === "nombre" ? 150 : k === "codigo" ? 50 : 100} className="form-control form-control-sm rounded-3" placeholder={ph} value={nuevoEquipo[k]} onChange={(e) => setNuevoEquipo((d) => ({ ...d, [k]: e.target.value }))} />
                            </div>
                          ))}
                          <div className="col-12 col-md-4">
                            <select className="form-select form-select-sm rounded-3" value={nuevoEquipo.medicion} onChange={(e) => setNuevoEquipo((d) => ({ ...d, medicion: e.target.value }))}>
                              <option value="KM">Usa kilometraje</option>
                              <option value="HORAS">Usa horas de uso</option>
                              <option value="AMBOS">Usa kilometraje y horas</option>
                              <option value="NINGUNA">Sin lectura</option>
                            </select>
                          </div>
                        </div>
                        <div className="d-flex justify-content-end gap-2 mt-2">
                          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={() => setNuevoEquipo(null)}>
                            Cancelar
                          </button>
                          <button type="button" className="btn btn-brand btn-sm rounded-1" disabled={creandoCatalogo} onClick={crearEquipo}>
                            {creandoCatalogo ? "Creando..." : "Crear equipo"}
                          </button>
                        </div>
                        <div className="small text-secondary mt-1">Los demás datos (tipo, ubicación, responsable) se completan después en Equipos.</div>
                      </div>
                    </div>
                  )}
                  {/* Con checklist del plan, el trabajo realizado es el checklist: no se pide la descripción (se usa el nombre del plan). */}
                  {!(modal.ejecutar && modal.checklist?.length > 0) && (
                  <div className="col-12">
                    <label className="form-label small fw-medium mb-1">
                      {modal.ejecutar ? "Trabajo realizado" : "Trabajo a realizar"} <span className="text-danger">*</span>
                    </label>
                    <textarea required rows={modal.ejecutar ? 4 : 2} maxLength={5000} className="form-control form-control-sm rounded-3" value={modal.form.descripcion} onChange={(e) => setForm({ descripcion: e.target.value })} />
                  </div>
                  )}
                  {modal.ejecutar && (
                    <div className={colFila}>
                      <label className="form-label small fw-medium mb-1">Fecha de inicio</label>
                      <input type="date" className="form-control form-control-sm rounded-3" value={modal.form.fechaInicio} max={modal.form.fecha || undefined} onChange={(e) => setForm({ fechaInicio: e.target.value })} />
                    </div>
                  )}
                  <div className={colFila}>
                    <label className="form-label small fw-medium mb-1">{modal.ejecutar ? "Fecha en que se terminó" : "Fecha"}</label>
                    <input type="date" required className="form-control form-control-sm rounded-3" value={modal.form.fecha} onChange={(e) => setForm({ fecha: e.target.value })} />
                  </div>
                  <div className={colFila}>
                    <label className="form-label small fw-medium mb-1">Tipo</label>
                    <select className="form-select form-select-sm rounded-3" value={modal.form.tipo} onChange={(e) => setForm({ tipo: e.target.value })}>
                      {TIPOS_MANTENIMIENTO.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {/* Al ejecutar no se pregunta la prioridad: el trabajo ya se hizo. */}
                  {!modal.ejecutar && (
                  <div className="col-6 col-md-3">
                    <label className="form-label small fw-medium mb-1">Prioridad</label>
                    <select className="form-select form-select-sm rounded-3" value={modal.form.prioridad} onChange={(e) => setForm({ prioridad: e.target.value })}>
                      {PRIORIDADES.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  )}
                  {!modal.ejecutar && (
                  <div className="col-6 col-md-3">
                    <label className="form-label small fw-medium mb-1">Estado</label>
                    <select className="form-select form-select-sm rounded-3" value={modal.form.estado} onChange={(e) => setForm({ estado: e.target.value })}>
                      {ESTADOS_ORDEN.filter((s) => s.value !== "CERRADA").map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  )}
                  {modal.ejecutar && (
                    <LecturasCierre
                      equipo={equipos.find((e) => e.uuid === modal.form.equipoUuid)}
                      km={modal.form.lecturaKm}
                      horas={modal.form.lecturaHoras}
                      onChange={setForm}
                    />
                  )}
                  {modal.ejecutar && modal.checklist?.length > 0 && (
                  <div className="col-12">
                  {(() => {
                  const lista = modal.checklist;
                  const hechos = lista.filter((i) => i.calificacion).length;
                  const secciones = [...new Set(lista.map((i) => i.seccion))];
                  return (
                    <div>
                      <style>{`select.celda-checklist{padding-left:.45rem;padding-right:1.6rem;background-position:right .35rem center}.celda-checklist{border:0;border-radius:0;height:100%;min-height:2rem;box-shadow:none;background-color:transparent}.celda-checklist:focus{box-shadow:inset 0 0 0 2px #16653480;background-color:#fff}`}</style>
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <div>
                          <div className="small fw-semibold">
                            Checklist del plan{modal.checklistNombre ? ` · ${modal.checklistNombre}` : ""} <span className="text-danger">*</span>
                          </div>
                          <div className="small text-secondary">Lo que quede en Observación o Insatisfactorio se vuelve hallazgo de la orden.</div>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                          <span className={`badge rounded-pill ${hechos === lista.length ? "text-bg-success" : "text-bg-light border"}`}>
                            {hechos} / {lista.length} calificados
                          </span>
                          <button
                            type="button"
                            className="btn btn-outline-success btn-sm rounded-1"
                            onClick={() => setModal((m) => ({ ...m, checklist: m.checklist.map((i) => (i.calificacion ? i : { ...i, calificacion: "SATISFACTORIO" })) }))}
                          >
                            <FiCheckCircle className="me-1" />
                            Todo satisfactorio
                          </button>
                        </div>
                      </div>
                      <div className="progress mb-2" style={{ height: 3 }}>
                        <div className="progress-bar bg-success" style={{ width: `${(hechos / lista.length) * 100}%` }} />
                      </div>
                      {secciones.map((sec) => {
                        const deSec = lista.filter((it) => it.seccion === sec);
                        const listos = deSec.filter((it) => it.calificacion).length;
                        const cerrada = (modal.seccionesCerradas || []).includes(sec);
                        return (
                          <div key={sec} className="rounded-2 mb-2 overflow-hidden" style={{ border: "1px solid #8a9199" }}>
                            <button
                              type="button"
                              className="btn btn-sm w-100 d-flex justify-content-between align-items-center px-2 py-1 text-start"
                              style={{ backgroundColor: "#166534", color: "#fff", borderRadius: 0 }}
                              onClick={() => setModal((m) => ({ ...m, seccionesCerradas: cerrada ? (m.seccionesCerradas || []).filter((x) => x !== sec) : [...(m.seccionesCerradas || []), sec] }))}
                            >
                              <span className="small fw-semibold">
                                {cerrada ? "▸" : "▾"} {sec}
                              </span>
                              <span className="small" style={{ opacity: listos === deSec.length ? 1 : 0.8 }}>
                                {listos}/{deSec.length}
                              </span>
                            </button>
                            {!cerrada &&
                              deSec.map((it) => {
                                const actual = CALIFICACIONES.find((c) => c.value === it.calificacion);
                                return (
                                  <div key={it.key} className="row g-0 align-items-stretch mx-0" style={{ borderTop: "1px solid #8a9199" }}>
                                    <div className="col-12 col-md small px-2 py-1 d-flex align-items-center">{it.descripcion}</div>
                                    <div className="col-auto" style={{ borderLeft: "1px solid #8a9199", width: "9.25rem" }}>
                                    <select
                                      className="form-select form-select-sm celda-checklist"
                                      style={{ color: actual?.color, backgroundColor: actual?.bg || "transparent", fontWeight: actual ? 600 : 400 }}
                                      value={it.calificacion}
                                      onChange={(e) => setItemChecklist(it.key, { calificacion: e.target.value })}
                                    >
                                      <option value="">Calificar...</option>
                                      {CALIFICACIONES.map((c) => (
                                        <option key={c.value} value={c.value}>
                                          {c.label}
                                        </option>
                                      ))}
                                    </select>
                                    </div>
                                    <div className="col col-md-3" style={{ borderLeft: "1px solid #8a9199" }}>
                                    <input
                                      type="text"
                                      maxLength={3000}
                                      className="form-control form-control-sm celda-checklist"
                                      placeholder={["OBSERVACION", "INSATISFACTORIO"].includes(it.calificacion) ? "¿Qué se encontró?" : "Nota"}
                                      value={it.observaciones}
                                      onChange={(e) => setItemChecklist(it.key, { observaciones: e.target.value })}
                                    />
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        );
                      })}
                    </div>
                  );
                  })()}
                  </div>
                  )}
                  {modal.ejecutar && (
                    <div className="col-12">
                      <div className="p-2 rounded-3" style={{ backgroundColor: "#f8f9fa" }}>
                        <div className="row g-2 align-items-end">
                          <div className="col-12 col-md-3">
                            <label className="form-label small fw-medium mb-1">¿Quién lo hizo?</label>
                            <select className="form-select form-select-sm rounded-3" value={modal.form.ejecutorTipo} onChange={(e) => setForm({ ejecutorTipo: e.target.value })}>
                              <option value="INTERNO">Personal propio</option>
                              <option value="EXTERNO">Proveedor externo</option>
                            </select>
                          </div>
                          {modal.form.ejecutorTipo === "EXTERNO" && (
                            <div className="col-12 col-md-5">
                              <label className="form-label small fw-medium mb-1 d-flex justify-content-between w-100">
                                <span>
                                  Proveedor <span className="text-danger">*</span>
                                </span>
                                {!nuevoProveedor && hasPermission("inventario.proveedores.crear") && (
                                  <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-success" onClick={() => setNuevoProveedor({ nombre: "", identificacion: "" })}>
                                    + Nuevo
                                  </button>
                                )}
                              </label>
                              {nuevoProveedor ? (
                                <div className="d-flex gap-1">
                                  <input type="text" maxLength={150} className="form-control form-control-sm rounded-3" placeholder="Nombre *" value={nuevoProveedor.nombre} onChange={(e) => setNuevoProveedor((d) => ({ ...d, nombre: e.target.value }))} />
                                  <input type="text" maxLength={50} className="form-control form-control-sm rounded-3" style={{ maxWidth: "9rem" }} placeholder="NIT" value={nuevoProveedor.identificacion} onChange={(e) => setNuevoProveedor((d) => ({ ...d, identificacion: e.target.value }))} />
                                  <button type="button" className="btn btn-brand btn-sm rounded-1" disabled={creandoCatalogo} onClick={crearProveedor}>
                                    {creandoCatalogo ? "..." : "Crear"}
                                  </button>
                                  <button type="button" className="btn btn-link btn-sm p-0 text-danger" title="Cancelar" onClick={() => setNuevoProveedor(null)}>
                                    <FiX />
                                  </button>
                                </div>
                              ) : (
                                <select className="form-select form-select-sm rounded-3" value={modal.form.proveedorUuid} onChange={(e) => setForm({ proveedorUuid: e.target.value })}>
                                  <option value="">Selecciona...</option>
                                  {proveedores.map((p) => (
                                    <option key={p.uuid} value={p.uuid}>
                                      {p.nombre}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          )}
                          <div className={modal.form.ejecutorTipo === "EXTERNO" ? "col-6 col-md-4" : "col-6 col-md-4"}>
                            <label className="form-label small fw-medium mb-1">Técnico que lo hizo</label>
                            <input type="text" maxLength={150} className="form-control form-control-sm rounded-3" value={modal.form.tecnicoResponsable} onChange={(e) => setForm({ tecnicoResponsable: e.target.value })} />
                          </div>
                          <div className="col-6 col-md-4">
                            <label className="form-label small fw-medium mb-1">Recibido por</label>
                            <input type="text" maxLength={150} className="form-control form-control-sm rounded-3" placeholder="Quién recibió el equipo" value={modal.form.recibidoPor} onChange={(e) => setForm({ recibidoPor: e.target.value })} />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  {/* Al registrar un mantenimiento ya hecho no se pide responsable: queda «Recibido por». */}
                  {!modal.ejecutar && (
                  <div className="col-6">
                    <label className="form-label small fw-medium mb-1">Responsable</label>
                    <select className="form-select form-select-sm rounded-3" value={modal.form.responsableUuid} onChange={(e) => setForm({ responsableUuid: e.target.value })}>
                      <option value="">Sin asignar</option>
                      {usuarios.map((u) => (
                        <option key={u.uuid} value={u.uuid}>
                          {u.nombre || u.usuario}
                        </option>
                      ))}
                    </select>
                  </div>
                  )}
                  <div className={modal.ejecutar ? "col-12 col-md-6" : "col-6"}>
                    <label className="form-label small fw-medium mb-1">Almacén de los repuestos</label>
                    <select className="form-select form-select-sm rounded-3" value={modal.form.almacenUuid} onChange={(e) => setForm({ almacenUuid: e.target.value })}>
                      <option value="">Sin almacén</option>
                      {almacenes.map((a) => (
                        <option key={a.uuid} value={a.uuid}>
                          {a.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Repuestos */}
                <div className="mt-3 p-2 rounded-3" style={{ backgroundColor: "#f8f9fa" }}>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-semibold">Repuestos e insumos</span>
                    <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-success" onClick={() => agregar("detalles", { articuloUuid: "", cantidad: "1", costoUnitario: "0" })}>
                      + Agregar repuesto
                    </button>
                  </div>
                  {modal.form.detalles.length === 0 && <div className="small text-secondary">Sin repuestos.</div>}
                  {modal.form.detalles.map((d) => (
                    <div key={d.key} className="row g-1 align-items-center mb-1">
                      <div className="col-12 col-md-6">
                        <select
                          className="form-select form-select-sm rounded-3"
                          value={d.articuloUuid}
                          onChange={(e) => {
                            const art = repuestos.find((a) => a.uuid === e.target.value);
                            setLinea("detalles", d.key, { articuloUuid: e.target.value, costoUnitario: String(Number(art?.costoCompra || 0)) });
                          }}
                        >
                          <option value="">Selecciona...</option>
                          {repuestos.map((a) => (
                            <option key={a.uuid} value={a.uuid}>
                              {a.nombre}
                              {a.codigo ? ` (${a.codigo})` : ""}
                              {a.categoria?.tipo === "REPUESTO" ? "" : ` — ${a.categoria?.nombre || "otro"}`}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-4 col-md-2">
                        <input type="text" inputMode="decimal" className="form-control form-control-sm rounded-3 text-end" placeholder="Cant." value={d.cantidad} onChange={(e) => setLinea("detalles", d.key, { cantidad: e.target.value })} />
                      </div>
                      <div className="col-5 col-md-3">
                        <input type="text" inputMode="decimal" className="form-control form-control-sm rounded-3 text-end" placeholder="Costo unit." value={d.costoUnitario} onChange={(e) => setLinea("detalles", d.key, { costoUnitario: e.target.value })} />
                      </div>
                      <div className="col-3 col-md-1 text-end">
                        <button type="button" className="btn btn-link btn-sm p-0 text-danger" title="Quitar" onClick={() => quitar("detalles", d.key)}>
                          <FiX />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Mano de obra */}
                <div className="mt-2 p-2 rounded-3" style={{ backgroundColor: "#f8f9fa" }}>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-semibold">Mano de obra</span>
                    <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-success" onClick={() => agregar("manoObra", { descripcion: "", horas: "1", costoHora: "0", responsableUuid: "" })}>
                      + Agregar mano de obra
                    </button>
                  </div>
                  {modal.form.manoObra.length === 0 && <div className="small text-secondary">Sin mano de obra.</div>}
                  {modal.form.manoObra.map((m) => (
                    <div key={m.key} className="row g-1 align-items-center mb-1">
                      <div className="col-12 col-md-4">
                        <input type="text" className="form-control form-control-sm rounded-3" placeholder="Labor" value={m.descripcion} onChange={(e) => setLinea("manoObra", m.key, { descripcion: e.target.value })} />
                      </div>
                      <div className="col-6 col-md-3">
                        <select className="form-select form-select-sm rounded-3" value={m.responsableUuid} onChange={(e) => setLinea("manoObra", m.key, { responsableUuid: e.target.value })}>
                          <option value="">Quién</option>
                          {usuarios.map((u) => (
                            <option key={u.uuid} value={u.uuid}>
                              {u.nombre || u.usuario}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-3 col-md-2">
                        <input type="text" inputMode="decimal" className="form-control form-control-sm rounded-3 text-end" placeholder="Horas" value={m.horas} onChange={(e) => setLinea("manoObra", m.key, { horas: e.target.value })} />
                      </div>
                      <div className="col-3 col-md-2">
                        <input type="text" inputMode="decimal" className="form-control form-control-sm rounded-3 text-end" placeholder="$/hora" value={m.costoHora} onChange={(e) => setLinea("manoObra", m.key, { costoHora: e.target.value })} />
                      </div>
                      <div className="col-12 col-md-1 text-end">
                        <button type="button" className="btn btn-link btn-sm p-0 text-danger" title="Quitar" onClick={() => quitar("manoObra", m.key)}>
                          <FiX />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Servicios */}
                <div className="mt-2 p-2 rounded-3" style={{ backgroundColor: "#f8f9fa" }}>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="small fw-semibold">Servicios externos</span>
                    <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-success" onClick={() => agregar("servicios", { descripcion: "", proveedor: "", costo: "0" })}>
                      + Agregar servicio
                    </button>
                  </div>
                  {modal.form.servicios.length === 0 && <div className="small text-secondary">Sin servicios.</div>}
                  {modal.form.servicios.map((s) => (
                    <div key={s.key} className="row g-1 align-items-center mb-1">
                      <div className="col-12 col-md-5">
                        <input type="text" className="form-control form-control-sm rounded-3" placeholder="Servicio" value={s.descripcion} onChange={(e) => setLinea("servicios", s.key, { descripcion: e.target.value })} />
                      </div>
                      <div className="col-7 col-md-4">
                        <input type="text" list="ordenes-proveedores" className="form-control form-control-sm rounded-3" placeholder="Proveedor" value={s.proveedor} onChange={(e) => setLinea("servicios", s.key, { proveedor: e.target.value })} />
                      </div>
                      <div className="col-4 col-md-2">
                        <input type="text" inputMode="decimal" className="form-control form-control-sm rounded-3 text-end" placeholder="Costo" value={s.costo} onChange={(e) => setLinea("servicios", s.key, { costo: e.target.value })} />
                      </div>
                      <div className="col-1 text-end">
                        <button type="button" className="btn btn-link btn-sm p-0 text-danger" title="Quitar" onClick={() => quitar("servicios", s.key)}>
                          <FiX />
                        </button>
                      </div>
                    </div>
                  ))}
                  <datalist id="ordenes-proveedores">
                    {proveedores.map((p) => (
                      <option key={p.uuid} value={p.nombre} />
                    ))}
                  </datalist>
                </div>

                {modal.ejecutar && (
                  <div className="mt-2">
                    <label className="form-label small fw-medium mb-1">Evidencia (fotos, PDF o videos, se guardan en Google Drive) <span className="text-danger">*</span>
                    </label>
                    <input
                      type="file"
                      multiple
                      required
                      accept="image/*,application/pdf,video/*"
                      className="form-control form-control-sm rounded-3"
                      onChange={(e) => {
                        const archivos = [...(e.target.files || [])].slice(0, 10);
                        setModal((m) => ({ ...m, evidencias: archivos }));
                      }}
                    />
                    {modal.evidencias?.length > 0 && <div className="small text-secondary mt-1">{modal.evidencias.length} archivo(s) seleccionado(s)</div>}
                  </div>
                )}

                <div className="mt-2 mb-3">
                  <label className="form-label small fw-medium mb-1">Observaciones</label>
                  <textarea className="form-control form-control-sm rounded-3" rows={modal.ejecutar ? 3 : 2} maxLength={5000} placeholder={modal.ejecutar ? "Recomendaciones, novedades, garantía..." : undefined} value={modal.form.observaciones} onChange={(e) => setForm({ observaciones: e.target.value })} />
                </div>
              </fieldset>

              <div className="d-flex flex-wrap justify-content-end gap-3 small mb-3">
                <span>Repuestos: {dinero(totales.repuestos)}</span>
                <span>Mano de obra: {dinero(totales.manoObra)}</span>
                <span>Servicios: {dinero(totales.servicios)}</span>
                <strong>Total: {dinero(totales.repuestos + totales.manoObra + totales.servicios)}</strong>
              </div>

              {formError && <div className="alert alert-danger py-2 small">{formError}</div>}
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={() => setModal(null)}>
                  {editable ? "Cancelar" : "Cerrar"}
                </button>
                {editable && (
                  <button type="submit" className="btn btn-brand btn-sm rounded-3" disabled={saving}>
                    {saving ? "Guardando..." : modal.ejecutar ? "Registrar mantenimiento" : "Guardar"}
                  </button>
                )}
              </div>
            </form>
          </ModalShell>
        )}

        {cierre && (
          <ModalShell title={`Cerrar orden ${cierre.orden.numero}`} onClose={() => setCierre(null)}>
            <p className="small">
              Al cerrar, los repuestos de la orden salen del inventario (con validación de stock), la programación de origen queda completada y, si el plan
              es por días o meses, se agenda la siguiente. Una orden cerrada ya no se puede editar.
            </p>
            <div className="mb-2">
              <label className="form-label small fw-medium mb-1">Almacén de donde salen los repuestos</label>
              <select className="form-select form-select-sm rounded-3" value={cierre.almacenUuid} onChange={(e) => setCierre((c) => ({ ...c, almacenUuid: e.target.value }))}>
                <option value="">El de la orden</option>
                {almacenes.map((a) => (
                  <option key={a.uuid} value={a.uuid}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="row g-2 mb-2">
              <LecturasCierre
                equipo={equipos.find((e) => e.uuid === cierre.orden.equipo?.uuid)}
                km={cierre.lecturaKm}
                horas={cierre.lecturaHoras}
                onChange={(v) => setCierre((c) => ({ ...c, ...v }))}
              />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-medium mb-1">Observaciones del cierre</label>
              <textarea className="form-control form-control-sm rounded-3" rows={2} value={cierre.observaciones} onChange={(e) => setCierre((c) => ({ ...c, observaciones: e.target.value }))} />
            </div>
            {cierre.error && <div className="alert alert-danger py-2 small">{cierre.error}</div>}
            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-3" onClick={() => setCierre(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-brand btn-sm rounded-3" disabled={saving} onClick={cerrarOrden}>
                {saving ? "Cerrando..." : "Cerrar orden"}
              </button>
            </div>
          </ModalShell>
        )}
      </div>
    </RequirePermission>
  );
}
