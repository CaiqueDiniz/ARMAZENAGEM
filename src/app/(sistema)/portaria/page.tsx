import type { Metadata } from "next";
import { Cabecalho } from "@/componentes/cabecalho";
import { ItemCarga, Lista, Secao } from "@/componentes/lista-cargas";
import { exigirPermissao } from "@/lib/acesso/atual";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { armazenamento } from "@/lib/dados";
import { BotaoEntrada, BotaoSaida } from "./formularios";

export const metadata: Metadata = { title: "Portaria" };

export default async function PaginaPortaria() {
  await exigirPermissao("portaria.operar");
  const [itens, produtos] = await Promise.all([cargasNaUnidade(armazenamento), armazenamento.listar("produtos")]);
  const saindo = em(itens, "descarregada", "recusada");
  const dentro = itens.filter((i) => !saindo.includes(i));

  return (
    <>
      <Cabecalho titulo="Portaria" descricao="Entrada e saída de caminhões da unidade.">
        <BotaoEntrada
          produtos={produtos
            .filter((p) => p.ativo)
            .map(({ id, nome }) => ({ id, nome }))
            .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))}
        />
      </Cabecalho>
      <Secao titulo="Prontos para sair" total={saindo.length}>
        <Lista vazio="Nenhum caminhão esperando para sair.">
          {saindo.map((item) => (
            <ItemCarga key={item.carga.id} item={item} mostrarStatus>
              <BotaoSaida carga={item.carga} />
            </ItemCarga>
          ))}
        </Lista>
      </Secao>
      <Secao titulo="Em operação" total={dentro.length}>
        <Lista vazio="Nenhum caminhão em operação. Registre a entrada do próximo.">
          {dentro.map((item) => (
            <ItemCarga key={item.carga.id} item={item} mostrarStatus />
          ))}
        </Lista>
      </Secao>
    </>
  );
}
