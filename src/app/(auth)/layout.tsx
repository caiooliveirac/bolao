import Link from "next/link";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center px-4 py-10">
      <div className="mb-8 text-center">
        <p className="font-display text-[12px] font-bold tracking-[0.35em] text-gold uppercase">
          Copa 2026
        </p>
        <Link
          href="/"
          className="font-display text-5xl font-black tracking-tight text-light uppercase italic"
        >
          Bolão<span className="text-gold">.</span>
        </Link>
        <p className="mt-2 text-[13px] text-dim">
          Chute o placar, some pontos, suba no ranking da firma.
        </p>
      </div>
      <div className="rounded-2xl border border-line bg-pitch p-6">
        {children}
      </div>
    </main>
  );
}
