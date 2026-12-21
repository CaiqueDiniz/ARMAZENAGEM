import type { NextConfig } from "next";

// Todas as telas mostram dados da operação no momento do acesso, por isso o
// projeto não usa cacheComponents: cada página é montada a cada requisição.
const nextConfig: NextConfig = {
  // O canto esquerdo é do botão Sair.
  devIndicators: { position: "bottom-right" },
  // Lê as próprias fontes do disco e por isso não pode ser empacotado.
  serverExternalPackages: ["pdfkit"],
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
