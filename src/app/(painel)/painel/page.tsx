import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AoVivo, Decorrido, Recente, Relogio } from "@/componentes/ao-vivo";
import { CONSULTA_MS } from "@/lib/ambiente";
import { DesenhoTombador } from "@/componentes/mapa-unidade";
import { Marca } from "@/componentes/marca";
import { Placa } from "@/componentes/placa";
import type { CargaNaTela } from "@/componentes/lista-cargas";
import { exigirUsuario } from "@/lib/acesso/atual";
import { situacaoDasTelas } from "@/lib/alertas";
import { listarCadastro } from "@/lib/cadastros/servico";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { porOrdem } from "@/lib/cargas/servico";
import { armazenamento } from "@/lib/dados";
import type { Parada, Tombador } from "@/lib/dados/tipos";
import { FUSO } from "@/lib/datas";
import { paradaAbertaEm, paradasAbertas } from "@/lib/paradas/consulta";
import { BotaoTelaCheia } from "./tela-cheia";

export const metadata: Metadata = { title: "Painel" };

const MAXIMO_CHAMADOS = 5;
const MAXIMO_FILA = 8;

/**
 * Tela para a TV do pátio. O motorista precisa achar a própria placa de longe,
 * então quem foi chamado aparece maior. Não mostra nomes: fica à vista de todos.
 */
export default async function PaginaPainel() {
  await exigirUsuario();
  const [{ versao, alertas, turno }, itens, cadastro, paradas] = await Promise.all([
    situacaoDasTelas(),
    cargasNaUnidade(armazenamento),
    listarCadastro(armazenamento, "tombadores") as Promise<unknown> as Promise<Tombador[]>,
    paradasAbertas(armazenamento),
  ]);
  const fila = em(itens, "patio").sort((a, b) => porOrdem(a.carga, b.carga));
  const chamados = em(itens, "convocado", "encaminhado").sort((a, b) =>
    (b.carga.marcos.convocacao ?? "").localeCompare(a.carga.marcos.convocacao ?? ""),
  );
  /* As de tombador já aparecem no próprio tombador; as longas, entre os alertas. */
  const outrasParadas = paradas.filter(
    (p) => p.local.tipo !== "tombador" && !alertas.some((a) => a.chave === `${p.id}-parada`),
  );
  const avisos = [
    ...outrasParadas.map((p) => `Parada: ${p.local.nome}, ${p.motivoNome.toLowerCase()}`),
    ...alertas.map((a) => a.texto),
  ];

  return (
    <div className="sobre-azul flex min-h-dvh flex-col bg-marinho p-[clamp(1rem,2.4vh,2.5rem)] text-white lg:h-dvh lg:overflow-hidden">
      <AoVivo versao={versao} agora={new Date().getTime()} consultaMs={CONSULTA_MS}>
        <header className="mb-[2.4vh] flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h1 className="sr-only">Painel do pátio</h1>
          <Marca />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/" className="so-janela rounded font-medium underline underline-offset-4">
              Voltar ao sistema
            </Link>
            <BotaoTelaCheia />
            {turno && <p className="text-[clamp(1.125rem,2.6vh,2.25rem)]">{turno.nome}</p>}
            <p className="font-estreita text-[clamp(2rem,6vh,5rem)] leading-none font-semibold">
              <Relogio fuso={FUSO} />
            </p>
          </div>
        </header>

        <main className="grid min-h-0 flex-1 gap-[clamp(1.25rem,2vw,3rem)] lg:grid-cols-[1.25fr_1.3fr_1fr]">
          <Coluna titulo="Chamados" total={chamados.length} maximo={MAXIMO_CHAMADOS} vazio="Nenhum caminhão chamado.">
            {chamados.slice(0, MAXIMO_CHAMADOS).map(({ carga }) => (
              <li key={carga.id}>
                <Recente desde={carga.marcos.convocacao ?? carga.atualizadoEm}>
                  <div className="flex flex-wrap items-center gap-x-[1.2em] gap-y-2 rounded-lg px-[2vh] py-[1.5vh] ring-1 ring-marinho-claro group-data-recente:bg-azul group-data-recente:ring-azul">
                    <Placa placa={carga.placa} tamanho="tv" />
                    <p className="font-estreita text-[clamp(1.5rem,4.6vh,4rem)] leading-tight font-semibold">
                      {carga.tombadorNome}
                    </p>
                  </div>
                </Recente>
              </li>
            ))}
          </Coluna>

          <section className="flex min-h-0 flex-col overflow-hidden rounded-lg bg-white text-tinta">
            <h2 className="px-[2.5vh] pt-[2vh] pb-[1vh] text-[clamp(1.25rem,3.2vh,2.75rem)]">Tombadores</h2>
            <ul className="grid min-h-0 flex-1 auto-rows-fr divide-y divide-linha">
              {cadastro
                .filter((t) => t.ativo)
                .map((t) => (
                  <LinhaTombador
                    key={t.id}
                    tombador={t}
                    parada={paradaAbertaEm(paradas, t.id)}
                    cargas={itens.filter((i) => i.carga.tombadorId === t.id)}
                  />
                ))}
            </ul>
          </section>

          <Coluna titulo="Na fila" total={fila.length} maximo={MAXIMO_FILA} vazio="A fila está vazia.">
            {fila.slice(0, MAXIMO_FILA).map((item, i) => (
              <li key={item.carga.id} className="flex items-center gap-[1.6vh] text-[clamp(1.125rem,2.7vh,2.5rem)]">
                <span className="w-[1.4em] text-center font-estreita font-semibold">{i + 1}</span>
                <Placa placa={item.carga.placa} tamanho="tvMenor" />
                <span className="min-w-0 flex-1 truncate">{item.carga.produtoNome}</span>
                {item.espera && <Decorrido {...item.espera} />}
              </li>
            ))}
          </Coluna>
        </main>

        {avisos.length > 0 && (
          <p className="mt-[2.4vh] flex items-center gap-[1em] rounded-lg bg-ambar-fundo px-[2.5vh] py-[1.4vh] text-[clamp(1.125rem,2.8vh,2.5rem)] font-medium text-ambar">
            <TriangleAlert className="size-[1.2em] flex-none" aria-hidden />
            <span className="truncate">{avisos.slice(0, 3).join(". ")}</span>
            {avisos.length > 3 && <span className="flex-none">e mais {avisos.length - 3}</span>}
          </p>
        )}
      </AoVivo>
    </div>
  );
}

function Coluna(props: { titulo: string; total: number; maximo: number; vazio: string; children: ReactNode[] }) {
  const { titulo, total, maximo, vazio, children } = props;
  return (
    <section className="min-h-0 overflow-hidden">
      <h2 className="mb-[1.6vh] text-[clamp(1.25rem,3.2vh,2.75rem)]">
        {titulo} <span className="font-medium text-ceu">{total}</span>
      </h2>
      {total === 0 && <p className="text-[clamp(1.125rem,2.6vh,2.25rem)] text-ceu">{vazio}</p>}
      <ol className="space-y-[1.5vh]">{children}</ol>
      {total > maximo && (
        <p className="mt-[1.6vh] text-[clamp(1.125rem,2.6vh,2.25rem)] text-ceu">e mais {total - maximo}</p>
      )}
    </section>
  );
}

function LinhaTombador(props: { tombador: Tombador; parada: Parada | undefined; cargas: CargaNaTela[] }) {
  const { tombador, parada, cargas } = props;
  const descarga = em(cargas, "em_descarga").at(0);
  const atual = descarga ?? em(cargas, "no_tombador").at(0);
  const manutencao = tombador.situacao === "manutencao";
  return (
    <li className="flex min-h-0 items-center gap-[2.5vh] overflow-hidden px-[2.5vh] py-[1vh]">
      <div className="flex-none *:h-[clamp(3.5rem,11vh,9rem)] *:w-auto">
        <DesenhoTombador
          situacao={manutencao || parada ? "manutencao" : "operando"}
          caminhao={descarga ? "erguido" : atual ? "parado" : "nenhum"}
        />
      </div>
      <div className="min-w-0 text-[clamp(1.125rem,2.6vh,2.25rem)] leading-snug">
        <p className="font-estreita text-[1.25em] leading-tight font-semibold">{tombador.nome}</p>
        {atual && <Placa placa={atual.carga.placa} tamanho="tvMenor" />}
        {manutencao ? (
          <p className="font-medium text-ambar">Em manutenção</p>
        ) : parada ? (
          <p className="line-clamp-2 font-medium text-ambar">Parado: {parada.motivoNome.toLowerCase()}</p>
        ) : atual?.espera ? (
          <p>
            {descarga ? "Descarregando há " : "Esperando há "}
            <Decorrido {...atual.espera} />
          </p>
        ) : (
          <p className="text-verde">Livre</p>
        )}
      </div>
    </li>
  );
}
