import type { Metadata } from "next";
import { BotaoAcao } from "@/componentes/acoes";
import { Cabecalho } from "@/componentes/cabecalho";
import { ItemCarga, Lista, Secao } from "@/componentes/lista-cargas";
import { exigirPermissao } from "@/lib/acesso/atual";
import { listarCadastro } from "@/lib/cadastros/servico";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { paradaAbertaEm, paradasAbertas } from "@/lib/paradas/consulta";
import { porOrdem } from "@/lib/cargas/servico";
import { armazenamento } from "@/lib/dados";
import type { Tombador } from "@/lib/dados/tipos";
import { escreverPlaca } from "@/lib/texto";
import { acaoRegistrarSaidaDoPatio } from "../cargas/acoes";
import { BotaoConvocar, BotaoDevolver, BotaoMover, BotaoRedirecionar, type TombadorOpcao } from "./formularios";

export const metadata: Metadata = { title: "Pátio" };

export default async function PaginaPatio() {
  await exigirPermissao("patio.operar");
  const [itens, cadastro, paradas] = await Promise.all([
    cargasNaUnidade(armazenamento),
    listarCadastro(armazenamento, "tombadores") as Promise<unknown> as Promise<Tombador[]>,
    paradasAbertas(armazenamento),
  ]);
  const fila = em(itens, "patio").sort((a, b) => porOrdem(a.carga, b.carga));
  const chamados = em(itens, "convocado", "encaminhado", "no_tombador").sort((a, b) =>
    (a.carga.marcos.convocacao ?? "").localeCompare(b.carga.marcos.convocacao ?? ""),
  );

  const tombadores: TombadorOpcao[] = cadastro
    .filter((t) => t.ativo)
    .map((t) => {
      const descarregando = em(itens, "em_descarga").find((i) => i.carga.tombadorId === t.id);
      const esperando = chamados.filter((i) => i.carga.tombadorId === t.id).length;
      const partes = [
        descarregando ? `Descarregando ${escreverPlaca(descarregando.carga.placa)}` : esperando ? null : "Livre",
        esperando ? `${esperando} ${esperando === 1 ? "convocado" : "convocados"}` : null,
      ];
      const operando = t.situacao === "operando";
      const parada = paradaAbertaEm(paradas, t.id);
      if (parada) partes.unshift(`Parado: ${parada.motivoNome.toLowerCase()}`);
      return {
        id: t.id,
        nome: t.nome,
        operando,
        parado: Boolean(parada),
        resumo: operando ? partes.filter((p) => p && !(parada && p === "Livre")).join(", ") : "Em manutenção",
        livre: operando && !parada && !descarregando && !esperando,
      };
    });

  return (
    <>
      <Cabecalho titulo="Pátio" descricao="Fila interna e convocação para os tombadores." />

      <ul className="mb-9 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tombadores.map((t) => (
          <li
            key={t.id}
            className={`rounded-md border-l-4 bg-white px-4 py-3 ${
              t.livre ? "border-verde" : t.operando && !t.parado ? "border-azul" : "border-ambar"
            }`}
          >
            <p className="font-semibold">{t.nome}</p>
            <p className="text-tinta-suave">{t.resumo}</p>
          </li>
        ))}
      </ul>

      <Secao titulo="Fila" total={fila.length}>
        <Lista vazio="A fila está vazia. As cargas liberadas na classificação aparecem aqui sozinhas.">
          {fila.map((item, i) => (
            <ItemCarga key={item.carga.id} item={item} posicao={i + 1}>
              {fila.length > 1 && <BotaoMover carga={item.carga} posicao={i + 1} total={fila.length} />}
              <BotaoConvocar
                carga={item.carga}
                tombadores={tombadores}
                naFrente={fila.slice(0, i).filter((f) => f.carga.produtoId === item.carga.produtoId).length}
              />
            </ItemCarga>
          ))}
        </Lista>
      </Secao>

      <Secao titulo="Convocados" total={chamados.length}>
        <Lista vazio="Nenhum caminhão convocado.">
          {chamados.map((item) => (
            <ItemCarga key={item.carga.id} item={item} mostrarStatus nota={item.carga.tombadorNome}>
              <BotaoDevolver carga={item.carga} />
              <BotaoRedirecionar carga={item.carga} tombadores={tombadores} />
              {item.carga.status === "convocado" && (
                <BotaoAcao acao={acaoRegistrarSaidaDoPatio} id={item.carga.id}>
                  Saiu do pátio
                </BotaoAcao>
              )}
            </ItemCarga>
          ))}
        </Lista>
      </Secao>
    </>
  );
}
