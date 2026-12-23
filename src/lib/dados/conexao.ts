import { readFileSync } from "node:fs";
import postgres from "postgres";

function senhaDoBanco() {
  const senha = process.env.DATABASE_PASSWORD;
  if (!senha) throw new Error("Falta a senha do banco: preencha DATABASE_PASSWORD no arquivo .env.local.");
  return senha;
}

/** Também é usado por scripts/banco-migrar.mjs, por isso não importa nada do resto do sistema. */
export function conectar(endereco: string) {
  const { hostname, port, password } = new URL(endereco);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  // Na porta 6543 cada transação pode usar uma conexão diferente, o que não combina com consultas preparadas.
  const porTransacao = port === "6543";
  const ca = process.env.DATABASE_CA;
  return postgres(endereco, {
    // A senha fica separada do endereço para aceitar símbolos como @ e /. Só é pedida ao conectar.
    ...(password ? {} : { password: senhaDoBanco }),
    ssl: local ? false : ca ? { ca: readFileSync(/*turbopackIgnore: true*/ ca, "utf8") } : "require",
    max: 3,
    idle_timeout: porTransacao ? 20 : 300,
    connect_timeout: 15,
    query_timeout: 60,
    onnotice: false,
    prepare: !porTransacao,
    ...(porTransacao ? { max_pipeline: 1 } : {}),
    types: { numero: { to: 1700, from: [1700, 20], serialize: String, parse: Number } },
    connection: { application_name: "recebimento-de-graos" },
  });
}
