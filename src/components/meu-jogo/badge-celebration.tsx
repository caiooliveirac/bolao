"use client";

import { useEffect } from "react";

import { markBadgesNotifiedAction } from "@/lib/actions/badges";

export interface NewBadge {
  badgeId: string;
  icon: string;
  name: string;
  description: string;
}

/** Banner de desbloqueio — aparece UMA vez (marca notifiedAt ao montar). */
export function BadgeCelebration({ badges }: { badges: NewBadge[] }) {
  useEffect(() => {
    markBadgesNotifiedAction(badges.map((b) => b.badgeId));
  }, [badges]);

  if (badges.length === 0) return null;

  return (
    <div className="bz-pop rounded-2xl border border-gold/60 bg-gold/10 p-4">
      <p className="font-display text-sm font-bold tracking-wide text-gold uppercase">
        🎉 Conquista desbloqueada!
      </p>
      <ul className="mt-2 space-y-1">
        {badges.map((b) => (
          <li key={b.badgeId} className="text-[13px] text-light">
            <span className="mr-1.5 text-base">{b.icon}</span>
            <b>{b.name}</b>
            <span className="text-dim"> — {b.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
