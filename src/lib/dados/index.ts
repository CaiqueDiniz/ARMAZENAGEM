import { resolve } from "node:path";
import { criarArmazenamentoEmArquivo } from "./arquivo";
import { dadosIniciais } from "./iniciais";
import type { Armazenamento, Copias } from "./tipos";

// Guardado no globalThis porque o Next carrega este módulo mais de uma vez e a
// fila de gravação precisa ser única no processo.
const global = globalThis as typeof globalThis & { __armazenamento?: Armazenamento & { copias: Copias } };

const pasta = resolve(/*turbopackIgnore: true*/ process.env.DADOS_DIR || "dados");

const local = (global.__armazenamento ??= criarArmazenamentoEmArquivo(
  resolve(/*turbopackIgnore: true*/ pasta, "sistema.json"),
  dadosIniciais,
  process.env.COPIAS_DIR ? resolve(/*turbopackIgnore: true*/ process.env.COPIAS_DIR) : undefined,
));

export const armazenamento: Armazenamento = local;
export const copias: Copias = local.copias;
