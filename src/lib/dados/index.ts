import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { criarArmazenamentoEmArquivo } from "./arquivo";
import { conectar } from "./conexao";
import { dadosIniciais } from "./iniciais";
import { lerConteudo } from "./memoria";
import { criarArmazenamentoEmPostgres } from "./postgres";
import type { Armazenamento, Copias, Dados } from "./tipos";

// Guardado no globalThis porque o Next carrega este módulo mais de uma vez e a
// fila de gravação e as conexões com o banco precisam ser únicas no processo.
const global = globalThis as typeof globalThis & { __armazenamento?: Armazenamento & { copias: Copias } };

const pasta = resolve(/*turbopackIgnore: true*/ process.env.DADOS_DIR || "dados");
const arquivo = resolve(/*turbopackIgnore: true*/ pasta, "sistema.json");
const pastaCopias = resolve(/*turbopackIgnore: true*/ process.env.COPIAS_DIR || resolve(pasta, "copias"));

/** Na primeira conexão, o banco vazio recebe o que já estava no arquivo local. As pessoas entram de novo. */
function dadosParaBancoVazio(): Dados {
  if (!existsSync(/*turbopackIgnore: true*/ arquivo)) return dadosIniciais();
  const dados = lerConteudo(readFileSync(/*turbopackIgnore: true*/ arquivo, "utf8"));
  if (!dados) throw new Error(`O arquivo ${arquivo} está danificado e não pôde ser levado para o banco.`);
  return { ...dados, sessoes: [] };
}

const criado = (global.__armazenamento ??= process.env.DATABASE_URL
  ? criarArmazenamentoEmPostgres(conectar(process.env.DATABASE_URL), dadosParaBancoVazio, pastaCopias)
  : criarArmazenamentoEmArquivo(arquivo, dadosIniciais, pastaCopias));

export const armazenamento: Armazenamento = criado;
export const copias: Copias = criado.copias;
