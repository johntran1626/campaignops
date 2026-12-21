"use client";

import { useId } from "react";

interface Option<T extends string> {
  value: T;
  label: string;
}

export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  disabled = false,
}: {
  legend: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 disabled:opacity-60">
      <legend className="text-fg-muted mb-1 text-xs">{legend}</legend>
      <div className="border-line-strong inline-flex rounded-md border p-0.5">
        {options.map((opt) => (
          <label
            key={opt.value}
            className="text-fg-muted has-checked:bg-raised has-checked:text-fg has-focus-visible:outline-accent relative cursor-pointer rounded-sm px-3 py-1 text-sm has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={opt.value === value}
              onChange={() => onChange(opt.value)}
              className="absolute inset-0 opacity-0"
            />
            {opt.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
