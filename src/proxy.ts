import NextAuth from "next-auth";
import { NextResponse } from "next/server";

import { authConfig } from "@/auth.config";

/**
 * Proxy (ex-middleware no Next 16): só redirecionamento OTIMISTA pelo JWT.
 * A autorização de verdade acontece perto dos dados — `auth()` nas páginas
 * e server actions (padrão recomendado pela doc do Next).
 */
const { auth } = NextAuth(authConfig);

const AUTH_PAGES = ["/entrar", "/cadastro", "/esqueci-senha"];

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const isAuthPage = AUTH_PAGES.includes(nextUrl.pathname);

  // Logado não tem o que fazer nas telas de auth.
  if (isAuthPage) {
    if (isLoggedIn) {
      return NextResponse.redirect(new URL("/jogos", nextUrl));
    }
    return NextResponse.next();
  }

  // Todo o resto do matcher é área protegida.
  if (!isLoggedIn) {
    const login = new URL("/entrar", nextUrl);
    login.searchParams.set("callbackUrl", nextUrl.pathname + nextUrl.search);
    return NextResponse.redirect(login);
  }

  // /admin: checagem otimista de role (a página revalida com auth()).
  if (nextUrl.pathname.startsWith("/admin") && req.auth?.user.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/jogos", nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/jogos/:path*",
    "/ranking/:path*",
    "/meu-jogo/:path*",
    "/conta/:path*",
    "/admin/:path*",
    "/entrar",
    "/cadastro",
    "/esqueci-senha",
  ],
};
