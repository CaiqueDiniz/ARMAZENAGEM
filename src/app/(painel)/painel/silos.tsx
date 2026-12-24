import { Decorrido } from "@/componentes/ao-vivo";
import { ESTADOS_SILO, resumirSilos } from "@/componentes/cartoes-silos";
import { CartaoEquipamento, TituloEquipamentos } from "@/componentes/equipamento";
import { IlustracaoArmazenagem, ModelosArmazenagem } from "@/componentes/ilustracao-armazenagem";
import type { Parada, Silo } from "@/lib/dados/tipos";
import { situacaoDoSilo } from "@/lib/paradas/silo";
import { escreverNumero } from "@/lib/texto";
import { Alternancia } from "./alternancia";

/** A capacidade é a do cadastro, e não o que está guardado. */
export function SilosDaTv(props: { silos: Silo[]; produtos: Map<string, string>; paradas: Parada[] }) {
  const itens = props.silos.map((s) => ({ s, ...situacaoDoSilo(s, props.paradas) }));
  return (
    <section className="tv-silos">
      <ModelosArmazenagem />
      <Alternancia
        titulo={
          <TituloEquipamentos titulo="Silos e armazéns" resumo={itens.length ? resumirSilos(itens.map((i) => i.estado)) : []} />
        }
        porPagina={4}
        porFileira={4}
        className="tv-cartoes"
      >
        {itens.map(({ s, estado, parada }) => (
          <CartaoEquipamento key={s.id} nome={s.nome} aparencia={ESTADOS_SILO[estado]} className="tv-silo">
            <div className="tv-silo-conteudo">
              <div className="tv-silo-desenho">
                <IlustracaoArmazenagem local={s.local} estado={estado} />
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold">{s.produtoId ? props.produtos.get(s.produtoId) : "Qualquer produto"}</p>
                {parada ? (
                  <p className="line-clamp-2 leading-tight text-ambar">
                    {parada.motivoNome}, há <Decorrido desde={parada.inicio} />
                  </p>
                ) : null}
                <p className="tv-suave leading-tight">
                  Capacidade nominal{" "}
                  <span className="whitespace-nowrap text-tinta">
                    {s.capacidade ? `${escreverNumero(s.capacidade)} t` : "não informada"}
                  </span>
                </p>
              </div>
            </div>
          </CartaoEquipamento>
        ))}
      </Alternancia>
      {itens.length === 0 && <p className="tv-vazio">Nenhum local de armazenagem ativo.</p>}
    </section>
  );
}
