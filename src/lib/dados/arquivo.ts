import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { leituraDe, NOVAS, novaFila, separar, tentativasEmMemoria, transacaoEm, VERSAO, type Conteudo } from "./memoria";
import { criarCopias } from "./copias";
import { depositoEmPasta, substituir } from "./pasta-copias";
import type { Armazenamento, Copias, Dados } from "./tipos";

/**
 * Guarda tudo em um arquivo JSON. Serve para um único processo do sistema:
 * as gravações entram em fila e o arquivo é trocado inteiro de uma vez, então
 * uma queda no meio da gravação não deixa o arquivo pela metade.
 */
export function criarArmazenamentoEmArquivo(
  caminho: string,
  dadosIniciais: () => Dados,
  pastaCopias = join(dirname(caminho), "copias"),
): Armazenamento & { copias: Copias } {
  const emFila = novaFila();
  // Evita reler o arquivo inteiro a cada consulta. Vale enquanto o arquivo não mudar.
  let memoria: { versao: string; dados: Dados } | null = null;

  async function versao(): Promise<string> {
    const { mtimeMs, size } = await stat(caminho);
    return `${mtimeMs}-${size}`;
  }

  async function gravar(dados: Dados) {
    await mkdir(dirname(caminho), { recursive: true });
    const temporario = `${caminho}.tmp`;
    const conteudo: Conteudo = { versao: VERSAO, dados };
    await writeFile(temporario, JSON.stringify(conteudo), "utf8");
    await substituir(temporario, caminho);
    memoria = { versao: await versao(), dados };
    copiarSeForHora(dados);
  }

  const { copias, copiarSeForHora } = criarCopias({
    deposito: depositoEmPasta(pastaCopias),
    emFila,
    carregar,
    async trocarTudo(dados, depois) {
      await depois(transacaoEm(dados));
      await gravar(dados);
    },
  });

  async function carregar(): Promise<Dados> {
    let texto: string;
    let lida: string;
    try {
      lida = await versao();
      if (memoria?.versao === lida) return memoria.dados;
      texto = await readFile(caminho, "utf8");
    } catch (erro) {
      if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
      const iniciais = separar(dadosIniciais());
      await gravar(iniciais);
      return iniciais;
    }
    let conteudo: Conteudo;
    try {
      conteudo = JSON.parse(texto);
    } catch {
      throw new Error(`O arquivo de dados ${caminho} está danificado. Restaure uma cópia antes de continuar.`);
    }
    if (conteudo.versao !== VERSAO) {
      throw new Error(`O arquivo de dados está na versão ${conteudo.versao}; o sistema espera a ${VERSAO}.`);
    }
    const dados = separar({ ...structuredClone(NOVAS), ...conteudo.dados });
    memoria = { versao: lida, dados };
    return dados;
  }

  return {
    ...leituraDe(() => emFila(carregar)),
    transacao: (executar) =>
      emFila(async () => {
        // Trabalha em listas separadas: se der erro, o que está em memória continua certo.
        const dados = separar(await carregar());
        const resultado = await executar(transacaoEm(dados));
        await gravar(dados);
        return resultado;
      }),
    versao: () => emFila(() => carregar().then(versao)),
    tentativas: tentativasEmMemoria(),
    copias,
  };
}
