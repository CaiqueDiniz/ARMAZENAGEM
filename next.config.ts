import type { NextConfig } from "next";

// Todas as telas mostram dados da operação no momento do acesso, por isso o
// projeto não usa cacheComponents: cada página é montada a cada requisição.
const nextConfig: NextConfig = {
  // O canto esquerdo é do botão Sair.
  devIndicators: { position: "bottom-right" },
  // Lê as próprias fontes do disco e por isso não pode ser empacotado.
  serverExternalPackages: ["pdfkit"],
  // As fontes dos PDFs são abertas pelo caminho, então o Next não descobre sozinho que precisa delas.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/@fontsource/barlow*/files/barlow*-latin-[46]00-normal.woff"],
  },
  // Dados e senhas deste computador nunca entram no pacote publicado.
  outputFileTracingExcludes: { "/**": ["./dados/**", "./dados-teste/**", "./.env*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
