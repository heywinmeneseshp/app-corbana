"use client";

import { FiPlus, FiTrash2 } from "react-icons/fi";
import PilotoAsistentes from "@/components/aspersion/PilotoAsistentes";
import HoraMilitar from "@/components/HoraMilitar";

// Clima y horario de cada equipo (las observaciones son del comprobante).
const CLIMA = [
  ["temperaturaInicial", "Temperatura inicial (°C)"],
  ["temperaturaFinal", "Temperatura final (°C)"],
  ["velocidadViento", "Velocidad del viento (km/h)"],
  ["humedadRelativaFinal", "Humedad relativa final (%)"],
];

// Aspersión con dron dividida entre varios equipos (sin límite): cada equipo es un piloto con su dron, las hectáreas que asperjó
// y sus asistentes. Un mismo asistente puede ir en varios equipos (suma las hectáreas de cada uno). Se usa al ejecutar y en el
// borrador del comprobante. `equipos`: [{ key, pilotoColaboradorUuid, piloto, aeronave, hectareas, asistentesUuids }].
export const nuevoEquipo = (base = {}) => ({
  key: `${Date.now()}-${Math.random()}`,
  pilotoColaboradorUuid: "",
  piloto: "",
  aeronave: "",
  hectareas: "",
  asistentesUuids: [],
  temperaturaInicial: "",
  temperaturaFinal: "",
  velocidadViento: "",
  humedadRelativaFinal: "",
  horaInicio: "",
  horaFinal: "",
  ...base,
});

// Equipos listos para la API, o un mensaje de error.
export function equiposParaApi(equipos, hectareasTotal) {
  const num = (v) => Number(String(v ?? "").replace(",", "."));
  for (const [i, e] of equipos.entries()) {
    if (!e.pilotoColaboradorUuid)
      return { error: `Equipo ${i + 1}: elige el piloto.` };
    if (!String(e.aeronave || "").trim())
      return { error: `Equipo ${i + 1}: elige el dron.` };
    // Hectáreas opcionales: las de los equipos sin dato se reparten por igual (lo hace el servidor).
    if (String(e.hectareas ?? "").trim() !== "" && !(num(e.hectareas) > 0))
      return { error: `Equipo ${i + 1}: las hectáreas deben ser mayores a 0.` };
    const h = String(e.humedadRelativaFinal ?? "").trim();
    if (h !== "" && !(num(h) >= 0 && num(h) <= 100))
      return {
        error: `Equipo ${i + 1}: la humedad relativa debe estar entre 0 y 100 %.`,
      };
  }
  const opc = (v) => (String(v ?? "").trim() === "" ? null : num(v));
  const vacio = (e) => String(e.hectareas ?? "").trim() === "";
  const suma =
    Math.round(equipos.reduce((s, e) => s + (vacio(e) ? 0 : num(e.hectareas)), 0) * 100) / 100;
  const hayVacios = equipos.some(vacio);
  if (!hayVacios && Math.abs(suma - Number(hectareasTotal)) > 0.01)
    return {
      error: `Las hectáreas de los equipos (${suma}) deben sumar las aplicadas (${Number(hectareasTotal)}), o deja vacías las que no sepas.`,
    };
  if (hayVacios && suma >= Number(hectareasTotal) - 0.01)
    return {
      error: `Las hectáreas escritas (${suma}) ya suman las aplicadas: deja vacío solo el equipo al que le falta repartir.`,
    };
  return {
    equipos: equipos.map((e) => ({
      pilotoColaboradorUuid: e.pilotoColaboradorUuid,
      aeronave: e.aeronave.trim(),
      hectareas: vacio(e) ? null : num(e.hectareas),
      asistentesUuids: e.asistentesUuids || [],
      temperaturaInicial: opc(e.temperaturaInicial),
      temperaturaFinal: opc(e.temperaturaFinal),
      velocidadViento: opc(e.velocidadViento),
      humedadRelativaFinal: opc(e.humedadRelativaFinal),
      horaInicio: e.horaInicio || null,
      horaFinal: e.horaFinal || null,
    })),
  };
}

// Equipos del comprobante (API) al formato del formulario.
export const equiposDesdeComprobante = (c) =>
  (c?.equipos || []).map((e) =>
    nuevoEquipo({
      key: e.uuid,
      pilotoColaboradorUuid: e.piloto?.uuid || "",
      piloto: e.piloto?.nombre || "",
      aeronave: e.aeronave || "",
      hectareas: String(e.hectareas ?? ""),
      asistentesUuids: (e.asistentes || []).map((a) => a.uuid),
      ...Object.fromEntries(
        CLIMA.map(([k]) => [
          k,
          e[k] !== null && e[k] !== undefined ? String(e[k]) : "",
        ]),
      ),
      horaInicio: e.horaInicio || "",
      horaFinal: e.horaFinal || "",
    }),
  );

export default function EquiposAspersion({
  equipos,
  onChange,
  drones,
  hectareasTotal,
}) {
  const cambiar = (key, patch) =>
    onChange(equipos.map((e) => (e.key === key ? { ...e, ...patch } : e)));
  // Al escribir las hectáreas de un equipo (que no sea el último), el último queda con las restantes.
  const cambiarHectareas = (key, valor) => {
    const lista = equipos.map((e) =>
      e.key === key ? { ...e, hectareas: valor } : e,
    );
    const ultimo = lista[lista.length - 1];
    if (ultimo && ultimo.key !== key) {
      const otras = lista
        .slice(0, -1)
        .reduce(
          (s, e) => s + (Number(String(e.hectareas).replace(",", ".")) || 0),
          0,
        );
      const resto = Math.round((Number(hectareasTotal) - otras) * 100) / 100;
      lista[lista.length - 1] = {
        ...ultimo,
        hectareas: resto > 0 ? String(resto) : "",
      };
    }
    onChange(lista);
  };
  const suma =
    Math.round(
      equipos.reduce(
        (s, e) => s + (Number(String(e.hectareas).replace(",", ".")) || 0),
        0,
      ) * 100,
    ) / 100;
  const falta = Math.round((Number(hectareasTotal) - suma) * 100) / 100;
  const sinHa = equipos.filter((e) => String(e.hectareas ?? "").trim() === "").length;

  return (
    <div className="d-flex flex-column gap-2">
      {equipos.map((e, i) => (
        <div
          key={e.key}
          className="border rounded-3 p-2"
          style={{ borderColor: "#e2e8f0" }}
        >
          <div className="d-flex align-items-center mb-1">
            <span className="small fw-semibold" style={{ color: "#166534" }}>
              Equipo {i + 1}
            </span>
            {equipos.length > 2 && (
              <button
                type="button"
                className="btn btn-sm btn-link p-0 ms-auto text-danger d-inline-flex align-items-center gap-1 text-decoration-none"
                onClick={() => onChange(equipos.filter((x) => x.key !== e.key))}
              >
                <FiTrash2 size={13} /> Quitar
              </button>
            )}
          </div>
          <PilotoAsistentes
            medio="DRON"
            valor={e}
            onChange={(patch) => cambiar(e.key, patch)}
            despuesDelPiloto={
              <div className="row g-2">
                <div className="col-7">
                  <label className="form-label small fw-medium mb-1">
                    Dron <span className="text-danger">*</span>
                  </label>
                  <select
                    className="form-select form-select-sm rounded-3"
                    value={e.aeronave}
                    onChange={(ev) =>
                      cambiar(e.key, { aeronave: ev.target.value })
                    }
                  >
                    <option value="">
                      {drones === null ? "Cargando drones..." : "Elige el dron"}
                    </option>
                    {(drones || []).map((d) => (
                      <option key={d.uuid} value={d.nombre}>
                        {d.nombre}
                        {d.codigo ? ` (${d.codigo})` : ""}
                      </option>
                    ))}
                    {e.aeronave &&
                      !(drones || []).some((d) => d.nombre === e.aeronave) && (
                        <option value={e.aeronave}>{e.aeronave}</option>
                      )}
                  </select>
                </div>
                <div className="col-5">
                  <label className="form-label small fw-medium mb-1">
                    Hectáreas <span className="text-secondary fw-normal">(opcional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="form-control form-control-sm rounded-3"
                    value={e.hectareas}
                    placeholder="Por igual"
                    onChange={(ev) => cambiarHectareas(e.key, ev.target.value)}
                  />
                </div>
              </div>
            }
          />
          <div className="row g-2 mt-1">
            {CLIMA.map(([k, label]) => (
              <div key={k} className="col-6 col-md-4">
                <label className="form-label small fw-medium mb-1">
                  {label}
                </label>
                <input
                  type="number"
                  step="any"
                  className="form-control form-control-sm rounded-3"
                  value={e[k]}
                  onChange={(ev) => cambiar(e.key, { [k]: ev.target.value })}
                />
              </div>
            ))}
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium mb-1">
                Hora de inicio
              </label>
              <HoraMilitar
                value={e.horaInicio}
                onChange={(v) => cambiar(e.key, { horaInicio: v })}
              />
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label small fw-medium mb-1">
                Hora final
              </label>
              <HoraMilitar
                value={e.horaFinal}
                onChange={(v) => cambiar(e.key, { horaFinal: v })}
              />
            </div>
          </div>
        </div>
      ))}
      <div className="d-flex flex-wrap align-items-center gap-2">
        <button
          type="button"
          className="btn btn-sm btn-outline-success rounded-3 d-inline-flex align-items-center gap-1"
          // El equipo nuevo trae los asistentes del anterior (se quitan o agregan ahí).
          // Las hectáreas quedan vacías: si no se escriben, se reparten por igual.
          onClick={() =>
            onChange([
              ...equipos,
              nuevoEquipo({
                asistentesUuids: [
                  ...(equipos[equipos.length - 1]?.asistentesUuids || []),
                ],
                hectareas: "",
              }),
            ])
          }
        >
          <FiPlus /> Agregar equipo
        </button>
        {sinHa > 0 ? (
          <span className={`small ms-auto ${falta > 0.01 ? "text-secondary" : "text-danger"}`}>
            {falta > 0.01
              ? `${sinHa === equipos.length ? "Sin hectáreas por equipo" : `${sinHa} equipo(s) sin hectáreas`}: se reparten por igual ${falta} ha`
              : `Las hectáreas escritas ya suman ${suma} de ${Number(hectareasTotal)}`}
          </span>
        ) : (
        <span
          className={`small ms-auto ${Math.abs(falta) > 0.01 ? "text-danger" : "text-success"}`}
        >
          Suma {suma} de {Number(hectareasTotal)} ha
          {Math.abs(falta) > 0.01
            ? falta > 0
              ? ` · faltan ${falta}`
              : ` · sobran ${-falta}`
            : ""}
        </span>
        )}
      </div>
      <div className="form-text small mt-0">
        Cada piloto suma las hectáreas de su equipo; un asistente puede ir en
        varios equipos y suma las de todos. Si no sabes cuántas hizo cada equipo, déjalas vacías y se reparten por igual.
      </div>
    </div>
  );
}
