import type { ColecaoEditavel } from "../dados/tipos";

type Base = {
  nome: string;
  rotulo: string;
  ajuda?: string;
  opcional?: boolean;
  /** Some da tabela e aparece só no formulário. */
  foraDaTabela?: boolean;
};

export type Campo = Base &
  (
    | { tipo: "texto"; limite: number; exemplo?: string }
    | { tipo: "numero"; min: number; max: number; inteiro?: boolean; unidade?: string }
    | { tipo: "opcao"; opcoes: { valor: string; rotulo: string }[] }
    | { tipo: "simNao" }
    | { tipo: "hora" }
    | { tipo: "produto"; vazio?: string }
  );

export type Definicao = {
  colecao: ColecaoEditavel;
  titulo: string;
  singular: string;
  /** "Novo produto", mas "Nova pergunta". */
  feminino?: boolean;
  descricao: string;
  campos: Campo[];
  ordenarPor: string[];
  /** Separa a tabela em um grupo por produto; o nome pode repetir entre grupos. */
  porProduto?: boolean;
};

const situacao: Campo = {
  nome: "situacao",
  rotulo: "Situação",
  tipo: "opcao",
  opcoes: [
    { valor: "operando", rotulo: "Operando" },
    { valor: "manutencao", rotulo: "Em manutenção" },
  ],
};

const posicao: Campo = {
  nome: "ordem",
  rotulo: "Posição",
  tipo: "numero",
  min: 1,
  max: 999,
  inteiro: true,
  ajuda: "Ordem em que aparece para o operador.",
};

export const DEFINICOES = {
  produtos: {
    colecao: "produtos",
    titulo: "Produtos",
    singular: "produto",
    descricao: "Grãos que a unidade recebe.",
    ordenarPor: ["nome"],
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", limite: 60, exemplo: "Soja" },
      { nome: "codigo", rotulo: "Código interno", tipo: "texto", limite: 20, opcional: true },
    ],
  },
  classificacao: {
    colecao: "itensClassificacao",
    titulo: "Itens de classificação",
    singular: "item de classificação",
    descricao: "O que o classificador mede em cada produto e o limite aceito.",
    ordenarPor: ["ordem", "nome"],
    porProduto: true,
    campos: [
      { nome: "produtoId", rotulo: "Produto", tipo: "produto", foraDaTabela: true },
      { nome: "nome", rotulo: "Item", tipo: "texto", limite: 60, exemplo: "Umidade" },
      { nome: "unidade", rotulo: "Unidade de medida", tipo: "texto", limite: 10, exemplo: "%" },
      {
        nome: "limite",
        rotulo: "Limite máximo",
        tipo: "numero",
        min: 0,
        max: 100000,
        opcional: true,
        ajuda: "Acima deste valor o item fica fora do padrão. Deixe vazio se não houver limite.",
      },
      posicao,
    ],
  },
  tombadores: {
    colecao: "tombadores",
    titulo: "Tombadores",
    singular: "tombador",
    descricao: "Equipamentos onde os caminhões descarregam.",
    ordenarPor: ["nome"],
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", limite: 40, exemplo: "Tombador 1" },
      situacao,
      { nome: "observacao", rotulo: "Observação", tipo: "texto", limite: 200, opcional: true },
    ],
  },
  silos: {
    colecao: "silos",
    titulo: "Silos e armazéns",
    singular: "local de armazenagem",
    descricao: "Destinos possíveis para o grão descarregado.",
    ordenarPor: ["nome"],
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", limite: 40, exemplo: "Silo 1" },
      {
        nome: "local",
        rotulo: "Tipo",
        tipo: "opcao",
        opcoes: [
          { valor: "silo", rotulo: "Silo" },
          { valor: "armazem", rotulo: "Armazém" },
          { valor: "outro", rotulo: "Outro local" },
        ],
      },
      { nome: "produtoId", rotulo: "Produto", tipo: "produto", opcional: true, vazio: "Qualquer produto" },
      {
        nome: "capacidade",
        rotulo: "Capacidade",
        tipo: "numero",
        min: 1,
        max: 10000000,
        unidade: "t",
        opcional: true,
      },
      situacao,
    ],
  },
  paradas: {
    colecao: "motivosParada",
    titulo: "Motivos de parada",
    singular: "motivo de parada",
    descricao: "Opções para justificar uma interrupção da operação.",
    ordenarPor: ["nome"],
    campos: [
      { nome: "nome", rotulo: "Motivo", tipo: "texto", limite: 80, exemplo: "Falta de caminhão" },
      {
        nome: "natureza",
        rotulo: "Natureza",
        tipo: "opcao",
        opcoes: [
          { valor: "nao_programada", rotulo: "Não programada" },
          { valor: "programada", rotulo: "Programada" },
        ],
      },
    ],
  },
  checklist: {
    colecao: "itensChecklist",
    titulo: "Checklist de descarga",
    singular: "pergunta",
    feminino: true,
    descricao: "O que o operador confere antes de iniciar a descarga.",
    ordenarPor: ["ordem", "nome"],
    campos: [
      { nome: "nome", rotulo: "Pergunta", tipo: "texto", limite: 160, exemplo: "Tampa traseira aberta" },
      { nome: "obrigatorio", rotulo: "Resposta obrigatória", tipo: "simNao" },
      posicao,
    ],
  },
  turnos: {
    colecao: "turnos",
    titulo: "Turnos",
    singular: "turno",
    descricao: "Horários usados para consolidar os indicadores.",
    ordenarPor: ["inicio", "nome"],
    campos: [
      { nome: "nome", rotulo: "Nome", tipo: "texto", limite: 40, exemplo: "Turno A" },
      { nome: "inicio", rotulo: "Início", tipo: "hora" },
      { nome: "fim", rotulo: "Fim", tipo: "hora", ajuda: "Pode ser no dia seguinte, como 22:00 às 06:00." },
    ],
  },
} satisfies Record<string, Definicao>;

export type TipoCadastro = keyof typeof DEFINICOES;
export const TIPOS = Object.keys(DEFINICOES) as TipoCadastro[];
export const ehTipo = (t: string): t is TipoCadastro => Object.hasOwn(DEFINICOES, t);
export const definicaoDe = (tipo: TipoCadastro): Definicao => DEFINICOES[tipo];
