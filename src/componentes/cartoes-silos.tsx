import { Pause, Wrench } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { Parada, Silo } from "@/lib/dados/tipos";
import { situacaoDoSilo, type EstadoSilo } from "@/lib/paradas/silo";
import { escreverNumero } from "@/lib/texto";
import { Decorrido } from "./ao-vivo";
import { CartaoEquipamento, quando, TituloEquipamentos, type Aparencia, type Contagem } from "./equipamento";
import { IlustracaoArmazenagem, ModelosArmazenagem } from "./ilustracao-armazenagem";

export const ESTADOS_SILO: Record<EstadoSilo, Aparencia> = {
  operando: { rotulo: "Operando", cor: "verde" },
  parado: { rotulo: "Parado", cor: "ambar", Icone: Pause },
  manutencao: { rotulo: "Em manutenção", cor: "ambar", Icone: Wrench },
};

export function resumirSilos(estados: EstadoSilo[]): Contagem[] {
  const operando = estados.filter((e) => e === "operando").length;
  const fora = estados.length - operando;
  return [
    { chave: "total", texto: `${estados.length} ${estados.length === 1 ? "estrutura" : "estruturas"}` },
    { chave: "operando", cor: "verde", texto: `${operando} operando` },
    { chave: "fora", cor: fora ? "ambar" : "ardosia", texto: `${fora} ${fora === 1 ? "indisponível" : "indisponíveis"}` },
  ];
}

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-sm text-tinta-suave">{rotulo}</dt>
      <dd className="text-right font-semibold whitespace-nowrap">{children}</dd>
    </div>
  );
}

/** Até seis lado a lado. Com mais, divide em fileiras parecidas, para não sobrar um cartão sozinho. */
const colunas = (total: number) => (total <= 6 ? total : Math.min(6, Math.ceil(total / Math.ceil(total / 6))));

/** Um cartão por silo ou armazém ativo. A capacidade é a do cadastro, e não o que está guardado. */
export function CartoesSilos(props: {
  silos: Silo[];
  produtos: Map<string, string>;
  paradas: Parada[];
  /** Para onde o cartão leva, para quem pode consultar o que o silo recebeu. */
  href?: (id: string) => string;
}) {
  const itens = props.silos.map((s) => ({ s, ...situacaoDoSilo(s, props.paradas) }));
  return (
    <section className="mt-7">
      <TituloEquipamentos titulo="Silos e armazéns" resumo={itens.length ? resumirSilos(itens.map((i) => i.estado)) : []} />
      {itens.length === 0 && (
        <p className="cartao px-5 py-6 text-tinta-suave">Nenhum local de armazenagem ativo.</p>
      )}
      <ModelosArmazenagem />
      <ul
        style={{ "--colunas": colunas(itens.length) } as CSSProperties}
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(14.5rem,(100%-(var(--colunas)-1)*1.25rem)/var(--colunas))),1fr))] gap-5 sm:auto-rows-fr"
      >
        {itens.map(({ s, estado, parada }) => (
          <CartaoEquipamento
            key={s.id}
            nome={s.nome}
            aparencia={ESTADOS_SILO[estado]}
            href={props.href?.(s.id)}
            className="max-w-176 p-4"
          >
            <div className="mt-3 grid items-center gap-x-8 gap-y-3 @lg:grid-cols-2">
              <IlustracaoArmazenagem local={s.local} estado={estado} />
              <div>
                <dl className="divide-y divide-linha">
                  <Linha rotulo="Produto">{s.produtoId ? props.produtos.get(s.produtoId) : "Qualquer produto"}</Linha>
                  <Linha rotulo="Capacidade nominal">
                    {s.capacidade ? (
                      <span className="font-estreita text-xl">{escreverNumero(s.capacidade)} t</span>
                    ) : (
                      "Não informada"
                    )}
                  </Linha>
                </dl>
                {parada && (
                  <p className="mt-1.5 text-sm text-ambar">
                    <span className="font-semibold">{parada.motivoNome}</span>, há <Decorrido desde={parada.inicio} />,
                    desde {quando(parada.inicio)}
                  </p>
                )}
              </div>
            </div>
          </CartaoEquipamento>
        ))}
      </ul>
    </section>
  );
}
