import { listarCadastro } from "../cadastros/servico";
import { consultarRecebimentos } from "../cargas/rastreabilidade";
import { LISTA_STATUS, pesoLiquido, STATUS } from "../cargas/etapas";
import type { Carga, Leitura, StatusCarga } from "../dados/tipos";
import { limitesDoPeriodo } from "../datas";
import { consultarIndicadores, medirTempos, TEMPOS, type Grupo } from "../indicadores";
import { consultarParadas } from "../paradas/consulta";
import { codigoDo, listarLocais } from "../paradas/locais";
import { escreverMinutos, escreverNumero, escreverPlaca, escreverToneladas } from "../texto";
import type { Celula, Coluna, Relatorio, SecaoRelatorio } from "./tipos";

export const CAMPOS = ["produto", "placa", "silo", "tombador", "status", "local", "motivo", "turno"] as const;
export type CampoFiltro = (typeof CAMPOS)[number];
export type FiltroRelatorio = { de: string; ate: string } & Partial<Record<CampoFiltro, string>>;

export const RELATORIOS = {
  cargas: {
    titulo: "Cargas",
    descricao: "Todas as cargas que entraram no período, com situação, tempos, peso e destino.",
    periodo: "Entrada",
    campos: ["produto", "placa", "silo", "tombador", "status"],
  },
  classificacao: {
    titulo: "Classificação",
    descricao: "O resultado de cada análise, com todos os itens medidos.",
    periodo: "Fim da classificação",
    campos: ["produto", "placa", "status"],
  },
  recebimentos: {
    titulo: "Recebimento por silo",
    descricao: "Quanto cada silo recebeu, de qual caminhão e por qual tombador.",
    periodo: "Fim da descarga",
    campos: ["silo", "produto", "placa", "tombador"],
  },
  paradas: {
    titulo: "Paradas",
    descricao: "As interrupções, com motivo, duração e responsáveis.",
    periodo: "Período",
    campos: ["local", "motivo"],
  },
  desempenho: {
    titulo: "Desempenho",
    descricao: "Descargas, peso e tempos médios por dia, turno e tombador.",
    periodo: "Fim da descarga",
    campos: ["produto", "tombador", "turno"],
  },
  movimentacoes: {
    titulo: "Movimentações",
    descricao: "Cada passo registrado, com horário e responsável. Filtre pela placa para ver um veículo.",
    periodo: "Registro",
    campos: ["placa", "produto"],
  },
} as const satisfies Record<
  string,
  { titulo: string; descricao: string; periodo: string; campos: readonly CampoFiltro[] }
>;

export type TipoRelatorio = keyof typeof RELATORIOS;
export const ehRelatorio = (tipo: string | undefined): tipo is TipoRelatorio =>
  tipo !== undefined && Object.hasOwn(RELATORIOS, tipo);

type Conteudo = Pick<Relatorio, "resumo" | "secoes">;
type Montador = (dados: Leitura, filtro: FiltroRelatorio) => Promise<Conteudo>;

const col = (titulo: string, formato: Coluna["formato"], peso: number, soExcel?: boolean): Coluna => ({
  titulo,
  formato,
  peso,
  soExcel,
});

const quantas = (n: number) => n.toLocaleString("pt-BR");
const soPlaca = (texto: string | undefined) => (texto ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

const escreverDestino = (c: Carga) =>
  c.destinos
    .map((d) => (c.destinos.length === 1 ? d.siloNome : `${d.siloNome} (${escreverNumero(d.percentual)}%)`))
    .join(", ");

/** Cargas em que o momento escolhido cai no período e que atendem aos demais filtros. */
async function filtrarCargas(dados: Leitura, filtro: FiltroRelatorio, momento: (c: Carga) => string | undefined) {
  const { inicio, fim } = limitesDoPeriodo(filtro.de, filtro.ate);
  const placa = soPlaca(filtro.placa);
  return (await dados.listar("cargas"))
    .filter((c) => {
      const quando = Date.parse(momento(c) ?? "");
      return (
        quando >= inicio &&
        quando < fim &&
        (!filtro.produto || c.produtoId === filtro.produto) &&
        (!filtro.tombador || c.tombadorId === filtro.tombador) &&
        (!filtro.silo || c.destinos.some((d) => d.siloId === filtro.silo)) &&
        (!filtro.status || c.status === filtro.status) &&
        c.placa.includes(placa)
      );
    })
    .sort((a, b) => a.numero - b.numero);
}

const MONTADORES: Record<TipoRelatorio, Montador> = {
  async cargas(dados, filtro) {
    const [cargas, paradas] = await Promise.all([
      filtrarCargas(dados, filtro, (c) => c.marcos.entrada),
      dados.listar("paradas"),
    ]);
    const { inicio } = limitesDoPeriodo(filtro.de, filtro.ate);
    const queContam = paradas.filter((p) => !p.fim || Date.parse(p.fim) > inicio);
    const pesadas = cargas.map(pesoLiquido).filter((p) => p !== null);
    return {
      resumo: [
        ["Cargas", quantas(cargas.length)],
        ["Peso líquido", escreverToneladas(pesadas.reduce((s, p) => s + p, 0))],
        ["Sem peso líquido", quantas(cargas.length - pesadas.length)],
      ],
      secoes: [
        {
          titulo: "Cargas",
          colunas: [
            col("Carga", "inteiro", 5),
            col("Ticket", "texto", 7, true),
            col("Placa", "texto", 8),
            col("Transportadora", "texto", 16, true),
            col("Produto", "texto", 8),
            col("Situação", "texto", 14),
            col("Entrada", "dataHora", 12),
            col("Saída", "dataHora", 12),
            col("Tombador", "texto", 10),
            col("Destino", "texto", 14),
            col("Peso bruto", "quilos", 9, true),
            col("Tara", "quilos", 9, true),
            col("Peso líquido", "quilos", 10),
            ...TEMPOS.map((t) =>
              col(t.rotulo, "minutos", 9, !["patio", "descarga", "permanencia"].includes(t.chave)),
            ),
          ],
          linhas: cargas.map((c) => {
            const tempos = medirTempos(c, queContam);
            return [
              c.numero,
              c.ticket,
              escreverPlaca(c.placa),
              c.transportadora,
              c.produtoNome,
              STATUS[c.status].rotulo,
              c.marcos.entrada,
              c.marcos.saida ?? null,
              c.tombadorNome,
              escreverDestino(c),
              c.pesoBruto,
              c.tara,
              pesoLiquido(c),
              ...TEMPOS.map((t) => tempos[t.chave]),
            ];
          }),
        },
      ],
    };
  },

  async classificacao(dados, filtro) {
    const cargas = (await filtrarCargas(dados, filtro, (c) => c.marcos.fimClassificacao)).filter((c) => c.classificacao);
    // Cada produto tem os seus itens; as colunas são a soma deles, sem repetir.
    const itens = [
      ...new Map(
        cargas.flatMap((c) => c.classificacao!.itens.map((i) => [`${i.nome}|${i.unidade}`, i] as const)),
      ).entries(),
    ];
    const fora = cargas.filter((c) => c.classificacao!.itens.some((i) => i.foraDoPadrao));
    return {
      resumo: [
        ["Cargas classificadas", quantas(cargas.length)],
        ["Com item acima do limite", quantas(fora.length)],
        ["Recusadas", quantas(cargas.filter((c) => c.status === "recusada").length)],
      ],
      secoes: [
        {
          titulo: "Classificação",
          colunas: [
            col("Carga", "inteiro", 5),
            col("Placa", "texto", 8),
            col("Produto", "texto", 8),
            col("Classificada em", "dataHora", 12),
            ...itens.map(([, i]) => col(`${i.nome} (${i.unidade})`, "numero", 8)),
            col("Acima do limite", "texto", 14),
            col("Situação da carga", "texto", 13),
            col("Responsável", "texto", 12),
            col("Observação", "texto", 20, true),
          ],
          linhas: cargas.map((c) => {
            const medidos = c.classificacao!.itens;
            return [
              c.numero,
              escreverPlaca(c.placa),
              c.produtoNome,
              c.marcos.fimClassificacao ?? null,
              ...itens.map(([chave]) => medidos.find((i) => `${i.nome}|${i.unidade}` === chave)?.valor ?? null),
              medidos
                .filter((i) => i.foraDoPadrao)
                .map((i) => i.nome)
                .join(", "),
              STATUS[c.status].rotulo,
              c.classificacao!.por,
              c.classificacao!.observacao,
            ];
          }),
        },
      ],
    };
  },

  async recebimentos(dados, filtro) {
    const r = await consultarRecebimentos(dados, filtro, 1, Number.MAX_SAFE_INTEGER);
    return {
      resumo: [
        ["Recebido", escreverToneladas(r.kg)],
        ["Cargas", quantas(r.cargas)],
        ["Cargas sem peso, fora da soma", quantas(r.semPeso)],
      ],
      secoes: [
        {
          titulo: "Total por silo",
          colunas: [
            col("Silo ou armazém", "texto", 20),
            col("Cargas", "inteiro", 8),
            col("Sem peso", "inteiro", 8),
            col("Peso recebido", "quilos", 12),
          ],
          linhas: r.porSilo.map((s) => [s.nome, s.cargas, s.semPeso, s.kg]),
        },
        {
          titulo: "Cargas recebidas",
          colunas: [
            col("Silo ou armazém", "texto", 13),
            col("Carga", "inteiro", 6),
            col("Placa", "texto", 9),
            col("Produto", "texto", 9),
            col("Tombador", "texto", 11),
            col("Fim da descarga", "dataHora", 13),
            col("Parte da carga (%)", "numero", 9),
            col("Peso recebido", "quilos", 11),
          ],
          linhas: r.recebimentos
            .toSorted((a, b) => a.siloNome.localeCompare(b.siloNome, "pt-BR", { numeric: true }) || a.carga.numero - b.carga.numero)
            .map((x) => [
              x.siloNome,
              x.carga.numero,
              escreverPlaca(x.carga.placa),
              x.carga.produtoNome,
              x.carga.tombadorNome,
              x.carga.marcos.fimDescarga ?? null,
              x.percentual,
              x.kg,
            ]),
        },
      ],
    };
  },

  async paradas(dados, filtro) {
    const r = await consultarParadas(dados, filtro);
    const resumir = (titulo: string, coluna: string, linhas: typeof r.porMotivo): SecaoRelatorio => ({
      titulo,
      colunas: [col(coluna, "texto", 24), col("Vezes", "inteiro", 8), col("Duração", "minutos", 10)],
      linhas: linhas.map((l) => [l.nome, l.vezes, l.minutos]),
    });
    return {
      resumo: [
        ["Paradas", quantas(r.paradas.length)],
        ["Duração no período", escreverMinutos(r.minutos)],
        ["Não programadas", escreverMinutos(r.minutosNaoProgramados)],
      ],
      secoes: [
        resumir("Por motivo", "Motivo", r.porMotivo),
        resumir("Por equipamento ou setor", "Equipamento ou setor", r.porLocal),
        {
          titulo: "Paradas",
          colunas: [
            col("Equipamento ou setor", "texto", 13),
            col("Motivo", "texto", 17),
            col("Natureza", "texto", 11),
            col("Início", "dataHora", 12),
            col("Fim", "dataHora", 12),
            col("Duração no período", "minutos", 9),
            col("Carga em descarga", "texto", 9),
            col("Registrada por", "texto", 11),
            col("Encerrada por", "texto", 11),
            col("Observação", "texto", 16),
          ],
          linhas: r.paradas
            .toReversed()
            .map((p) => [
              p.local.nome,
              p.motivoNome,
              p.natureza === "programada" ? "Programada" : "Não programada",
              p.inicio,
              p.fim,
              p.minutos,
              p.cargaPlaca && escreverPlaca(p.cargaPlaca),
              p.abertaPor,
              p.encerradaPor,
              p.observacao,
            ]),
        },
      ],
    };
  },

  async desempenho(dados, filtro) {
    const r = await consultarIndicadores(dados, filtro);
    const comparar = (titulo: string, coluna: string, grupos: Grupo[]): SecaoRelatorio => ({
      titulo,
      colunas: [
        col(coluna, "texto", 13),
        col("Descargas", "inteiro", 8),
        col("Peso recebido", "quilos", 11),
        col("Sem peso", "inteiro", 7),
        ...TEMPOS.map((t) => col(t.rotulo, "minutos", 10)),
      ],
      linhas: grupos.map((g) => [
        g.nome,
        g.descargas,
        g.descargas ? g.kg : null,
        g.semPeso || null,
        ...TEMPOS.map((t) => g.medias[t.chave]),
      ]),
    });
    return {
      resumo: [
        ["Descargas", quantas(r.total.descargas)],
        ["Recebido", escreverToneladas(r.total.kg)],
        ["Cargas sem peso, fora da soma", quantas(r.total.semPeso)],
      ],
      secoes: [
        {
          titulo: "Tempo médio de cada etapa",
          colunas: [
            col("Etapa", "texto", 16),
            col("Tempo médio", "minutos", 10),
            col("Limite", "minutos", 10),
            col("Cargas medidas", "inteiro", 10),
            col("Acima do limite", "inteiro", 10),
          ],
          linhas: TEMPOS.map((t): Celula[] => {
            const acima = r.total.acima[t.chave];
            const limite = t.chave === "interrupcao" || t.chave === "efetivo" ? null : r.limites[t.chave];
            return [t.rotulo, r.total.medias[t.chave], limite, acima?.de ?? null, acima?.cargas ?? null];
          }),
        },
        comparar(r.porMes ? "Por mês" : "Por dia", r.porMes ? "Mês" : "Dia", r.porParte),
        comparar("Por turno", "Turno", r.porTurno),
        comparar("Por tombador", "Tombador", r.porTombador),
      ],
    };
  },

  async movimentacoes(dados, filtro) {
    const { inicio, fim } = limitesDoPeriodo(filtro.de, filtro.ate);
    const placa = soPlaca(filtro.placa);
    const cargas = new Map(
      (await dados.listar("cargas"))
        .filter((c) => c.placa.includes(placa) && (!filtro.produto || c.produtoId === filtro.produto))
        .map((c) => [c.id, c]),
    );
    const eventos = (await dados.listar("eventosCarga"))
      .filter((e) => {
        const quando = Date.parse(e.criadoEm);
        return quando >= inicio && quando < fim && cargas.has(e.cargaId);
      })
      .map((e) => ({ e, c: cargas.get(e.cargaId)! }))
      .sort((a, b) => a.c.numero - b.c.numero || a.e.criadoEm.localeCompare(b.e.criadoEm));
    return {
      resumo: [
        ["Movimentações", quantas(eventos.length)],
        ["Cargas", quantas(new Set(eventos.map((x) => x.c.id)).size)],
        ["Veículos", quantas(new Set(eventos.map((x) => x.c.placa)).size)],
      ],
      secoes: [
        {
          titulo: "Movimentações",
          colunas: [
            col("Carga", "inteiro", 5),
            col("Placa", "texto", 8),
            col("Produto", "texto", 8),
            col("Quando", "dataHora", 12),
            col("Movimentação", "texto", 20),
            col("Detalhe", "texto", 28),
            col("Responsável", "texto", 14),
          ],
          linhas: eventos.map(({ e, c }) => [
            c.numero,
            escreverPlaca(c.placa),
            c.produtoNome,
            e.criadoEm,
            e.titulo,
            e.detalhe,
            e.usuarioNome,
          ]),
        },
      ],
    };
  },
};

const ROTULOS: Record<CampoFiltro, string> = {
  produto: "Produto",
  placa: "Placa",
  silo: "Silo ou armazém",
  tombador: "Tombador",
  status: "Situação",
  local: "Equipamento ou setor",
  motivo: "Motivo",
  turno: "Turno",
};

export type Opcao = { valor: string; rotulo: string; grupo?: string };

/** Valores possíveis de cada filtro de escolha. A placa é digitada. */
export async function listarOpcoes(dados: Leitura): Promise<Record<Exclude<CampoFiltro, "placa">, Opcao[]>> {
  const [produtos, silos, tombadores, motivos, turnos, locais] = await Promise.all([
    listarCadastro(dados, "produtos"),
    listarCadastro(dados, "silos"),
    listarCadastro(dados, "tombadores"),
    listarCadastro(dados, "paradas"),
    dados.listar("turnos"),
    listarLocais(dados),
  ]);
  const doCadastro = (lista: { id: string; nome: string }[]) => lista.map((c) => ({ valor: c.id, rotulo: c.nome }));
  return {
    produto: doCadastro(produtos),
    silo: doCadastro(silos),
    tombador: doCadastro(tombadores),
    motivo: doCadastro(motivos),
    turno: turnos
      .filter((t) => t.ativo)
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map((t) => ({ valor: t.id, rotulo: `${t.nome}, ${t.inicio} às ${t.fim}` })),
    status: LISTA_STATUS.map((s: StatusCarga) => ({ valor: s, rotulo: STATUS[s].rotulo })),
    local: locais.flatMap((g) => g.locais.map((l) => ({ valor: codigoDo(l), rotulo: l.nome, grupo: g.rotulo }))),
  };
}

const escreverDia = (dia: string) => dia.split("-").reverse().join("/");

export async function montarRelatorio(dados: Leitura, tipo: TipoRelatorio, pedido: FiltroRelatorio): Promise<Relatorio> {
  const def = RELATORIOS[tipo];
  // Filtro que este relatório não usa é ignorado, e não aplicado em silêncio.
  const filtro: FiltroRelatorio = { de: pedido.de, ate: pedido.ate };
  for (const campo of def.campos) if (pedido[campo]) filtro[campo] = pedido[campo];

  const [conteudo, opcoes] = await Promise.all([MONTADORES[tipo](dados, filtro), listarOpcoes(dados)]);
  const filtros = def.campos.flatMap((campo: CampoFiltro): [string, string][] => {
    const valor = filtro[campo];
    if (!valor) return [];
    const escrito = campo === "placa" ? valor.toUpperCase() : opcoes[campo].find((o) => o.valor === valor)?.rotulo;
    return [[ROTULOS[campo], escrito ?? "Não encontrado"]];
  });
  const dias = filtro.de === filtro.ate ? escreverDia(filtro.de) : `${escreverDia(filtro.de)} a ${escreverDia(filtro.ate)}`;
  return { titulo: def.titulo, periodo: [def.periodo, dias], filtros, ...conteudo };
}
