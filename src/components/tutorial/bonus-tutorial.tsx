"use client";

import { useEffect, useState } from "react";

/**
 * Tutorial interativo dos bônus (zebra, dobra, escudo, missão, early bird).
 * Cada passo tem uma demo "de verdade": o usuário toca e vê a mecânica
 * acontecer com as animações do handoff (bz-*). Abre sozinho na primeira
 * visita (localStorage) e fica disponível no botão "Como pontuar".
 */

const STORAGE_KEY = "bolao-tutorial-bonus-v1";

/* ---------------------------------- demos --------------------------------- */

function DemoBasico() {
  const [revealed, setRevealed] = useState(false);
  const lines = [
    ["Vencedor", "+5", "acertou quem ganha"],
    ["Saldo", "+2", "acertou a diferença de gols"],
    ["Exato", "+3", "cravou o placar"],
  ] as const;

  return (
    <div className="rounded-xl border border-line bg-night/60 p-3.5 text-center">
      <p className="text-[12px] text-dim">
        Seu palpite: <b className="text-light">Brasil 2×1 Alemanha</b>
      </p>
      {!revealed ? (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="mt-3 min-h-11 rounded-xl bg-gold px-5 py-2 text-[13px] font-semibold text-night"
        >
          🏁 Apitar o jogo
        </button>
      ) : (
        <div key="r" className="mt-2">
          <p className="bz-pop text-[13px] text-light">
            Resultado: <b>Brasil 2×1 Alemanha</b> — cravou! 🎯
          </p>
          <ul className="mt-2 space-y-1">
            {lines.map(([name, pts, why], i) => (
              <li
                key={name}
                className="bz-pop flex items-center justify-between rounded-lg bg-pitch-2 px-3 py-1.5 text-[12.5px]"
                style={{ animationDelay: `${0.35 + i * 0.45}s` }}
              >
                <span className="text-light">
                  {name} <span className="text-dim">— {why}</span>
                </span>
                <b className="font-num text-gold">{pts}</b>
              </li>
            ))}
          </ul>
          <p
            className="bz-pop mt-2 text-base font-bold text-gold"
            style={{ animationDelay: "1.8s" }}
          >
            Total +10
          </p>
          <button
            type="button"
            onClick={() => setRevealed(false)}
            className="mt-1 text-[11px] text-dim underline"
          >
            ver de novo
          </button>
        </div>
      )}
    </div>
  );
}

function DemoZebra() {
  const options = [
    { label: "Favorito", pct: "60%", bonus: 0, emoji: "🏠" },
    { label: "Equilibrado", pct: "33%", bonus: 1, emoji: "⚖️" },
    { label: "Zebrão", pct: "10%", bonus: 4, emoji: "🦓" },
  ];
  const [picked, setPicked] = useState<number | null>(null);

  return (
    <div className="rounded-xl border border-line bg-night/60 p-3.5 text-center">
      <p className="text-[12px] text-dim">
        Em quem você acredita? Toque para ver o bônus:
      </p>
      <div className="mt-2.5 flex justify-center gap-2">
        {options.map((o, i) => (
          <button
            key={o.label}
            type="button"
            onClick={() => setPicked(i)}
            className={`min-h-11 rounded-xl border px-3 py-2 text-[12px] font-semibold transition-colors ${
              picked === i
                ? "border-gold bg-gold/15 text-gold"
                : "border-line text-light hover:border-gold/50"
            }`}
          >
            <span className="block text-lg">{o.emoji}</span>
            {o.label}
            <span className="block text-[10.5px] text-dim">{o.pct}</span>
          </button>
        ))}
      </div>
      {picked !== null && (
        <p key={picked} className="bz-flip mt-3 text-[13px] text-light">
          {options[picked].bonus > 0 ? (
            <>
              Se acertar, leva{" "}
              <b className="text-gold">+{options[picked].bonus} de zebra</b>{" "}
              por cima dos pontos normais 🦓
            </>
          ) : (
            <>
              Resultado provável: <b className="text-gold">sem bônus extra</b> —
              zebra paga coragem, não obviedade 😉
            </>
          )}
        </p>
      )}
    </div>
  );
}

function DemoDobra() {
  const [on, setOn] = useState(false);
  return (
    <div
      className={`rounded-xl border bg-night/60 p-3.5 text-center transition-colors ${
        on ? "bz-zap border-gold" : "border-line"
      }`}
    >
      <p className="text-[12px] text-dim">
        França × Argentina — seu palpite renderia
      </p>
      <p key={String(on)} className="bz-flip font-num mt-1 text-3xl font-bold text-gold">
        +{on ? 14 : 7}
      </p>
      <button
        type="button"
        onClick={() => setOn((v) => !v)}
        aria-pressed={on}
        className={`mt-2.5 min-h-11 rounded-full border px-4 py-2 text-[12px] font-semibold ${
          on ? "border-gold bg-gold/15 text-gold" : "border-line text-light"
        }`}
      >
        <span className={on ? "bz-zap-icon" : ""}>⚡</span>{" "}
        {on ? "Dobra ativa — vale ×2!" : "Tocar para usar a Dobra"}
      </button>
      <p className="mt-2 text-[11px] text-dim">
        Você tem <b className="text-light">1 dobra por rodada</b> e pode movê-la
        entre jogos até a bola rolar.
      </p>
    </div>
  );
}

function DemoEscudo() {
  const [shields, setShields] = useState(1);
  const [streak, setStreak] = useState(4);
  const [event, setEvent] = useState<"none" | "saved" | "lost">("none");

  const miss = () => {
    if (shields > 0) {
      setShields(0);
      setEvent("saved");
    } else {
      setStreak(0);
      setEvent("lost");
    }
  };
  const reset = () => {
    setShields(1);
    setStreak(4);
    setEvent("none");
  };

  return (
    <div className="rounded-xl border border-line bg-night/60 p-3.5 text-center">
      <p className="text-[12px] text-dim">Sua sequência:</p>
      <p
        key={`${streak}-${event}`}
        className={`mt-1 text-2xl ${event === "saved" ? "bz-shake" : ""}`}
      >
        {streak > 0 ? (
          <>
            <span className="bz-flame">🔥</span>
            <b className="font-num align-middle text-light"> {streak} </b>
            {shields > 0 && <span title="escudo guardado">🛡️</span>}
          </>
        ) : (
          <span className="opacity-50">💨 0</span>
        )}
      </p>
      {event === "saved" && (
        <p className="bz-pop text-[12px] font-semibold text-gold">
          🛡️ Escudo absorveu o zero — sequência sobreviveu!
        </p>
      )}
      {event === "lost" && (
        <p className="bz-pop text-[12px] text-danger">
          Sem escudo… a sequência zerou. 😵
        </p>
      )}
      <div className="mt-2.5 flex justify-center gap-2">
        <button
          type="button"
          onClick={miss}
          disabled={streak === 0}
          className="min-h-11 rounded-xl border border-line px-4 py-2 text-[12px] font-semibold text-light disabled:opacity-40"
        >
          😬 Zerar um jogo
        </button>
        <button
          type="button"
          onClick={reset}
          className="min-h-11 rounded-xl border border-line px-4 py-2 text-[12px] text-dim"
        >
          ↺ De novo
        </button>
      </div>
      <p className="mt-2 text-[11px] text-dim">
        A cada <b className="text-light">5 jogos pontuando</b> você guarda um
        escudo (máx. 2). Ele não protege jogo <i>sem palpite</i>!
      </p>
    </div>
  );
}

function DemoMissao() {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-night/60 p-3.5 text-center">
      <p className="text-[12px] text-dim">Exemplo — missão da rodada:</p>
      <button
        type="button"
        onClick={() => setDone((v) => !v)}
        className={`mt-2 flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-[12.5px] ${
          done ? "border-gold bg-gold/10" : "border-line"
        }`}
      >
        <span className="text-light">
          🦓 <b>Caça à zebra</b> — ganhe bônus de zebra em 1 jogo
        </span>
        {done ? (
          <b key="d" className="bz-pop text-gold">
            ✓ +3
          </b>
        ) : (
          <span className="text-dim">toque p/ cumprir</span>
        )}
      </button>
      <p className="mt-2 text-[11px] text-dim">
        Toda rodada tem <b className="text-light">uma missão</b> (igual para
        todos, vai rodando: zebra, presença, exatos, vidente). Cumpriu, leva{" "}
        <b className="text-gold">+3</b> quando a rodada fecha.
      </p>
    </div>
  );
}

function DemoEarlyBird() {
  const [early, setEarly] = useState(true);
  return (
    <div className="rounded-xl border border-line bg-night/60 p-3.5 text-center">
      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={() => setEarly(true)}
          className={`min-h-11 rounded-xl border px-3 py-2 text-[12px] font-semibold ${
            early ? "border-gold bg-gold/15 text-gold" : "border-line text-light"
          }`}
        >
          📅 Palpitei 2 dias antes
        </button>
        <button
          type="button"
          onClick={() => setEarly(false)}
          className={`min-h-11 rounded-xl border px-3 py-2 text-[12px] font-semibold ${
            !early ? "border-danger/60 bg-danger/10 text-danger" : "border-line text-light"
          }`}
        >
          ⏰ Em cima da hora
        </button>
      </div>
      <p key={String(early)} className="bz-flip mt-3 text-[13px]">
        {early ? (
          <span className="text-gold">
            🐦 Early bird! Rodada inteira com 24h+ de antecedência ={" "}
            <b>+1 ponto</b>
          </span>
        ) : (
          <span className="text-dim">
            Sem bônus — e ainda arrisca esquecer o palpite 😅
          </span>
        )}
      </p>
    </div>
  );
}

/* --------------------------------- wizard --------------------------------- */

const STEPS = [
  {
    icon: "🏆",
    title: "Como nascem os pontos",
    intro:
      "Vencedor +5, saldo +2, exato +3. Errou o vencedor mas chegou perto? Proximidade dá até +2.",
    demo: DemoBasico,
  },
  {
    icon: "🦓",
    title: "Bônus de zebra",
    intro:
      "Acertou um resultado improvável? O sistema paga até +5 por cima — quanto maior o risco, maior o prêmio.",
    demo: DemoZebra,
  },
  {
    icon: "⚡",
    title: "Dobra",
    intro:
      "Uma vez por rodada, escolha UM jogo para valer pontos em dobro. Escolha com sabedoria.",
    demo: DemoDobra,
  },
  {
    icon: "🛡️",
    title: "Escudo de sequência",
    intro:
      "Sua sequência de jogos pontuando agora tem seguro: escudos absorvem um jogo zerado.",
    demo: DemoEscudo,
  },
  {
    icon: "🎯",
    title: "Missão da rodada",
    intro: "Um desafio extra por rodada, igual para todo mundo. Vale +3.",
    demo: DemoMissao,
  },
  {
    icon: "🐦",
    title: "Early bird",
    intro: "Quem palpita cedo ganha. Simples assim.",
    demo: DemoEarlyBird,
  },
];

export function BonusTutorial() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  // Primeira visita: abre sozinho (e nunca mais), depois da página assentar.
  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY)) return;
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, []);

  const close = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setOpen(false);
    setStep(0);
  };

  const current = STEPS[step];
  const Demo = current.demo;
  const last = step === STEPS.length - 1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-9 rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-dim hover:border-gold/50 hover:text-gold"
      >
        ✨ Como pontuar
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-night/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Tutorial de pontuação e bônus"
        >
          <div
            key={step}
            className="bz-pop w-full max-w-md rounded-2xl border border-line bg-gradient-to-br from-pitch-2 to-night p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-lg font-black tracking-wide text-light uppercase italic">
                <span className="mr-1.5">{current.icon}</span>
                {current.title}
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="Fechar tutorial"
                className="min-h-9 px-2 text-dim hover:text-light"
              >
                ✕
              </button>
            </div>
            <p className="mt-1.5 text-[12.5px] text-dim">{current.intro}</p>

            <div className="mt-3">
              <Demo />
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div className="flex gap-1.5" aria-hidden>
                {STEPS.map((s, i) => (
                  <button
                    key={s.title}
                    type="button"
                    onClick={() => setStep(i)}
                    className={`h-2 rounded-full transition-all ${
                      i === step ? "w-5 bg-gold" : "w-2 bg-line"
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-2">
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="min-h-11 rounded-xl border border-line px-4 py-2 text-[13px] text-dim"
                  >
                    Voltar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => (last ? close() : setStep((s) => s + 1))}
                  className="min-h-11 rounded-xl bg-gold px-5 py-2 text-[13px] font-semibold text-night"
                >
                  {last ? "Bora palpitar! ⚽" : "Próximo"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
