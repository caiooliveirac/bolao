import type { NextAuthConfig } from "next-auth";

import type { Role } from "@/generated/prisma/client";

/**
 * Config edge-safe (sem Prisma/argon2) — compartilhada entre o proxy
 * (checagem otimista do JWT) e a instância completa em src/auth.ts.
 */
export const authConfig = {
  // Self-hosted atrás do nginx: o host que chega já foi filtrado pelo
  // reverse proxy; em produção AUTH_URL fixa a URL canônica.
  trustHost: true,
  pages: {
    signIn: "/entrar",
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 dias
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      // No login, copia id e role do usuário para o JWT.
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      // O cast cobre a augmentação de "next-auth/jwt", que não alcança o
      // tipo do token neste callback no beta atual do Auth.js.
      session.user.id = token.id as string;
      session.user.role = token.role as Role;
      return session;
    },
  },
} satisfies NextAuthConfig;
