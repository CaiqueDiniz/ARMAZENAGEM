import Link from "next/link";
import { TEMPOS, type ChaveTempo, type Grupo, type Indicadores } from "@/lib/indicadores";
import { escreverMinutos, escreverToneladas } from "@/lib/texto";

/** Minutos por extenso, ou um traço quando nada foi medido. */
function Tempo({ minutos }: { minutos: number | null }) {
  if (minutos !== null) return escreverMinutos(minutos);
  return (
    <span className="text-tinta-suave">
      <span aria-hidden>–</span>
      <span className="sr-only">Sem dados</span>
    </span>
  );
}

/** A barra é a média e o traço é o limite: dá para ver de longe qual etapa segura a fila. */
export function Etapas({ indicadores: { total, limites } }: { indicadores: Indicadores }) {
  const linhas = TEMPOS.map((t) => ({
    ...t,
    media: total.medias[t.chave],
    limite: t.chave === "interrupcao" || t.chave === "efetivo" ? null : limites[t.chave],
    acima: total.acima[t.chave],
  }));
  const maior = Math.max(1, ...linhas.flatMap((l) => [l.media ?? 0, l.limite ?? 0]));
  return (
    <div className="relative overflow-x-auto">
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col" className="sm:pl-5!">
              Etapa
            </th>
            <th scope="col" className="w-2/5">
              Tempo médio
            </th>
            <th scope="col">Limite</th>
            <th scope="col">Acima do limite</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => {
            const passou = l.media !== null && l.limite !== null && l.media > l.limite;
            return (
              <tr key={l.chave}>
                <td className="font-medium whitespace-nowrap sm:pl-5!">{l.rotulo}</td>
                <td>
                  <span className={`block whitespace-nowrap ${passou ? "font-semibold text-vermelho" : ""}`}>
                    <Tempo minutos={l.media} />
                  </span>
                  <span aria-hidden className="relative mt-1 block h-2">
                    <span
                      className={`grafico-faixa block h-2 rounded-r ${passou ? "bg-vermelho" : "bg-azul"}`}
                      style={{ width: `${((l.media ?? 0) / maior) * 100}%` }}
                    />
                    {l.limite !== null && (
                      <span
                        className="absolute -inset-y-1 w-0.5 -translate-x-full bg-tinta"
                        style={{ left: `${(l.limite / maior) * 100}%` }}
                      />
                    )}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {l.limite === null ? <span className="text-tinta-suave">Sem limite</span> : escreverMinutos(l.limite)}
                </td>
                <td className="whitespace-nowrap">
                  {l.acima && l.acima.de > 0 && (
                    <>
                      {l.acima.cargas.toLocaleString("pt-BR")} de {l.acima.de.toLocaleString("pt-BR")}{" "}
                      <span className="text-tinta-suave">({Math.round((l.acima.cargas / l.acima.de) * 100)}%)</span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const COLUNAS = TEMPOS.filter((t) => t.chave !== "classificacao" && t.chave !== "interrupcao");
/** Títulos curtos, para a tabela caber em um notebook. O nome inteiro aparece ao passar o mouse. */
const CURTOS: Partial<Record<ChaveTempo, string>> = {
  esperaTombador: "Espera",
  descarga: "Descarga média",
  efetivo: "Efetiva",
  permanencia: "Permanência",
};

export function Comparacao(props: {
  coluna: string;
  grupos: Grupo[];
  hrefDe?: (id: string) => string;
  /** Minutos parados de cada equipamento. */
  parado?: Map<string, number>;
}) {
  const { coluna, grupos, hrefDe, parado } = props;
  return (
    <div className="relative overflow-x-auto">
      <table className="tabela [&_td]:px-3 [&_th]:px-3 sm:[&_:is(td,th):last-child]:pr-5">
        <thead>
          <tr>
            <th scope="col" className="sm:pl-5!">
              {coluna}
            </th>
            <th scope="col" className="text-right!">
              Descargas
            </th>
            <th scope="col" className="text-right!">
              Recebido
            </th>
            {parado && (
              <>
                <th scope="col" className="text-right!">
                  Descarga total
                </th>
                <th scope="col" className="text-right!">
                  Parado
                </th>
              </>
            )}
            {COLUNAS.map((t) => (
              <th key={t.chave} scope="col" className="text-right!" title={t.rotulo}>
                {CURTOS[t.chave] ?? t.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:whitespace-nowrap">
          {grupos.map((g) => (
            <tr key={g.id}>
              <td className="font-medium sm:pl-5!">
                {hrefDe ? (
                  <Link href={hrefDe(g.id)} className="rounded text-azul underline underline-offset-4">
                    {g.nome}
                  </Link>
                ) : (
                  g.nome
                )}
              </td>
              <td className="text-right">{g.descargas.toLocaleString("pt-BR")}</td>
              <td className="text-right">
                {escreverToneladas(g.kg)}
                {g.semPeso > 0 && <span className="block text-sm text-tinta-suave">{g.semPeso} sem peso</span>}
              </td>
              {parado && (
                <>
                  <td className="text-right">{escreverMinutos(g.minutosDescarga)}</td>
                  <td className="text-right">{escreverMinutos(parado.get(g.id) ?? 0)}</td>
                </>
              )}
              {COLUNAS.map((t) => (
                <td key={t.chave} className="text-right">
                  <Tempo minutos={g.medias[t.chave]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
