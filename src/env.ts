import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Validação de variáveis de ambiente em runtime (falha cedo no boot).
 * Variáveis novas entram aqui E no .env.example.
 */
export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    // Auth.js v5 — gere com: openssl rand -base64 32
    AUTH_SECRET: z.string().min(32),
    // URL pública canônica (produção: https://bolao.mnrs.com.br).
    // Em dev pode ficar vazia — links de email caem no localhost.
    AUTH_URL: z.url().optional(),

    // Protege /api/cron/lock-matches (systemd timer a cada 10min).
    CRON_SECRET: z.string().min(16).optional(),

    // Provider externo de dificuldade (Fase 4); ausente → pulado na cadeia.
    EXTERNAL_PREDICTION_URL: z.url().optional(),

    // Provider 2 (Elo/FIFA) — desligado por padrão (SPEC §5).
    DIFFICULTY_ELO_ENABLED: z
      .string()
      .default("0")
      .transform((v) => v === "1" || v === "true"),

    // Placar ao vivo via ESPN (/api/cron/sync-live-scores) — desligado
    // por padrão; o form manual do admin segue como fallback.
    LIVE_SCORES_ENABLED: z
      .string()
      .default("0")
      .transform((v) => v === "1" || v === "true"),

    // SMTP do "esqueci minha senha". Sem SMTP_HOST → loga no console.
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    EMAIL_FROM: z.string().default("Bolão <no-reply@bolao.mnrs.com.br>"),
  },
  client: {},
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    NODE_ENV: process.env.NODE_ENV,
    AUTH_SECRET: process.env.AUTH_SECRET,
    AUTH_URL: process.env.AUTH_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    EXTERNAL_PREDICTION_URL: process.env.EXTERNAL_PREDICTION_URL,
    DIFFICULTY_ELO_ENABLED: process.env.DIFFICULTY_ELO_ENABLED,
    LIVE_SCORES_ENABLED: process.env.LIVE_SCORES_ENABLED,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASSWORD: process.env.SMTP_PASSWORD,
    EMAIL_FROM: process.env.EMAIL_FROM,
  },
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});

/** Base para links absolutos em emails (reset de senha etc.). */
export function appBaseUrl(): string {
  return env.AUTH_URL ?? "http://localhost:3000";
}
