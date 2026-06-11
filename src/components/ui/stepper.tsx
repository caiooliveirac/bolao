"use client";

/** Stepper de placar 0–15, alvos de toque ≥44px (SPEC §7). */
export function Stepper({
  value,
  onChange,
  disabled,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  label: string;
}) {
  const btn = (delta: 1 | -1) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(Math.max(0, Math.min(15, value + delta)))}
      aria-label={`${delta > 0 ? "Aumentar" : "Diminuir"} gols ${label}`}
      className="flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-pitch-2 text-lg text-dim transition-colors hover:text-light disabled:cursor-default disabled:bg-transparent disabled:text-line"
    >
      {delta > 0 ? "+" : "−"}
    </button>
  );

  return (
    <div className="flex flex-col items-center gap-1.5">
      {btn(1)}
      <span
        className={`font-num tabular text-4xl font-bold ${disabled ? "text-dim" : "text-gold"}`}
        aria-label={`Gols ${label}`}
      >
        {value}
      </span>
      {btn(-1)}
    </div>
  );
}
