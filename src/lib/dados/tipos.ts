export type Registro = { id: string; criadoEm: string; atualizadoEm: string };

/** Base de todo cadastro. Cadastros são inativados, nunca excluídos. */
export type Cadastro = Registro & { nome: string; ativo: boolean };

export type Produto = Cadastro & { codigo: string | null };

export type ItemClassificacao = Cadastro & {
  produtoId: string;
  unidade: string;
  limite: number | null;
  ordem: number;
};

export type Situacao = "operando" | "manutencao";

export type Tombador = Cadastro & { situacao: Situacao; observacao: string | null };

export type Silo = Cadastro & {
  local: "silo" | "armazem" | "outro";
  capacidade: number | null;
  produtoId: string | null;
  situacao: Situacao;
};

export type MotivoParada = Cadastro & { natureza: "programada" | "nao_programada" };

export type ItemChecklist = Cadastro & { obrigatorio: boolean; ordem: number };

export type Turno = Cadastro & { inicio: string; fim: string };

export type LimitesAlerta = Registro & {
  classificacao: number;
  patio: number;
  esperaTombador: number;
  descarga: number;
  permanencia: number;
  parada: number;
};

export type Perfil =
  | "administrador"
  | "gestor"
  | "portaria"
  | "classificacao"
  | "patio"
  | "tombador"
  | "painel";

export type Usuario = Registro & {
  nome: string;
  login: string;
  senhaHash: string;
  perfis: Perfil[];
  ativo: boolean;
  deveTrocarSenha: boolean;
  ultimoAcessoEm: string | null;
};

/** O id é o hash do token; o token em si só existe no cookie do navegador. */
export type Sessao = Registro & { usuarioId: string; expiraEm: string };

export type Mudanca = { campo: string; antes: string; depois: string };

export type AcaoAuditoria = "criou" | "alterou" | "inativou" | "reativou" | "redefiniu a senha de" | "cancelou" | "fez" | "baixou" | "restaurou";

export type EntradaAuditoria = Registro & {
  usuarioId: string;
  usuarioNome: string;
  acao: AcaoAuditoria;
  entidade: string;
  registroId: string;
  registroNome: string;
  mudancas: Mudanca[];
};

/** Na ordem do fluxo; as três últimas são situações excepcionais. */
export type StatusCarga =
  | "aguardando_classificacao"
  | "em_classificacao"
  | "patio"
  | "convocado"
  | "encaminhado"
  | "no_tombador"
  | "em_descarga"
  | "descarregada"
  | "finalizada"
  | "retida"
  | "recusada"
  | "cancelada";

export type Marcos = {
  entrada: string;
  inicioClassificacao?: string;
  fimClassificacao?: string;
  entradaPatio?: string;
  convocacao?: string;
  saidaPatio?: string;
  chegadaTombador?: string;
  inicioDescarga?: string;
  fimDescarga?: string;
  saida?: string;
};

/** Nome, unidade e limite são copiados do cadastro: valem os do dia da classificação. */
export type ItemMedido = {
  nome: string;
  unidade: string;
  limite: number | null;
  valor: number;
  foraDoPadrao: boolean;
};

export type RespostaChecklist = {
  pergunta: string;
  obrigatorio: boolean;
  resposta: "conforme" | "nao_conforme" | null;
  observacao: string | null;
};

export type Checklist = { em: string; por: string; tombador: string; aprovado: boolean; respostas: RespostaChecklist[] };

/** Percentual da carga em cada silo. O peso só é conhecido na saída. */
export type Destino = { siloId: string; siloNome: string; percentual: number };

export type Carga = Registro & {
  numero: number;
  ticket: string | null;
  placa: string;
  transportadora: string | null;
  motorista: string | null;
  produtoId: string;
  produtoNome: string;
  /** Pesos em quilos. */
  pesoBruto: number | null;
  tara: number | null;
  status: StatusCarga;
  /** Por que foi retida, recusada ou cancelada. */
  motivo: string | null;
  marcos: Marcos;
  classificacao: { por: string; itens: ItemMedido[]; observacao: string | null } | null;
  /** Quem tem o menor número é atendido antes. Só vale no pátio. */
  ordemPatio: number | null;
  tombadorId: string | null;
  tombadorNome: string | null;
  checklists: Checklist[];
  destinos: Destino[];
  ocorrencias: { em: string; por: string; texto: string }[];
};

/** Cada passo da carga, para contar a trajetória completa depois. */
export type EventoCarga = Registro & {
  cargaId: string;
  titulo: string;
  detalhe: string | null;
  usuarioId: string;
  usuarioNome: string;
};

/** O que parou: um equipamento cadastrado ou um setor (ver SETORES em paradas/locais.ts). */
export type LocalParada = { tipo: "tombador" | "silo" | "setor"; id: string; nome: string };

export type Parada = Registro & {
  motivoId: string;
  /** Nome e natureza são copiados do cadastro: valem os do dia da parada. */
  motivoNome: string;
  natureza: MotivoParada["natureza"];
  local: LocalParada;
  /** Carga que estava descarregando no tombador quando ele parou. */
  cargaId: string | null;
  cargaPlaca: string | null;
  inicio: string;
  /** Vazio enquanto a parada está acontecendo. */
  fim: string | null;
  observacao: string | null;
  abertaPor: string;
  encerradaPor: string | null;
};

/** Últimos dados usados com a placa, para não digitar tudo de novo. */
export type Veiculo = Registro & { placa: string; transportadora: string | null; motorista: string | null };

export type Colecoes = {
  usuarios: Usuario;
  sessoes: Sessao;
  produtos: Produto;
  itensClassificacao: ItemClassificacao;
  tombadores: Tombador;
  silos: Silo;
  motivosParada: MotivoParada;
  itensChecklist: ItemChecklist;
  turnos: Turno;
  limitesAlerta: LimitesAlerta;
  veiculos: Veiculo;
  cargas: Carga;
  eventosCarga: EventoCarga;
  paradas: Parada;
  auditoria: EntradaAuditoria;
};

export type NomeColecao = keyof Colecoes;
export type Dados = { [C in NomeColecao]: Colecoes[C][] };

/** Os históricos só aceitam inclusão. */
export type Historico = "auditoria" | "eventosCarga";
export type ColecaoEditavel = Exclude<NomeColecao, Historico>;

export interface Leitura {
  listar<C extends NomeColecao>(colecao: C): Promise<Colecoes[C][]>;
  buscar<C extends NomeColecao>(colecao: C, id: string): Promise<Colecoes[C] | null>;
}

export interface Transacao extends Leitura {
  /** Gera id e datas quando não informados. */
  inserir<C extends NomeColecao>(
    colecao: C,
    registro: Omit<Colecoes[C], keyof Registro> & { id?: string },
  ): Promise<Colecoes[C]>;
  atualizar<C extends ColecaoEditavel>(
    colecao: C,
    id: string,
    campos: Partial<Omit<Colecoes[C], keyof Registro>>,
  ): Promise<Colecoes[C]>;
  remover<C extends ColecaoEditavel>(colecao: C, id: string): Promise<void>;
}

export type OrigemCopia = "automatica" | "manual" | "antes-de-restaurar";
export type Copia = { nome: string; criadaEm: string; tamanho: number; origem: OrigemCopia };

/**
 * Cópias de segurança, em uma pasta ou em uma tabela do banco.
 */
export interface Copias {
  /** Nulo quando ficam no banco. */
  pasta: string | null;
  /** Quantas automáticas são guardadas. */
  maximoAutomaticas: number;
  /** Da mais nova para a mais antiga. */
  listar(): Promise<Copia[]>;
  /** Por que a última tentativa não deu certo, ou nulo. */
  falha(): string | null;
  criar(origem: OrigemCopia): Promise<Copia>;
  /** Nulo quando a cópia não existe. */
  ler(nome: string): Promise<string | null>;
  /**
   * Troca todos os dados pelos da cópia, guardando antes uma cópia dos atuais.
   * As sessões não voltam. Dentro de "depois" já valem os dados restaurados.
   */
  restaurar(nome: string, depois: (tx: Transacao) => Promise<void>): Promise<{ erro: string | null }>;
}

/** Conta as senhas erradas de cada login. */
export interface Tentativas {
  /** Falso quando o limite já foi atingido. A contagem zera depois de "duracaoMs" sem nova tentativa. */
  contar(chave: string, maximo: number, duracaoMs: number): Promise<boolean>;
  limpar(chave: string): Promise<void>;
}

/**
 * Único ponto de contato do sistema com a gravação. Há duas implementações, um
 * banco Postgres (postgres.ts) e um arquivo local (arquivo.ts); index.ts escolhe.
 */
export interface Armazenamento extends Leitura {
  /** Ou grava tudo o que foi feito dentro da função, ou não grava nada. */
  transacao<T>(executar: (tx: Transacao) => Promise<T>): Promise<T>;
  /** Muda sempre que algo é gravado. As telas usam para saber se precisam atualizar. */
  versao(): Promise<string>;
  tentativas: Tentativas;
}
