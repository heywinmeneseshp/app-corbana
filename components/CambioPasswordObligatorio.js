"use client";

// Cambio de contraseña obligatorio: con la periodicidad configurada (Configuración → Contraseñas), cuando le toca al usuario se
// abre esta ventana y no se puede cerrar hasta cambiarla (o cerrar sesión). No aplica en «ver como».
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { clearSession, getCurrentUser, isImpersonating, saveSession } from "@/lib/auth";

export default function CambioPasswordObligatorio() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (isImpersonating()) return;
    if (getCurrentUser()?.debeCambiarPassword) setAbierto(true);
    // Se confirma con el servidor (la periodicidad pudo cambiar después de iniciar sesión).
    apiFetch("/auth/me")
      .then((u) => {
        if (isImpersonating()) return;
        saveSession({ user: { ...getCurrentUser(), debeCambiarPassword: Boolean(u?.debeCambiarPassword) } });
        setAbierto(Boolean(u?.debeCambiarPassword));
      })
      .catch(() => {});
  }, []);

  if (!abierto) return null;

  const guardar = async (e) => {
    e.preventDefault();
    setError("");
    if (nueva !== confirmar) return setError("Las contraseñas nuevas no coinciden.");
    if (nueva.length < 8 || !/[A-Za-z]/.test(nueva) || !/\d/.test(nueva)) return setError("La contraseña nueva debe tener al menos 8 caracteres, con letras y números.");
    setGuardando(true);
    try {
      await apiFetch("/auth/me/password", { method: "PUT", body: JSON.stringify({ currentPassword: actual, newPassword: nueva }) });
      saveSession({ user: { ...getCurrentUser(), debeCambiarPassword: false } });
      setAbierto(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const salir = () => {
    clearSession();
    router.push("/login");
  };

  return (
    <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3" style={{ background: "rgba(15,23,42,0.55)", zIndex: 2000 }}>
      <form onSubmit={guardar} className="bg-white rounded-4 shadow p-4 w-100" style={{ maxWidth: 400 }}>
        <h3 className="h5 fw-bold mb-1">Actualiza tu contraseña</h3>
        <p className="small text-secondary mb-3">Por seguridad, tu contraseña debe cambiarse periódicamente. Escribe la actual y la nueva para continuar.</p>
        <label className="form-label small mb-1">Contraseña actual</label>
        <input type="password" className="form-control form-control-sm mb-2" value={actual} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" required />
        <label className="form-label small mb-1">Contraseña nueva</label>
        <input type="password" className="form-control form-control-sm mb-2" value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" required />
        <label className="form-label small mb-1">Confirmar contraseña nueva</label>
        <input type="password" className="form-control form-control-sm mb-2" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} autoComplete="new-password" required />
        <p className="small text-secondary mb-2">Mínimo 8 caracteres, con letras y números. Debe ser distinta a la actual.</p>
        {error && <div className="alert alert-danger py-2 small mb-2">{error}</div>}
        <div className="d-flex justify-content-between align-items-center">
          <button type="button" className="btn btn-sm btn-link text-secondary text-decoration-none p-0" onClick={salir}>
            Cerrar sesión
          </button>
          <button type="submit" className="btn btn-sm btn-success" disabled={guardando}>
            {guardando ? "Guardando…" : "Cambiar contraseña"}
          </button>
        </div>
      </form>
    </div>
  );
}
