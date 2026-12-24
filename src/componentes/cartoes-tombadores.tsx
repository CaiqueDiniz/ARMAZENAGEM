import { Pause, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { situacaoDoTombador, type EstadoTombador } from "@/lib/cargas/tombador";
import type { Parada, Tombador } from "@/lib/dados/tipos";
import { Decorrido } from "./ao-vivo";
import { CartaoEquipamento, quando, TituloEquipamentos, type Aparencia } from "./equipamento";
import { IlustracaoTombador } from "./ilustracao-tombador";
import type { CargaNaTela } from "./lista-cargas";
import { Placa } from "./placa";

export const ESTADOS_TOMBADOR: Record<EstadoTombador, Aparencia & { varios: string }> = {
  livre: { rotulo: "Livre", varios: "livres", cor: "verde" },
  descarregando: { rotulo: "Descarregando", varios: "descarregando", cor: "azul" },
  ocupado: { rotulo: "Aguardando descarga", varios: "aguardando descarga", cor: "ardosia" },
  parado: { rotulo: "Parado", varios: "parados", cor: "ambar", Icone: Pause },
  manutencao: { rotulo: "Em manutenção", varios: "em manutenção", cor: "ambar", Icone: Wrench },
};

const ORDEM = Object.keys(ESTADOS_TOMBADOR) as EstadoTombador[];

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-tinta-suave">{rotulo}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

export function resumirTombadores(estados: EstadoTombador[]) {
  const total = (estado: EstadoTombador) => estados.filter((e) => e === estado).length;
  return ORDEM.filter((e) => e === "livre" || total(e) > 0).map((e) => ({
    chave: e,
    cor: ESTADOS_TOMBADOR[e].cor,
    texto:
      e === "livre"
        ? `Livres: ${total(e)} de ${estados.length}`
        : `${total(e)} ${total(e) === 1 ? ESTADOS_TOMBADOR[e].rotulo.toLowerCase() : ESTADOS_TOMBADOR[e].varios}`,
  }));
}

/** Um cartão por tombador ativo, com o desenho no estado em que ele está registrado. */
export function CartoesTombadores(props: {
  tombadores: Tombador[];
  cargas: CargaNaTela[];
  paradas: Parada[];
  /** Para onde o cartão leva, para quem pode operar o tombador. */
  href?: (id: string) => string;
}) {
  const itens = props.tombadores.map((t) => ({ t, ...situacaoDoTombador(t, props.cargas, props.paradas) }));
  return (
    <section>
      <TituloEquipamentos titulo="Tombadores" resumo={itens.length ? resumirTombadores(itens.map((i) => i.estado)) : []} />
      {itens.length === 0 && <p className="cartao px-5 py-6 text-tinta-suave">Nenhum tombador ativo.</p>}
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19.25rem),1fr))] gap-5">
        {itens.map(({ t, estado, parada, atual, emDescarga, aCaminho }) => (
          <CartaoEquipamento
            key={t.id}
            nome={t.nome}
            aparencia={ESTADOS_TOMBADOR[estado]}
            href={props.href?.(t.id)}
            className="max-w-224 p-5"
          >
            <div className="mt-4 grid items-center gap-x-8 gap-y-4 @xl:grid-cols-[1.2fr_1fr]">
              <IlustracaoTombador estado={estado} caminhao={Boolean(atual)} inclinado={emDescarga} />
              <div className="space-y-3">
                {parada && (
                  <div className="rounded-lg bg-ambar-fundo px-3.5 py-2.5 text-ambar">
                    <p className="font-semibold">{parada.motivoNome}</p>
                    <p>
                      Parado há <Decorrido desde={parada.inicio} />, desde {quando(parada.inicio)}
                    </p>
                  </div>
                )}
                {atual && (
                  <>
                    <div className="flex items-center gap-4">
                      <Placa placa={atual.carga.placa} />
                      <p className="leading-snug">
                        <span className="font-semibold">{atual.carga.produtoNome}</span>
                        <span className="block text-sm text-tinta-suave">Carga {atual.carga.numero}</span>
                      </p>
                    </div>
                    {atual.espera && (
                      <dl className="grid grid-cols-2 gap-4 border-t border-linha pt-3">
                        <Dado rotulo={emDescarga ? "Início da descarga" : "Chegada"}>{quando(atual.espera.desde)}</Dado>
                        <Dado rotulo={emDescarga ? "Tempo decorrido" : "Esperando há"}>
                          <Decorrido {...atual.espera} />
                        </Dado>
                      </dl>
                    )}
                  </>
                )}
                {estado === "livre" && <p>Aguardando caminhão</p>}
                {t.observacao && <p className="text-sm text-tinta-suave">{t.observacao}</p>}
                {aCaminho > 0 && <p className="text-sm text-tinta-suave">{aCaminho} a caminho ou na fila</p>}
              </div>
            </div>
          </CartaoEquipamento>
        ))}
      </ul>
    </section>
  );
}
