"use client";

// Hora en formato de 12 horas: hora (1-12), minutos y AM/PM obligatorio. Recibe y entrega "HH:mm" (24 h);
// mientras falte algún dato entrega "".
import { useState } from "react";

const partir = (v) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(v || "");
  if (!m) return { h: "", min: "", p: "" };
  const h24 = Number(m[1]);
  return { h: String(h24 % 12 || 12), min: m[2], p: h24 < 12 ? "AM" : "PM" };
};

export default function HoraAmPm({ value, onChange, disabled, title }) {
  const [partes, setPartes] = useState(() => partir(value));
  const cambiar = (cambio) => {
    const n = { ...partes, ...cambio };
    setPartes(n);
    const min = Number(n.min);
    if (!n.h || !n.p || n.min === "" || !(min >= 0 && min <= 59)) return onChange("");
    const h24 = (Number(n.h) % 12) + (n.p === "PM" ? 12 : 0);
    onChange(`${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}`);
  };
  return (
    <div className="input-group input-group-sm" title={title}>
      <select className="form-select form-select-sm" value={partes.h} disabled={disabled} onChange={(e) => cambiar({ h: e.target.value })} aria-label="Hora">
        <option value="">Hora</option>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
          <option key={h} value={String(h)}>
            {h}
          </option>
        ))}
      </select>
      <input
        type="text"
        inputMode="numeric"
        maxLength={2}
        placeholder="mm"
        className="form-control form-control-sm text-center"
        style={{ maxWidth: 56 }}
        value={partes.min}
        disabled={disabled}
        onChange={(e) => cambiar({ min: e.target.value.replace(/\D/g, "").slice(0, 2) })}
        onBlur={() => partes.min.length === 1 && cambiar({ min: `0${partes.min}` })}
        aria-label="Minutos"
      />
      <select className={`form-select form-select-sm ${partes.h && !partes.p ? "is-invalid" : ""}`} value={partes.p} disabled={disabled} onChange={(e) => cambiar({ p: e.target.value })} aria-label="AM o PM">
        <option value="">AM/PM</option>
        <option value="AM">a. m.</option>
        <option value="PM">p. m.</option>
      </select>
    </div>
  );
}
