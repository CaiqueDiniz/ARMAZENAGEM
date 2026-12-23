import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { lerConteudo, VERSAO, type Conteudo } from "./memoria";
import type { Copia, Copias, Dados, OrigemCopia, Transacao } from "./tipos";

/** Uma cópia automática a cada 6 horas com movimento; as 60 últimas cobrem pelo menos 15 dias. */
const INTERVALO_COPIA_MS = 6 * 3600000;
const MAXIMO_AUTOMATICAS = 60;
const NOME_COPIA = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-(automatica|manual|antes-de-restaurar)\.json$/;

function lerNomeDaCopia(nome: string): Omit<Copia, "tamanho"> | null {
  const m = NOME_COPIA.exec(nome);
  return m && { nome, criadaEm: `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`, origem: m[6] as OrigemCopia };
}

/** No Windows, antivírus e backup podem segurar o arquivo por um instante. */
export async function substituir(origem: string, destino: string) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await rename(origem, destino);
    } catch (erro) {
      const codigo = (erro as NodeJS.ErrnoException).code ?? "";
      if (tentativa === 6 || !["EPERM", "EBUSY", "EACCES"].includes(codigo)) throw erro;
      await new Promise((r) => setTimeout(r, 40 * tentativa));
    }
  }
}

type Origem = {
  pasta: string;
  emFila: <T>(tarefa: () => Promise<T>) => Promise<T>;
  carregar: () => Promise<Dados>;
  /** Grava estes dados no lugar de todos os atuais, junto com o que "depois" fizer. */
  trocarTudo: (dados: Dados, depois: (tx: Transacao) => Promise<void>) => Promise<void>;
};

/** Cópias de segurança em arquivos, iguais para o arquivo local e para o banco de dados. */
export function criarCopias({ pasta: pastaCopias, emFila, carregar, trocarTudo }: Origem) {
  let falhaCopia: string | null = null;
  let ultimaAutomatica: number | null = null;
  let copiando: Promise<unknown> = Promise.resolve();

  async function listarCopias(): Promise<Copia[]> {
    const nomes = await readdir(pastaCopias).catch((erro: NodeJS.ErrnoException) => {
      if (erro.code === "ENOENT") return [];
      throw erro;
    });
    const copias = await Promise.all(
      nomes.map(async (nome) => {
        const lida = lerNomeDaCopia(nome);
        const tamanho = lida && (await stat(join(pastaCopias, nome)).then((s) => s.size, () => null));
        return lida && tamanho !== null ? { ...lida, tamanho } : null;
      }),
    );
    return copias.filter((c) => c !== null).sort((a, b) => b.nome.localeCompare(a.nome));
  }

  /** A cópia tem o mesmo formato do arquivo de dados, mas sem as sessões abertas. */
  async function gravarCopia(dados: Dados, origem: OrigemCopia): Promise<Copia> {
    const texto = JSON.stringify({ versao: VERSAO, dados: { ...dados, sessoes: [] } } satisfies Conteudo);
    const nome = `${new Date().toISOString().replace(/[:.]/g, "-")}-${origem}.json`;
    try {
      await mkdir(pastaCopias, { recursive: true });
      const destino = join(pastaCopias, nome);
      await writeFile(`${destino}.tmp`, texto, "utf8");
      await substituir(`${destino}.tmp`, destino);
      falhaCopia = null;
    } catch (erro) {
      falhaCopia = erro instanceof Error ? erro.message : String(erro);
      console.error(`Não foi possível gravar a cópia de segurança em ${pastaCopias}:`, erro);
      throw erro;
    }
    return { ...lerNomeDaCopia(nome)!, tamanho: Buffer.byteLength(texto) };
  }

  /** Não segura a operação: se a pasta das cópias falhar, a gravação principal já foi feita. */
  function copiarSeForHora(dados: Dados) {
    if (ultimaAutomatica !== null && Date.now() - ultimaAutomatica < INTERVALO_COPIA_MS) return;
    const primeira = ultimaAutomatica === null;
    ultimaAutomatica = Date.now();
    copiando = (async () => {
      if (primeira) {
        // O sistema acabou de abrir: a última cópia pode ser de antes do reinício.
        const ultima = (await listarCopias()).find((c) => c.origem === "automatica");
        const quando = ultima ? Date.parse(ultima.criadaEm) : 0;
        if (Date.now() - quando < INTERVALO_COPIA_MS) {
          ultimaAutomatica = quando;
          return;
        }
      }
      await gravarCopia(dados, "automatica");
      const automaticas = (await listarCopias()).filter((c) => c.origem === "automatica");
      for (const c of automaticas.slice(MAXIMO_AUTOMATICAS)) await rm(join(pastaCopias, c.nome), { force: true });
    })().catch((erro) => {
      falhaCopia ??= erro instanceof Error ? erro.message : String(erro);
      // Tenta de novo em 10 minutos, e não só no próximo intervalo.
      ultimaAutomatica = Date.now() - INTERVALO_COPIA_MS + 10 * 60000;
    });
  }

  const copias: Copias = {
    pasta: pastaCopias,
    falha: () => falhaCopia,
    async listar() {
      await copiando;
      return listarCopias();
    },
    criar: (origem) => emFila(async () => gravarCopia(await carregar(), origem)),
    async ler(nome) {
      // O nome vem do navegador: só passa o formato exato, sem pastas no meio.
      if (!lerNomeDaCopia(nome)) return null;
      return readFile(join(pastaCopias, nome), "utf8").catch((erro: NodeJS.ErrnoException) => {
        if (erro.code === "ENOENT") return null;
        throw erro;
      });
    },
    restaurar: (nome, depois) =>
      emFila(async () => {
        const texto = await copias.ler(nome);
        if (texto === null) return { erro: "Esta cópia não existe mais." };
        const dados = lerConteudo(texto);
        if (!dados) return { erro: "Esta cópia está danificada ou é de outra versão do sistema." };
        if (!dados.usuarios.some((u) => u.ativo && u.perfis.includes("administrador"))) {
          return { erro: "Esta cópia não tem um administrador ativo. Ninguém conseguiria entrar depois." };
        }
        await gravarCopia(await carregar(), "antes-de-restaurar");
        dados.sessoes = [];
        await trocarTudo(dados, depois);
        return { erro: null };
      }),
  };

  return { copias, copiarSeForHora };
}
