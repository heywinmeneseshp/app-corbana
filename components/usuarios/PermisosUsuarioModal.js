"use client";

// Permisos adicionales de un usuario: se suman a los de sus roles. Los que ya vienen de sus roles se ven marcados y no se
// quitan desde aquí (se quitan en el rol). Le llegan al usuario cuando vuelve a iniciar sesión o se refresca su sesión.
import { useEffect, useState } from "react";
import { FiSave, FiX } from "react-icons/fi";
import { apiFetch } from "@/lib/api";
import ModalShell from "@/components/ModalShell";
import PermisosMatriz from "@/components/roles/PermisosMatriz";

export default function PermisosUsuarioModal({ usuario, onClose }) {
  const [catalogo, setCatalogo] = useState(null);
  const [deRoles, setDeRoles] = useState(new Set());
  const [info, setInfo] = useState(null);
  const [seleccion, setSeleccion] = useState(new Set());
  const [original, setOriginal] = useState(new Set());
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    Promise.all([apiFetch("/permisos/catalogo"), apiFetch(`/users/${usuario.uuid}/permisos`)])
      .then(([cat, p]) => {
        if (!activo) return;
        const roles = new Set(p.deRoles);
        const todos = new Set([...p.deRoles, ...p.adicionales]);
        setCatalogo(cat);
        setInfo(p);
        setDeRoles(roles);
        setSeleccion(todos);
        setOriginal(todos);
      })
      .catch((e) => activo && setError(e.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [usuario.uuid]);

  // Los de sus roles siempre quedan marcados.
  const cambiar = (n) => {
    setSeleccion(new Set([...n, ...deRoles]));
    setGuardado(false);
  };
  const adicionales = [...seleccion].filter((c) => !deRoles.has(c));
  const cambios = [...new Set([...seleccion, ...original])].filter((c) => seleccion.has(c) !== original.has(c)).length;

  async function guardar() {
    setGuardando(true);
    setError("");
    try {
      const permisoUuids = adicionales.map((c) => catalogo.permisos[c]?.uuid).filter(Boolean);
      await apiFetch(`/users/${usuario.uuid}/permisos`, { method: "PUT", body: JSON.stringify({ permisoUuids }) });
      setOriginal(new Set(seleccion));
      setGuardado(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  }

  const cerrar = () => {
    if (cambios > 0 && !window.confirm(`Tienes ${cambios} cambio(s) sin guardar. ¿Cerrar sin guardar?`)) return;
    onClose();
  };
  const nombre = [usuario.nombre, usuario.apellido].filter(Boolean).join(" ") || usuario.usuario;

  return (
    <ModalShell title={`Permisos adicionales de ${nombre}`} onClose={cerrar} size="xl">
      {error && <div className="alert alert-danger py-2 small">{error}</div>}
      {cargando ? (
        <p className="text-center text-secondary small py-4 mb-0">Cargando permisos...</p>
      ) : info?.esAdministrador ? (
        <div className="alert alert-success small mb-0">Este usuario es Administrador: ya tiene todos los permisos.</div>
      ) : catalogo ? (
        <>
          <p className="small text-secondary mb-3">
            Marca los permisos que quieres darle además de los de sus roles ({info?.roles?.length ? info.roles.join(", ") : "sin roles"}). Los que ya vienen de sus roles
            aparecen marcados y se quitan desde el rol. Le llegan cuando vuelva a iniciar sesión. Permisos adicionales: <strong>{adicionales.length}</strong>.
          </p>
          <PermisosMatriz catalogo={catalogo} seleccion={seleccion} original={original} onChange={cambiar} />
        </>
      ) : null}
      <div className="d-flex flex-wrap gap-2 mt-3 align-items-center">
        {guardado && cambios === 0 && <span className="small text-success me-auto">Permisos guardados.</span>}
        <button type="button" className="btn btn-outline-secondary btn-sm rounded-1 ms-auto d-flex align-items-center gap-1" onClick={cerrar}>
          <FiX /> Cerrar
        </button>
        {!info?.esAdministrador && (
          <button type="button" className="btn btn-brand btn-sm rounded-1 d-flex align-items-center gap-1" disabled={guardando || cargando || cambios === 0} onClick={guardar}>
            <FiSave /> {guardando ? "Guardando..." : "Guardar"}
          </button>
        )}
      </div>
    </ModalShell>
  );
}
