import type { Metadata } from "next";
import { Archivo, Chakra_Petch } from "next/font/google";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
  style: ["normal", "italic"],
});

const chakraPetch = Chakra_Petch({
  variable: "--font-chakra-petch",
  subsets: ["latin"],
  weight: ["500", "700"],
});

const baseUrl = "https://bolao.mnrs.com.br";

export const metadata: Metadata = {
  title: "Bolão da Copa 2026",
  description:
    "Chute o placar, some pontos, suba no ranking da firma. Bolão gamificado da Copa do Mundo 2026.",
  metadataBase: new URL(baseUrl),
  openGraph: {
    title: "Bolão da Copa 2026",
    description:
      "Chute o placar, some pontos, suba no ranking da firma. Gamificação, badges e competição.",
    url: baseUrl,
    siteName: "Bolão",
    images: [
      {
        url: `${baseUrl}/og-image.jpeg`,
        width: 1200,
        height: 630,
        alt: "Bolão da Copa 2026",
        type: "image/jpeg",
      },
    ],
    type: "website",
    locale: "pt_BR",
  },
  twitter: {
    card: "summary_large_image",
    title: "Bolão da Copa 2026",
    description:
      "Chute o placar, some pontos, suba no ranking da firma.",
    images: [`${baseUrl}/og-image.jpeg`],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${archivo.variable} ${chakraPetch.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
