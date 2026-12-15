"use client";

import { useEffect, useState } from "react";
import { inputClass } from "./step-styles";

interface NumberInputProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (v: number) => void;
}

export function NumberInput({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: NumberInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setDraft(String(clamped));
    if (clamped !== value) onChange(clamped);
  };

  const inputId = `num-${label.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <div>
      <label className="mb-1 block text-sm opacity-80" htmlFor={inputId}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={inputId}
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const n = parseFloat(raw);
            if (!Number.isNaN(n) && n >= min && n <= max && n !== value) {
              onChange(n);
            }
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          className={inputClass}
        />
        <span className="text-sm opacity-60">{unit}</span>
      </div>
    </div>
  );
}
