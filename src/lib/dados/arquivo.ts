import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type {
  Armazenamento,
  Colecoes,
  Copia,
  Copias,
  Dados,
  Leitura,
  NomeColecao,
  OrigemCopia,
  Registro,
  Transacao,
} from "./tipos";

const VERSAO = 1;

type Conteudo = { versao: number; dados: Dados };

const HISTORICOS: NomeColecao[] = ["auditoria", "eventosCarga"];

/** Coleções criadas depois da primeira versão: não existem em arquivos antigos. */
const NOVAS = { veiculos: [], cargas: [], eventosCarga: [], paradas: [] } satisfies Partial<Dados>;

/** Uma cópia automática a cada 6 horas com movimento; as 60 últimas cobrem pelo menos 15 dias. */
const INTERVALO_COPIA_MS = 6 * 3600000;
const MAXIMO_AUTOMATICAS = 60;
const NOME_COPIA = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-(automatica|manual|antes-de-restaurar)\.json$/;

function lerNomeDaCopia(nome: string): Omit<Copia, "tamanho"> | null {
  const m = NOME_COPIA.exec(nome);
  return m && { nome, criadaEm: `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`, origem: m[6] as OrigemCopia };
}

/**
 * Registro guardado não muda: alterar é trocar por outro. Por isso consultas e gravações podem usar os mesmos
 * objetos, sem duplicar tudo a cada vez, e uma alteração direta por engano gera erro em vez de estragar a memória.
 */
function congelar<T>(valor: T): T {
  if (typeof valor !== "object" || valor === null || Object.isFrozen(valor)) return valor;
  Object.values(valor).forEach(congelar);
  return Object.freeze(valor);
}

/** Congela os registros e devolve listas novas, que podem receber e perder registros. */
function separar(dados: Dados): Dados {
  const nomes = Object.keys(COLECOES) as NomeColecao[];
  return Object.fromEntries(nomes.map((c) => [c, (dados[c] as Registro[]).map(congelar)])) as unknown as Dados;
}

/** Confere se o texto é mesmo um arquivo de dados completo deste sistema. */
function lerConteudo(texto: string): Dados | null {
  try {
    const { versao, dados } = JSON.parse(texto) as Conteudo;
    if (versao !== VERSAO) return null;
    const completos = { ...structuredClone(NOVAS), ...dados };
    const nomes = Object.keys(COLECOES) as NomeColecao[];
    return nomes.every((c) => Array.isArray(completos[c])) ? separar(completos) : null;
  } catch {
    return null;
  }
}

const COLECOES: Record<NomeColecao, true> = {
  usuarios: true,
  sessoes: true,
  produtos: true,
  itensClassificacao: true,
  tombadores: true,
  silos: true,
  motivosParada: true,
  itensChecklist: true,
  turnos: true,
  limitesAlerta: true,
  veiculos: true,
  cargas: true,
  eventosCarga: true,
  paradas: true,
  auditoria: true,
};

function leituraDe(dados: () => Promise<Dados>): Leitura {
  return {
    async listar(colecao) {
      return (await dados())[colecao].slice() as Colecoes[typeof colecao][];
    },
    async buscar(colecao, id) {
      const lista = (await dados())[colecao] as Colecoes[typeof colecao][];
      return lista.find((r) => r.id === id) ?? null;
    },
  };
}

function transacaoEm(dados: Dados): Transacao {
  const posicao = (colecao: NomeColecao, id: string) => {
    if (HISTORICOS.includes(colecao)) throw new Error(`O histórico ${colecao} não pode ser alterado.`);
    const i = dados[colecao].findIndex((r) => r.id === id);
    if (i < 0) throw new Error(`Registro ${id} não existe em ${colecao}.`);
    return i;
  };

  return {
    ...leituraDe(async () => dados),
    async inserir(colecao, registro) {
      const agora = new Date().toISOString();
      const novo = { id: randomUUID(), ...registro, criadoEm: agora, atualizadoEm: agora };
      const lista = dados[colecao] as Registro[];
      if (lista.some((r) => r.id === novo.id)) throw new Error(`Id repetido em ${colecao}.`);
      lista.push(congelar(structuredClone(novo)));
      return novo as unknown as Colecoes[typeof colecao];
    },
    async atualizar(colecao, id, campos) {
      const i = posicao(colecao, id);
      const lista = dados[colecao] as Registro[];
      const novo = { ...lista[i], ...campos, id, atualizadoEm: new Date().toISOString() };
      lista[i] = congelar(structuredClone(novo));
      return novo as unknown as Colecoes[typeof colecao];
    },
    async remover(colecao, id) {
      dados[colecao].splice(posicao(colecao, id), 1);
    },
  };
}

/** No Windows, antivírus e backup podem segurar o arquivo por um instante. */
async function substituir(origem: string, destino: string) {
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
  let fila: Promise<unknown> = Promise.resolve();
  // Evita reler o arquivo inteiro a cada consulta. Vale enquanto o arquivo não mudar.
  let memoria: { versao: string; dados: Dados } | null = null;

  async function versao(): Promise<string> {
    const { mtimeMs, size } = await stat(caminho);
    return `${mtimeMs}-${size}`;
  }

  function emFila<T>(tarefa: () => Promise<T>): Promise<T> {
    const resultado = fila.then(tarefa);
    fila = resultado.catch(() => {});
    return resultado;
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
        await depois(transacaoEm(dados));
        await gravar(dados);
        return { erro: null };
      }),
  };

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
    copias,
  };
}
