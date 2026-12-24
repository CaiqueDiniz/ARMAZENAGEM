import { Decorrido } from "@/componentes/ao-vivo";
import { ESTADOS_TOMBADOR, resumirTombadores } from "@/componentes/cartoes-tombadores";
import { CartaoEquipamento, quando, TituloEquipamentos } from "@/componentes/equipamento";
import { IlustracaoTombador } from "@/componentes/ilustracao-tombador";
import type { CargaNaTela } from "@/componentes/lista-cargas";
import { Placa } from "@/componentes/placa";
import { situacaoDoTombador } from "@/lib/cargas/tombador";
import type { Parada, Tombador } from "@/lib/dados/tipos";
import { Alternancia } from "./alternancia";

export function TombadoresDaTv(props: { tombadores: Tombador[]; cargas: CargaNaTela[]; paradas: Parada[] }) {
  const itens = props.tombadores.map((t) => ({ t, ...situacaoDoTombador(t, props.cargas, props.paradas) }));
  return (
    <section className="tv-tombadores">
      <Alternancia
        titulo={
          <TituloEquipamentos titulo="Tombadores" resumo={itens.length ? resumirTombadores(itens.map((i) => i.estado)) : []} />
        }
        porPagina={6}
        porFileira={4}
        className="tv-cartoes"
      >
        {itens.map(({ t, estado, parada, atual, emDescarga, aCaminho }) => (
          <CartaoEquipamento key={t.id} nome={t.nome} aparencia={ESTADOS_TOMBADOR[estado]} className="tv-tombador">
            <div className="tv-tombador-area">
              <div className="tv-tombador-conteudo">
                <div className="tv-desenho">
                  <IlustracaoTombador estado={estado} caminhao={Boolean(atual)} inclinado={emDescarga} />
                </div>
                <div className="tv-tombador-dados">
                  {parada && (
                    <p className="tv-parada">
                      <span className="font-semibold">{parada.motivoNome}</span>
                      <span>
                        Há <Decorrido desde={parada.inicio} />, desde {quando(parada.inicio)}
                      </span>
                    </p>
                  )}
                  {atual && (
                    <div className="tv-caminhao">
                      <span className="tv-placa">
                        <Placa placa={atual.carga.placa} tamanho="tv" />
                      </span>
                      <p className="tv-produto">
                        <span className="font-semibold">{atual.carga.produtoNome}</span>
                        <span className="tv-suave tv-numero-carga">Carga {atual.carga.numero}</span>
                      </p>
                    </div>
                  )}
                  {atual?.espera && (
                    <p className="tv-tempo">
                      <strong>
                        <Decorrido {...atual.espera} />
                      </strong>
                      <span className="tv-suave">
                        {emDescarga ? "de descarga, desde" : "de espera, desde"} {quando(atual.espera.desde)}
                      </span>
                    </p>
                  )}
                  {estado === "livre" && <p className="tv-livre">Aguardando caminhão</p>}
                  {!atual && t.observacao && <p className="tv-suave line-clamp-2">{t.observacao}</p>}
                  {aCaminho > 0 && <p className="tv-suave tv-a-caminho">{aCaminho} a caminho ou na fila</p>}
                </div>
              </div>
            </div>
          </CartaoEquipamento>
        ))}
      </Alternancia>
      {itens.length === 0 && <p className="tv-vazio">Nenhum tombador ativo.</p>}
    </section>
  );
}
