"use client";

import { useEffect, useState } from "react";
import { FiAlertCircle, FiCamera, FiCheckCircle, FiClock, FiCreditCard, FiEdit2, FiMapPin, FiUser, FiUserPlus } from "react-icons/fi";
import { Avatar, Etiqueta } from "./ui";
import ModalShell from "@/components/ModalShell";
import CargoSelect from "@/components/CargoSelect";
import { apiFetch } from "@/lib/api";
import EnrolarRostroModal from "./EnrolarRostroModal";
import { SelectorUbicacion, aParametros, valorDe } from "./ubicaciones";

// «Mi registro»: la ficha de colaborador del usuario de la sesión y su rostro (autoservicio). Crear la ficha propia, registrar el
// rostro una vez, reforzarlo y pedir un nuevo registro (que aprueba otro usuario con permiso).
export default function MiRegistro({ fincas, lugares = [] }) {
  const [ficha, setFicha] = useState(undefined); // undefined = cargando, null = sin ficha
  const [formulario, setFormulario] = useState(false); // crear o editar la ficha
  const [enrolar, setEnrolar] = useState(false);
  const [error, setError] = useState("");

  const cargar = () =>
    apiFetch("/colaboradores/mio")
      .then((f) => setFicha(f ?? null))
      .catch((err) => {
        setFicha(null);
        setError(err.message);
      });

  useEffect(() => {
    cargar();
  }, []);

  if (ficha === undefined) return null;
  const solicitud = ficha?.solicitudRostro;

  return (
    <div className="bg-white rounded-4 p-3 mb-3" style={{ border: "1px solid #e2e8f0", borderLeft: "4px solid #16a34a" }}>
      <div className="d-flex flex-wrap align-items-center gap-3">
        {ficha ? (
          <Avatar nombre={`${ficha.nombre} ${ficha.apellido || ""}`} size={44} />
        ) : (
          <span className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 44, height: 44, backgroundColor: "#dcfce7", color: "#15803d" }}>
            <FiUser size={20} />
          </span>
        )}
        <div className="flex-grow-1" style={{ minWidth: 220 }}>
          <div className="text-secondary" style={{ fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.03em" }}>
            Mi registro
          </div>
          {ficha ? (
            <>
              <div className="fw-bold" style={{ color: "#0f172a" }}>
                {`${ficha.nombre} ${ficha.apellido || ""}`.trim()}
              </div>
              <div className="d-flex flex-wrap align-items-center gap-2 mt-1 small text-secondary">
                {ficha.documento && (
                  <span className="d-inline-flex align-items-center gap-1">
                    <FiCreditCard size={12} /> {ficha.documento}
                  </span>
                )}
                {(ficha.finca || ficha.lugar) && (
                  <span className="d-inline-flex align-items-center gap-1">
                    <FiMapPin size={12} /> {(ficha.finca || ficha.lugar).nombre}
                  </span>
                )}
                {ficha.rostroEnrolado ? (
                  <Etiqueta tono="verde" icono={FiCheckCircle}>Rostro registrado · {ficha.rostroMuestras} capturas</Etiqueta>
                ) : (
                  <Etiqueta tono="ambar" icono={FiAlertCircle}>Rostro sin registrar</Etiqueta>
                )}
                {solicitud?.estado === "PENDIENTE" && <Etiqueta tono="azul" icono={FiClock}>Nuevo registro pendiente de aprobación</Etiqueta>}
                {solicitud?.estado === "RECHAZADA" && solicitud.nota && <Etiqueta tono="rojo" title={solicitud.nota}>Nuevo registro rechazado: {solicitud.nota}</Etiqueta>}
              </div>
            </>
          ) : (
            <div className="small text-secondary">Aún no tienes ficha de colaborador: créala para registrar tu rostro y marcar tu asistencia.</div>
          )}
          {error && <div className="small text-danger">{error}</div>}
        </div>
        {ficha ? (
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setFormulario(true)}>
              <FiEdit2 /> Editar mi ficha
            </button>
            <button type="button" className="btn btn-outline-success btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setEnrolar(true)}>
              <FiCamera /> {ficha.rostroEnrolado ? "Reforzar rostro" : "Registrar mi rostro"}
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-2" onClick={() => setFormulario(true)}>
            <FiUserPlus /> Crear mi ficha
          </button>
        )}
      </div>

      {formulario && (
        <FichaModal
          ficha={ficha}
          fincas={fincas}
          lugares={lugares}
          onClose={() => setFormulario(false)}
          onGuardada={(f) => {
            setFormulario(false);
            setFicha(f);
          }}
        />
      )}
      {enrolar && ficha && (
        <EnrolarRostroModal
          colaborador={{ uuid: ficha.uuid, nombre: `${ficha.nombre} ${ficha.apellido || ""}`.trim(), rostroEnrolado: ficha.rostroEnrolado, rostroMuestras: ficha.rostroMuestras }}
          onClose={() => setEnrolar(false)}
          onCambio={cargar}
        />
      )}
    </div>
  );
}

// Crear (todos los datos) o editar la ficha propia: al editar, nombre, apellido e identificación quedan protegidos (los cambia quien
// tenga «Editar colaboradores»); se pueden cambiar teléfono, cargo y el lugar predeterminado (finca u oficina).
function FichaModal({ ficha, fincas, lugares, onClose, onGuardada }) {
  const editando = Boolean(ficha);
  const [f, setF] = useState({
    nombre: ficha?.nombre || "",
    apellido: ficha?.apellido || "",
    documento: ficha?.documento || "",
    telefono: ficha?.telefono || "",
    cargo: ficha?.cargo || "",
    ubicacion: valorDe({ fincaUuid: ficha?.finca?.uuid, lugarUuid: ficha?.lugar?.uuid }),
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const campo = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const limpio = (v) => (v || "").trim() || null;

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const lugar = { fincaUuid: null, lugarUuid: null, ...aParametros(f.ubicacion) };
      const body = editando
        ? { telefono: limpio(f.telefono), cargo: limpio(f.cargo), ...lugar }
        : { nombre: limpio(f.nombre), apellido: limpio(f.apellido), documento: f.documento.trim(), telefono: limpio(f.telefono), cargo: limpio(f.cargo), ...lugar };
      onGuardada(await apiFetch("/colaboradores/mio", { method: editando ? "PUT" : "POST", body: JSON.stringify(body) }));
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalShell title={editando ? "Editar mi ficha" : "Crear mi ficha de colaborador"} onClose={onClose} height="auto">
      <form onSubmit={guardar} className="row g-2">
        <div className="col-12 small text-secondary">
          {editando
            ? "Nombre, apellido e identificación solo los cambia quien administra los colaboradores."
            : "Queda vinculada a tu usuario. Si dejas el nombre vacío se usa el de tu usuario."}
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium">Nombre</label>
          <input className="form-control form-control-sm rounded-3" maxLength={150} disabled={editando} value={f.nombre} onChange={(e) => campo("nombre", e.target.value)} />
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium">Apellido</label>
          <input className="form-control form-control-sm rounded-3" maxLength={150} disabled={editando} value={f.apellido} onChange={(e) => campo("apellido", e.target.value)} />
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium">Identificación</label>
          <input className="form-control form-control-sm rounded-3" required={!editando} minLength={3} maxLength={30} disabled={editando} value={f.documento} onChange={(e) => campo("documento", e.target.value)} />
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium">Teléfono</label>
          <input className="form-control form-control-sm rounded-3" maxLength={30} value={f.telefono} onChange={(e) => campo("telefono", e.target.value)} />
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium">Cargo</label>
          <CargoSelect value={f.cargo} onChange={(v) => campo("cargo", v)} className="form-select form-select-sm rounded-3" ayuda={false} />
        </div>
        <div className="col-6">
          <label className="form-label small fw-medium">Lugar predeterminado (opcional)</label>
          <SelectorUbicacion fincas={fincas} lugares={lugares.filter((l) => l.estado !== false)} value={f.ubicacion} onChange={(v) => campo("ubicacion", v)} vacio="Ninguno" />
          <div className="form-text">Finca u oficina habitual; puedes marcar en cualquier otro lugar.</div>
        </div>
        {error && <div className="col-12 alert alert-danger py-2 small mb-0">{error}</div>}
        <div className="col-12 d-flex justify-content-end gap-2 mt-2">
          <button type="button" className="btn btn-outline-secondary btn-sm rounded-1" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-brand btn-sm rounded-1" disabled={guardando}>
            {guardando ? "Guardando..." : editando ? "Guardar cambios" : "Crear mi ficha"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
