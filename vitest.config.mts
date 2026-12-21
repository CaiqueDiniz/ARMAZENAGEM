import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // As senhas são lentas de propósito, e a máquina pode estar ocupada.
    testTimeout: 20000, include: ["testes/**/*.test.ts"] },
});
