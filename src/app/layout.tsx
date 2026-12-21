import type { Metadata } from "next";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-500.css";
import "@fontsource/barlow-semi-condensed/latin-600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Recebimento de grãos", template: "%s | Recebimento de grãos" },
  description: "Gestão operacional e rastreabilidade de grãos",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh font-sans text-base antialiased">{children}</body>
    </html>
  );
}
