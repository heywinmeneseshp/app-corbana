"use client";

// Hora en formato militar (24 h): hora (00-23) y minutos. Recibe y entrega "HH:mm"; mientras falte algún dato entrega "".
import { useState } from "react";

const partir = (v) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(v || "");
  return m ? { h: String(Number(m[1])).padStart(2, "0"), min: m[2] } : { h: "", min: "" };
};

export default function HoraMilitar({ value, onChange, disabled, title }) {
  const [partes, setPartes] = useState(() => partir(value));
  const cambiar = (cambio) => {
    const n = { ...partes, ...cambio };
    setPartes(n);
    const min = Number(n.min);
    if (n.h === "" || n.min === "" || !(min >= 0 && min <= 59)) return onChange("");
    onChange(`${n.h}:${String(min).padStart(2, "0")}`);
  };
  return (
    <div className="input-group input-group-sm" title={title}>
      <select className="form-select form-select-sm" value={partes.h} disabled={disabled} onChange={(e) => cambiar({ h: e.target.value })} aria-label="Hora (00-23)">
        <option value="">HH</option>
        {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")).map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span className="input-group-text">:</span>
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
    </div>
  );
}
