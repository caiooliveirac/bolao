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
  },
  client: {},
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    NODE_ENV: process.env.NODE_ENV,
  },
  emptyStringAsUndefined: true,
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
