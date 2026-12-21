export type Formato = "texto" | "inteiro" | "numero" | "quilos" | "minutos" | "dataHora";

/** Datas em ISO, pesos em quilos e tempos em minutos; cada saída escreve do seu jeito. */
export type Celula = string | number | null;

export type Coluna = {
  titulo: string;
  formato: Formato;
  /** Largura em relação às outras colunas. */
  peso: number;
  /** Sai só no Excel, para a folha do PDF continuar legível. */
  soExcel?: boolean;
};

export type SecaoRelatorio = { titulo: string; colunas: Coluna[]; linhas: Celula[][] };

/** O mesmo conteúdo alimenta a prévia na tela, o PDF e o Excel. */
export type Relatorio = {
  titulo: string;
  /** Qual data foi usada para escolher os registros, e de quando a quando. */
  periodo: [rotulo: string, valor: string];
  filtros: [rotulo: string, valor: string][];
  resumo: [rotulo: string, valor: string][];
  secoes: SecaoRelatorio[];
};
