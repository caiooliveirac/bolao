import type { BadgeRarity } from "@/generated/prisma/client";

/** Raridades do handoff (BZ_RARITY): cor + foil holográfico. */
const RARITY_STYLES: Record<
  BadgeRarity,
  { name: string; color: string; foil: string }
> = {
  COMUM: {
    name: "Comum",
    color: "#9FB4AA",
    foil: "linear-gradient(120deg, #6E7E76, #C9D6CF 45%, #6E7E76 60%)",
  },
  RARA: {
    name: "Rara",
    color: "#5BA8E8",
    foil: "linear-gradient(120deg, #2E6FA8, #9FD4FF 45%, #2E6FA8 60%)",
  },
  EPICA: {
    name: "Épica",
    color: "#A67BE8",
    foil: "linear-gradient(120deg, #6B43A8, #D4B8FF 45%, #6B43A8 60%)",
  },
  LENDARIA: {
    name: "Lendária",
    color: "#E8B23A",
    foil: "linear-gradient(120deg, #A87716, #F8E3A4 45%, #E8B23A 55%, #A87716 70%)",
  },
};

export function BadgeCard({
  icon,
  name,
  description,
  rarity,
  unlocked,
}: {
  icon: string;
  name: string;
  description: string;
  rarity: BadgeRarity;
  unlocked: boolean;
}) {
  const style = RARITY_STYLES[rarity];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-3.5 text-center ${
        unlocked ? "border-transparent" : "border-line bg-pitch opacity-60"
      }`}
      style={
        unlocked
          ? { background: `${style.foil}`, backgroundSize: "300% 100%" }
          : undefined
      }
    >
      <div
        className={`rounded-xl px-2 py-3 ${unlocked ? "bg-night/80" : ""}`}
      >
        <div className={`text-3xl ${unlocked ? "" : "grayscale"}`}>
          {unlocked ? icon : "🔒"}
        </div>
        <p className="mt-1.5 text-[13px] font-bold text-light">{name}</p>
        <p className="mt-0.5 text-[11px] leading-snug text-dim">
          {description}
        </p>
        <p
          className="mt-1.5 text-[10px] font-bold tracking-wider uppercase"
          style={{ color: style.color }}
        >
          {style.name}
        </p>
      </div>
    </div>
  );
}
