"use client";

import { DoorOpen, FlaskConical, ListOrdered, LogOut, Truck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import { ligacoesUsadas, movimentacoes, type EtapaFluxo, type Posicoes, type Sentido } from "@/lib/cargas/fluxo";
import { useSemConexao } from "./ao-vivo";
import { NumeroVivo } from "./numero-vivo";
import "./fluxo.css";

/** A cor só ajuda a reconhecer a etapa: não indica situação. */
const VISUAL: Record<EtapaFluxo["id"], { Icone: LucideIcon; icone: string; realce: string }> = {
  portaria: { Icone: DoorOpen, icone: "bg-ceu text-azul", realce: "text-azul" },
  classificacao: { Icone: FlaskConical, icone: "bg-ceu text-azul", realce: "text-azul" },
  patio: { Icone: ListOrdered, icone: "bg-ambar-claro text-ambar-vivo", realce: "text-ambar-vivo" },
  tombadores: { Icone: Truck, icone: "bg-verde-claro text-verde-vivo", realce: "text-verde-vivo" },
  saida: { Icone: LogOut, icone: "bg-ardosia-claro text-ardosia", realce: "text-ardosia" },
};

type Atualizacao = { numero: number; etapas: number[]; ligacoes: Record<number, Sentido> };

/** Guarda a leitura anterior e diz o que mudou na atual. Ao abrir a tela não há o que comparar. */
function useAtualizacao(etapas: EtapaFluxo[], posicoes: Posicoes): Atualizacao {
  const [anterior, setAnterior] = useState({ etapas, posicoes });
  const [atualizacao, setAtualizacao] = useState<Atualizacao>({ numero: 0, etapas: [], ligacoes: {} });
  if (anterior.posicoes !== posicoes) {
    setAnterior({ etapas, posicoes });
    const movimentos = movimentacoes(anterior.posicoes, posicoes);
    const mudaram = etapas.flatMap((e, i) =>
      e.total !== anterior.etapas[i].total || movimentos.some((m) => m.para === i) ? [i] : [],
    );
    if (mudaram.length) {
      setAtualizacao({ numero: atualizacao.numero + 1, etapas: mudaram, ligacoes: ligacoesUsadas(movimentos) });
    }
  }
  return atualizacao;
}

function Conexao() {
  const semConexao = useSemConexao();
  return (
    <p className="flex items-center gap-2 text-sm text-tinta-suave">
      <span className={`size-2 flex-none rounded-full ${semConexao ? "bg-ambar-vivo" : "bg-verde-vivo"}`} aria-hidden />
      {semConexao ? "Sem conexão" : "Conectado"}
    </p>
  );
}

function Conteudo({ etapa, realce }: { etapa: EtapaFluxo; realce: number | null }) {
  const { Icone, icone, realce: cor } = VISUAL[etapa.id];
  return (
    <>
      <span className={`grid size-10 flex-none place-items-center rounded-lg @7xl:size-11 fluxo-icone ${icone}`}>
        <Icone size={22} strokeWidth={1.75} aria-hidden />
      </span>
      <span className="fluxo-texto">
        {etapa.total !== null && (
          <span className="fluxo-numero font-estreita text-3xl leading-none font-semibold @7xl:text-4xl">
            <NumeroVivo valor={etapa.total} />
          </span>
        )}{" "}
        <span className={`leading-tight font-medium ${etapa.total === null ? "text-tinta" : "text-tinta-suave"}`}>
          {etapa.rotulo}
          {etapa.nota && <span className="block text-sm text-ambar">{etapa.nota}</span>}
        </span>
      </span>
      {realce !== null && <span key={realce} className={`fluxo-realce ${cor}`} aria-hidden />}
    </>
  );
}

/**
 * Por onde os caminhões passam e quantos há em cada etapa. As ligações só se
 * mexem quando uma carga muda de etapa de verdade, de uma leitura para a outra.
 */
export function FluxoRecebimento(props: {
  etapas: EtapaFluxo[];
  posicoes: Posicoes;
  /** Na TV, a conexão fica no cabeçalho e o título não é preciso. */
  semTitulo?: boolean;
}) {
  const { etapas, posicoes, semTitulo } = props;
  const { numero, etapas: mudaram, ligacoes } = useAtualizacao(etapas, posicoes);
  return (
    <section className={`@container ${semTitulo ? "" : "mb-7"}`}>
      <div className={semTitulo ? "sr-only" : "mb-3 flex items-baseline justify-between gap-4"}>
        <h2 className="text-xl">Fluxo de recebimento</h2>
        {!semTitulo && <Conexao />}
      </div>
      <ol className="fluxo">
        {etapas.map((etapa, i) => {
          const conteudo = <Conteudo etapa={etapa} realce={mudaram.includes(i) ? numero : null} />;
          return (
            <Fragment key={etapa.id}>
              {i > 0 && (
                <li className="fluxo-ligacao" role="presentation" aria-hidden>
                  <span>
                    <svg viewBox="0 0 24 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 6H22M17.5 1.5L22.5 6L17.5 10.5" />
                    </svg>
                    {ligacoes[i - 1] && (
                      <span key={numero} className="fluxo-passagem" data-sentido={ligacoes[i - 1]} />
                    )}
                  </span>
                </li>
              )}
              <li>
                {etapa.href ? (
                  <Link href={etapa.href} className="cartao fluxo-cartao">
                    {conteudo}
                  </Link>
                ) : (
                  <div className="cartao fluxo-cartao">{conteudo}</div>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}
