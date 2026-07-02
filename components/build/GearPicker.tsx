'use client';

interface Option {
  id: string;
  name: string;
  hint?: string;
}

interface GearPickerProps {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
}

/** An accessible labeled dropdown for choosing a single gear piece (or none). */
export function GearPicker({ label, options, value, onChange }: GearPickerProps) {
  return (
    <label className="picker">
      <span className="picker-label">{label}</span>
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">— none —</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
            {o.hint ? ` — ${o.hint}` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
