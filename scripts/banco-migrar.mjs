// Cria ou atualiza as tabelas no banco de DATABASE_URL (.env.local). Pode rodar mais de uma vez.
import nextEnv from "@next/env";
import { conectar } from "../src/lib/dados/conexao.ts";
import { aplicarMigracoes } from "./migracoes.mjs";

// O mesmo leitor do sistema: se a senha funcionar aqui, funciona lá.
nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error: console.error });
if (!process.env.DATABASE_URL) {
  console.error("Falta DATABASE_URL no arquivo .env.local. Veja o README, em Banco de dados.");
  process.exit(1);
}

let sql;
try {
  sql = conectar(process.env.DATABASE_URL);
  const aplicadas = await aplicarMigracoes(sql);
  console.log(aplicadas.length ? `Aplicadas:\n${aplicadas.join("\n")}` : "O banco já estava atualizado.");
  const [{ tabelas }] = await sql`select count(*)::int as tabelas from pg_tables where schemaname = 'public'`;
  console.log(`Tabelas no banco: ${tabelas}`);
} catch (erro) {
  // Só a mensagem: o erro completo pode trazer o endereço com a senha.
  console.error(`Não deu certo: ${erro.code ? `${erro.code} ` : ""}${erro.message}`);
  process.exitCode = 1;
} finally {
  await sql?.end({ timeout: 5 });
}
