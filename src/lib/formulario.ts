import { limpar } from "./texto";

const TEXTO_MAXIMO = 300;

/** Campos de texto de um formulário enviado pelo navegador. */
export function entradaDe(dados: FormData): Record<string, string | undefined> {
  return Object.fromEntries([...dados.entries()].filter((par): par is [string, string] => typeof par[1] === "string"));
}

/** "obrigatorio" é a mensagem para quando o texto faltar; nulo quando ele é opcional. */
export function lerTexto(bruto: string | undefined, obrigatorio: string | null): { valor: string | null } | { erro: string } {
  const texto = limpar(bruto);
  if (texto.length > TEXTO_MAXIMO) return { erro: `Use no máximo ${TEXTO_MAXIMO} caracteres.` };
  if (!texto && obrigatorio) return { erro: obrigatorio };
  return { valor: texto || null };
}
