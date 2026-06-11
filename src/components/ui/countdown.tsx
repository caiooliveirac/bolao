"use client";

import { useSyncExternalStore } from "react";

// Relógio de 1s como store externa (sem setState em effect).
const subscribe = (onTick: () => void) => {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
};
const nowSeconds = () => Math.floor(Date.now() / 1000);
const serverSnapshot = () => 0;

/** Countdown do hero (handoff bolao-shared.jsx, useBzCountdown). */
export function Countdown({ iso, label }: { iso: string; label: string }) {
  const now = useSyncExternalStore(subscribe, nowSeconds, serverSnapshot);

  // SSR/primeiro paint: sem relógio ainda.
  if (now === 0) {
    return (
      <p className="font-num tabular text-xs text-dim" suppressHydrationWarning>
        {label}
      </p>
    );
  }

  const diff = Math.max(0, Math.floor(new Date(iso).getTime() / 1000) - now);
  const d = Math.floor(diff / 86_400);
  const h = Math.floor((diff % 86_400) / 3_600);
  const m = Math.floor((diff % 3_600) / 60);
  const s = diff % 60;

  return (
    <div className="text-center">
      <p className="text-[11px] tracking-wider text-dim uppercase">{label}</p>
      <p className="font-num tabular mt-1 text-2xl font-bold text-gold">
        {diff === 0
          ? "Bola rolando!"
          : `${d}d ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`}
      </p>
    </div>
  );
}
