import { lerConteudo, VERSAO, type Conteudo } from "./memoria";
import type { Copia, Copias, Dados, OrigemCopia, Transacao } from "./tipos";

/** Uma cópia automática a cada 6 horas com movimento: 60 cobrem pelo menos 15 dias. */
const INTERVALO_COPIA_MS = 6 * 3600000;
const NOME_COPIA = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-(automatica|manual|antes-de-restaurar)\.json$/;

function lerNomeDaCopia(nome: string): Omit<Copia, "tamanho"> | null {
  const m = NOME_COPIA.exec(nome);
  return m && { nome, criadaEm: `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`, origem: m[6] as OrigemCopia };
}

/** Onde as cópias ficam: uma pasta (pasta-copias.ts) ou uma tabela do banco (banco-apoio.ts). */
export type Deposito = {
  /** Nulo quando ficam no banco. */
  pasta: string | null;
  maximoAutomaticas: number;
  listar(): Promise<{ nome: string; tamanho: number }[]>;
  gravar(nome: string, texto: string): Promise<void>;
  ler(nome: string): Promise<string | null>;
  apagar(nome: string): Promise<void>;
};

type Origem = {
  deposito: Deposito;
  emFila: <T>(tarefa: () => Promise<T>) => Promise<T>;
  carregar: () => Promise<Dados>;
  /** Grava estes dados no lugar de todos os atuais, junto com o que "depois" fizer. */
  trocarTudo: (dados: Dados, depois: (tx: Transacao) => Promise<void>) => Promise<void>;
  /** Avisa que a tarefa continua depois da resposta, para o processo não ser encerrado antes. */
  emSegundoPlano?: (tarefa: Promise<unknown>) => void;
};

/** Cópias de segurança, iguais para o arquivo local e para o banco de dados. */
export function criarCopias({ deposito, emFila, carregar, trocarTudo, emSegundoPlano }: Origem) {
  let falhaCopia: string | null = null;
  let ultimaAutomatica: number | null = null;
  let copiando: Promise<unknown> = Promise.resolve();

  async function listarCopias(): Promise<Copia[]> {
    const copias = (await deposito.listar()).map(({ nome, tamanho }) => {
      const lida = lerNomeDaCopia(nome);
      return lida && { ...lida, tamanho };
    });
    return copias.filter((c) => c !== null).sort((a, b) => b.nome.localeCompare(a.nome));
  }

  /** A cópia tem o mesmo formato do arquivo de dados, mas sem as sessões abertas. */
  async function gravarCopia(dados: Dados, origem: OrigemCopia): Promise<Copia> {
    const texto = JSON.stringify({ versao: VERSAO, dados: { ...dados, sessoes: [] } } satisfies Conteudo);
    const nome = `${new Date().toISOString().replace(/[:.]/g, "-")}-${origem}.json`;
    try {
      await deposito.gravar(nome, texto);
      falhaCopia = null;
    } catch (erro) {
      falhaCopia = erro instanceof Error ? erro.message : String(erro);
      console.error("Não foi possível gravar a cópia de segurança:", erro);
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
      for (const c of automaticas.slice(deposito.maximoAutomaticas)) await deposito.apagar(c.nome);
    })().catch((erro) => {
      falhaCopia ??= erro instanceof Error ? erro.message : String(erro);
      // Tenta de novo em 10 minutos, e não só no próximo intervalo.
      ultimaAutomatica = Date.now() - INTERVALO_COPIA_MS + 10 * 60000;
    });
    emSegundoPlano?.(copiando);
  }

  const copias: Copias = {
    pasta: deposito.pasta,
    maximoAutomaticas: deposito.maximoAutomaticas,
    falha: () => falhaCopia,
    async listar() {
      await copiando;
      return listarCopias();
    },
    criar: (origem) => emFila(async () => gravarCopia(await carregar(), origem)),
    async ler(nome) {
      // O nome vem do navegador: só passa o formato exato, sem pastas no meio.
      if (!lerNomeDaCopia(nome)) return null;
      return deposito.ler(nome);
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
