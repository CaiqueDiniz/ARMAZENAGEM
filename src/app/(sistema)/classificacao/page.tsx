import type { Metadata } from "next";
import { BotaoAcao } from "@/componentes/acoes";
import { Cabecalho } from "@/componentes/cabecalho";
import { ItemCarga, Lista, Secao } from "@/componentes/lista-cargas";
import { exigirPermissao } from "@/lib/acesso/atual";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { armazenamento } from "@/lib/dados";
import { acaoIniciarClassificacao } from "../cargas/acoes";
import { BotaoConcluir, BotaoDecidir } from "./formularios";

export const metadata: Metadata = { title: "Classificação" };

export default async function PaginaClassificacao() {
  await exigirPermissao("classificacao.operar");
  const [itens, cadastro] = await Promise.all([
    cargasNaUnidade(armazenamento),
    armazenamento.listar("itensClassificacao"),
  ]);
  const medicoes = cadastro.filter((i) => i.ativo).sort((a, b) => a.ordem - b.ordem);
  const [aguardando, andamento, retidas] = [
    em(itens, "aguardando_classificacao"),
    em(itens, "em_classificacao"),
    em(itens, "retida"),
  ];

  return (
    <>
      <Cabecalho titulo="Classificação" descricao="Medição das amostras e decisão sobre cada carga." />
      <Secao titulo="Em classificação" total={andamento.length}>
        <Lista vazio="Nenhuma classificação em andamento.">
          {andamento.map((item) => (
            <ItemCarga key={item.carga.id} item={item}>
              <BotaoConcluir
                carga={item.carga}
                medicoes={medicoes
                  .filter((m) => m.produtoId === item.carga.produtoId)
                  .map(({ id, nome, unidade, limite }) => ({ id, nome, unidade, limite }))}
              />
            </ItemCarga>
          ))}
        </Lista>
      </Secao>
      <Secao titulo="Aguardando classificação" total={aguardando.length}>
        <Lista vazio="Nenhum caminhão aguardando. As novas entradas aparecem aqui sozinhas.">
          {aguardando.map((item) => (
            <ItemCarga key={item.carga.id} item={item}>
              <BotaoAcao acao={acaoIniciarClassificacao} id={item.carga.id}>
                Iniciar
              </BotaoAcao>
            </ItemCarga>
          ))}
        </Lista>
      </Secao>
      {retidas.length > 0 && (
        <Secao titulo="Retidas" total={retidas.length}>
          <Lista vazio="">
            {retidas.map((item) => (
              <ItemCarga key={item.carga.id} item={item} nota={`Motivo: ${item.carga.motivo}`}>
                <BotaoDecidir carga={item.carga} />
              </ItemCarga>
            ))}
          </Lista>
        </Secao>
      )}
    </>
  );
}
