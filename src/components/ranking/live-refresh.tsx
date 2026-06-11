"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Enquanto há jogo ao vivo, recarrega os dados do servidor a cada
 * `seconds` — o quadro projetado acompanha o placar sem websocket.
 */
export function LiveRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();

  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);

  return null;
}
