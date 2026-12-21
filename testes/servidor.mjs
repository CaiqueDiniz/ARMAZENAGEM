// Sobe o sistema na porta 3201 com os dados de teste definidos em .env.teste.
import { spawn } from "node:child_process";

process.loadEnvFile(".env.teste");
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", "3201"], { stdio: "inherit" });
next.on("exit", (codigo) => process.exit(codigo ?? 0));
