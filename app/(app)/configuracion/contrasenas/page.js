"use client";

import { useEffect, useState } from "react";
import { FiLock } from "react-icons/fi";
import RequireAdmin from "@/components/RequireAdmin";
import { apiFetch } from "@/lib/api";

// Cada cuántos meses se pide a los usuarios actualizar la contraseña (en la web y en la app móvil). Vacío = no se pide.
export default function ConfiguracionContrasenasPage() {
  const [meses, setMeses] = useState("");
  const [guardado, setGuardado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    apiFetch("/configuraciones/password-vigencia")
      .then((d) => {
        setMeses(d.meses ? String(d.meses) : "");
        setGuardado(d.meses ?? null);
      })
      .catch((e) => setMensaje({ ok: false, texto: e.message }))
      .finally(() => setCargando(false));
  }, []);

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      const d = await apiFetch("/configuraciones/password-vigencia", { method: "PUT", body: JSON.stringify({ meses: meses === "" ? null : Number(meses) }) });
      setGuardado(d.meses ?? null);
      setMensaje({ ok: true, texto: d.meses ? `Guardado: se pedirá cambiar la contraseña cada ${d.meses} ${d.meses === 1 ? "mes" : "meses"}.` : "Guardado: no se pedirá cambiar la contraseña." });
    } catch (err) {
      setMensaje({ ok: false, texto: err.message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <RequireAdmin>
      <div className="px-2 px-md-3 py-2">
        <div className="mb-3">
          <h1 className="fw-bold h3 mb-1 d-flex align-items-center gap-2">
            <FiLock className="text-primary" /> Contraseñas
          </h1>
          <p className="text-secondary mb-0">Cada cuánto se pide a los usuarios actualizar su contraseña, en la web y en la app móvil.</p>
        </div>
        <form onSubmit={guardar} className="card border-0 shadow-sm rounded-4" style={{ maxWidth: 480 }}>
          <div className="card-body">
            <label className="form-label small fw-medium">Periodicidad (meses)</label>
            <input
              type="number"
              min={1}
              max={60}
              className="form-control form-control-sm mb-2"
              style={{ maxWidth: 160 }}
              value={meses}
              onChange={(e) => setMeses(e.target.value)}
              placeholder="Vacío = nunca"
              disabled={cargando}
            />
            <p className="small text-secondary mb-3">
              Ej.: 3 = cada tres meses. Si lo dejas vacío no se pedirá. Al vencer el plazo, el usuario ve una ventana que no puede cerrar hasta cambiarla. A
              quien le asignaron la contraseña (usuario nuevo, restablecida o cambiada por un administrador) se le pide al entrar.
            </p>
            {mensaje && <div className={`alert py-2 small ${mensaje.ok ? "alert-success" : "alert-danger"}`}>{mensaje.texto}</div>}
            <div className="d-flex align-items-center gap-2">
              <button type="submit" className="btn btn-sm btn-success" disabled={guardando || cargando}>
                {guardando ? "Guardando…" : "Guardar"}
              </button>
              <span className="small text-secondary">Actual: {guardado ? `cada ${guardado} ${guardado === 1 ? "mes" : "meses"}` : "no se pide"}</span>
            </div>
          </div>
        </form>
      </div>
    </RequireAdmin>
  );
}
