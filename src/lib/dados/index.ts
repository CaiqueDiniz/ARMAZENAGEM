import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { after } from "next/server";
import { NA_VERCEL } from "../ambiente";
import { criarArmazenamentoEmArquivo } from "./arquivo";
import { depositoNoBanco } from "./banco-apoio";
import { conectar } from "./conexao";
import { dadosIniciais } from "./iniciais";
import { lerConteudo } from "./memoria";
import { depositoEmPasta } from "./pasta-copias";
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

function abrirBanco(endereco: string) {
  const sql = conectar(endereco);
  if (!NA_VERCEL) return criarArmazenamentoEmPostgres(sql, dadosParaBancoVazio, depositoEmPasta(pastaCopias));
  return criarArmazenamentoEmPostgres(sql, dadosIniciais, depositoNoBanco(sql), {
    // Outro processo pode ter acabado de gravar, inclusive a sessão de quem entrou agora.
    validadeMs: 0,
    emSegundoPlano: (tarefa) => after(() => tarefa),
  });
}

function abrir() {
  const endereco = process.env.DATABASE_URL;
  if (NA_VERCEL && (!endereco || !process.env.DATABASE_PASSWORD)) {
    throw new Error("Faltam DATABASE_URL e DATABASE_PASSWORD nas variáveis de ambiente do projeto na Vercel.");
  }
  return endereco ? abrirBanco(endereco) : criarArmazenamentoEmArquivo(arquivo, dadosIniciais, pastaCopias);
}

const criado = (global.__armazenamento ??= abrir());

export const armazenamento: Armazenamento = criado;
export const copias: Copias = criado.copias;
