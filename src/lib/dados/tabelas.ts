import type { Colecoes, NomeColecao } from "./tipos";

type Tabela = {
  tabela: string;
  /** Campo do sistema e coluna do banco. "marcos.saida" é o campo saida dentro de marcos. */
  colunas: [campo: string, coluna: string][];
  /** Valor de campos que não existiam em cópias antigas. */
  padroes?: Record<string, unknown>;
};

const emColuna = (campo: string) => campo.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`);
const COMUNS = ["id", "criadoEm", "atualizadoEm"];

function montar<C extends NomeColecao>(
  tabela: string,
  campos: (keyof Colecoes[C] & string)[],
  especiais: Tabela["colunas"] = [],
  padroes?: Tabela["padroes"],
): Tabela {
  const colunas = [...COMUNS, ...campos].map((c): [string, string] => [c, emColuna(c)]);
  return { tabela, colunas: [...colunas, ...especiais], padroes };
}

const MARCOS = [
  "entrada", "inicioClassificacao", "fimClassificacao", "entradaPatio", "convocacao",
  "saidaPatio", "chegadaTombador", "inicioDescarga", "fimDescarga", "saida",
];

/** Na ordem em que podem ser gravadas: cada tabela só aponta para as de cima. */
export const TABELAS: Record<NomeColecao, Tabela> = {
  usuarios: montar<"usuarios">("usuarios", [
    "nome", "login", "senhaHash", "perfis", "ativo", "deveTrocarSenha", "ultimoAcessoEm",
  ]),
  sessoes: montar<"sessoes">("sessoes", ["usuarioId", "expiraEm"]),
  produtos: montar<"produtos">("produtos", ["nome", "codigo", "ativo"]),
  itensClassificacao: montar<"itensClassificacao">("itens_classificacao", [
    "nome", "produtoId", "unidade", "limite", "ordem", "ativo",
  ]),
  tombadores: montar<"tombadores">("tombadores", ["nome", "situacao", "observacao", "ativo"]),
  silos: montar<"silos">("silos", ["nome", "local", "capacidade", "produtoId", "situacao", "ativo"]),
  motivosParada: montar<"motivosParada">("motivos_parada", ["nome", "natureza", "ativo"]),
  itensChecklist: montar<"itensChecklist">("itens_checklist", ["nome", "obrigatorio", "ordem", "ativo"]),
  turnos: montar<"turnos">("turnos", ["nome", "inicio", "fim", "ativo"]),
  limitesAlerta: montar<"limitesAlerta">(
    "limites_alerta",
    ["classificacao", "patio", "esperaTombador", "descarga", "permanencia", "parada"],
    [],
    { parada: 30 },
  ),
  veiculos: montar<"veiculos">("veiculos", ["placa", "transportadora", "motorista"]),
  cargas: montar<"cargas">(
    "cargas",
    [
      "numero", "ticket", "placa", "transportadora", "motorista", "produtoId", "produtoNome", "pesoBruto", "tara",
      "status", "motivo", "classificacao", "ordemPatio", "tombadorId", "tombadorNome", "checklists", "destinos",
      "ocorrencias",
    ],
    MARCOS.map((m) => [`marcos.${m}`, `${emColuna(m)}_em`]),
  ),
  eventosCarga: montar<"eventosCarga">("eventos_carga", ["cargaId", "titulo", "detalhe", "usuarioId", "usuarioNome"]),
  paradas: montar<"paradas">(
    "paradas",
    [
      "motivoId", "motivoNome", "natureza", "cargaId", "cargaPlaca", "inicio", "fim", "observacao", "abertaPor",
      "encerradaPor",
    ],
    [["local.tipo", "local_tipo"], ["local.id", "local_id"], ["local.nome", "local_nome"]],
  ),
  auditoria: montar<"auditoria">("auditoria", [
    "usuarioId", "usuarioNome", "acao", "entidade", "registroId", "registroNome", "mudancas",
  ]),
};

type Objeto = Record<string, unknown>;

export function paraLinha(colecao: NomeColecao, registro: object): Objeto {
  const { colunas, padroes } = TABELAS[colecao];
  return Object.fromEntries(
    colunas.map(([campo, coluna]) => {
      const valor = campo.split(".").reduce<unknown>((o, parte) => (o as Objeto | undefined)?.[parte], registro);
      return [coluna, valor ?? padroes?.[campo] ?? null];
    }),
  );
}

export function deLinha<C extends NomeColecao>(colecao: C, linha: Objeto): Colecoes[C] {
  const registro: Objeto = {};
  for (const [campo, coluna] of TABELAS[colecao].colunas) {
    const bruto = linha[coluna];
    const valor = bruto instanceof Date ? bruto.toISOString() : bruto;
    const [nome, dentro] = campo.split(".");
    if (!dentro) registro[nome] = valor;
    else {
      const grupo = (registro[nome] ??= {}) as Objeto;
      // Um marco que ainda não aconteceu não existe no objeto.
      if (valor !== null) grupo[dentro] = valor;
    }
  }
  return registro as unknown as Colecoes[C];
}
