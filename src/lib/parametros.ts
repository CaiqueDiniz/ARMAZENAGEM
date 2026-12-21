import { diaDaUnidade, ehDia, somarDias } from "./datas";

export type Parametros = Record<string, string | string[] | undefined>;

/** Lê um filtro do endereço da página. Vazio e repetido contam como não informado. */
export const leitorDe = (parametros: Parametros) => (nome: string) => {
  const valor = parametros[nome];
  return typeof valor === "string" && valor ? valor : undefined;
};

/** Período escolhido na tela ou, sem escolha, os últimos dias até hoje. */
export function lerPeriodo(ler: (nome: string) => string | undefined, dias = 30) {
  const [a, b] = [ler("de"), ler("ate")];
  const ate = ehDia(b) ? b : diaDaUnidade(new Date());
  const de = ehDia(a) ? a : somarDias(ate, 1 - dias);
  return de <= ate ? { de, ate } : { de: ate, ate: de };
}

/** Endereço com os filtros preenchidos. */
export function enderecoCom(base: string, filtro: Record<string, string | undefined>) {
  const q = new URLSearchParams();
  for (const [nome, valor] of Object.entries(filtro)) if (valor) q.set(nome, valor);
  return `${base}?${q}`;
}
