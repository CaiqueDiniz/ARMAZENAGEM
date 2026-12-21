import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { Decorrido } from "@/componentes/ao-vivo";
import { BotaoAcao } from "@/componentes/acoes";
import { Placa } from "@/componentes/placa";
import { Selo } from "@/componentes/selo";
import { exigirPermissao } from "@/lib/acesso/atual";
import { listarCadastro } from "@/lib/cadastros/servico";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { lerLimites } from "@/lib/cadastros/alertas";
import { paradaAbertaEm, paradasAbertas } from "@/lib/paradas/consulta";
import { checklistAprovado, NO_TOMBADOR, STATUS } from "@/lib/cargas/etapas";
import type { CargaNaTela } from "@/componentes/lista-cargas";
import { armazenamento } from "@/lib/dados";
import type { Silo, Tombador } from "@/lib/dados/tipos";
import { BotaoEncerrar, BotaoParar } from "../paradas/formularios";
import { listarMotivos } from "../paradas/motivos";
import { acaoIniciarDescarga, acaoRegistrarChegada } from "../cargas/acoes";
import { silosPara } from "../cargas/silos";
import { BotaoChecklist, BotaoFinalizar, type Pergunta, type SiloOpcao } from "./formularios";

export const metadata: Metadata = { title: "Tombadores" };

/** Quem está mais adiantado vem antes; no empate, quem foi convocado primeiro. */
function ordemDeAtendimento(a: CargaNaTela, b: CargaNaTela) {
  const avanco = (i: CargaNaTela) => ({ em_descarga: 0, no_tombador: 1 })[i.carga.status as string] ?? 2;
  return (
    avanco(a) - avanco(b) || (a.carga.marcos.convocacao ?? "").localeCompare(b.carga.marcos.convocacao ?? "")
  );
}

export default async function PaginaTombadores({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  await exigirPermissao("tombador.operar");
  const [{ t: escolhido }, itens, cadastro, silos, checklist, paradas, limites, motivos] = await Promise.all([
    searchParams,
    cargasNaUnidade(armazenamento),
    listarCadastro(armazenamento, "tombadores") as Promise<unknown> as Promise<Tombador[]>,
    listarCadastro(armazenamento, "silos") as Promise<unknown> as Promise<Silo[]>,
    armazenamento.listar("itensChecklist"),
    paradasAbertas(armazenamento),
    lerLimites(armazenamento),
    listarMotivos(armazenamento),
  ]);
  const ativos = cadastro.filter((t) => t.ativo);
  const selecionado = ativos.find((t) => t.id === escolhido);
  const visiveis = selecionado ? [selecionado] : ativos;
  const perguntas: Pergunta[] = checklist
    .filter((p) => p.ativo)
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ id, nome, obrigatorio }) => ({ id, nome, obrigatorio }));

  const abas = [{ id: "", nome: "Todos" }, ...ativos];
  return (
    <>
      <Cabecalho titulo="Tombadores" descricao="Chegada, checklist e descarga de cada equipamento." />
      <nav aria-label="Escolher tombador" className="mb-6">
        <ul className="flex flex-wrap gap-2">
          {abas.map((aba) => {
            const atual = aba.id === (selecionado?.id ?? "");
            return (
              <li key={aba.id}>
                <Link
                  href={aba.id ? `/tombadores?t=${aba.id}` : "/tombadores"}
                  aria-current={atual ? "page" : undefined}
                  className={`botao ${atual ? "bg-marinho text-white" : "botao-secundario"}`}
                >
                  {aba.nome}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {ativos.length === 0 && <p className="text-tinta-suave">Nenhum tombador ativo. Cadastre em Cadastros.</p>}
      <div className={`grid items-start gap-6 ${selecionado ? "" : "lg:grid-cols-2 2xl:grid-cols-3"}`}>
        {visiveis.map((t) => {
          const fila = em(itens, ...NO_TOMBADOR)
            .filter((i) => i.carga.tombadorId === t.id)
            .sort(ordemDeAtendimento);
          const parada = paradaAbertaEm(paradas, t.id);
          return (
            <section key={t.id} className="overflow-hidden rounded-lg bg-white ring-1 ring-linha">
              <div className="flex items-center justify-between gap-3 bg-marinho px-5 py-3.5 text-white">
                <h2 className="text-xl">{t.nome}</h2>
                {t.situacao === "manutencao" ? (
                  <Selo cor="ambar">Em manutenção</Selo>
                ) : (
                  !parada && (
                    <BotaoParar
                      rotulo="Parar"
                      secundario
                      motivos={motivos.ativos}
                      fixo={{ valor: `tombador:${t.id}`, rotulo: t.nome }}
                    />
                  )
                )}
              </div>
              {parada && (
                <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 bg-ambar-fundo px-5 py-4">
                  <p className="text-lg text-ambar">
                    <span className="font-semibold">Parado</span> há{" "}
                    <Decorrido
                      desde={parada.inicio}
                      limite={parada.natureza === "programada" ? null : limites.parada}
                    />
                    <span className="block text-base">{parada.motivoNome}</span>
                  </p>
                  <BotaoEncerrar id={parada.id} local={t.nome} motivo={parada.motivoNome} />
                </div>
              )}
              {fila.length === 0 && <p className="px-5 py-6 text-tinta-suave">Nenhum caminhão convocado.</p>}
              <ol className="divide-y divide-linha">
                {fila.map((item) => (
                  <Atendimento
                    key={item.carga.id}
                    item={item}
                    perguntas={perguntas}
                    silos={silosPara(item.carga, silos)}
                  />
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Atendimento({ item, perguntas, silos }: { item: CargaNaTela; perguntas: Pergunta[]; silos: SiloOpcao[] }) {
  const { carga, espera } = item;
  const aprovado = checklistAprovado(carga);
  const ultimo = carga.checklists.at(-1);
  const pendencias =
    carga.status === "no_tombador" && !aprovado && ultimo && ultimo.em >= (carga.marcos.chegadaTombador ?? "")
      ? ultimo.respostas.filter((r) => r.resposta === "nao_conforme")
      : [];

  return (
    <li className="space-y-4 px-5 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/cargas/${carga.id}`} className="rounded" aria-label={`Abrir carga ${carga.numero}, ${carga.placa}`}>
          <Placa placa={carga.placa} grande />
        </Link>
        {espera && (
          <p className="text-2xl font-semibold">
            <span className="sr-only">Há </span>
            <Decorrido {...espera} />
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="text-lg font-medium">{carga.produtoNome}</span>
        <Selo cor={STATUS[carga.status].cor}>{STATUS[carga.status].rotulo}</Selo>
        {aprovado && carga.status === "no_tombador" && <Selo cor="verde">Checklist aprovado</Selo>}
      </div>
      {pendencias.length > 0 && (
        <div className="rounded-md bg-ambar-fundo px-4 py-3 text-ambar">
          <p className="font-semibold">Resolva antes de descarregar</p>
          <ul className="list-disc pl-5">
            {pendencias.map((r) => (
              <li key={r.pergunta}>
                {r.pergunta}: {r.observacao}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid *:min-h-14 *:text-lg">
        {(carga.status === "convocado" || carga.status === "encaminhado") && (
          <BotaoAcao acao={acaoRegistrarChegada} id={carga.id}>
            Registrar chegada
          </BotaoAcao>
        )}
        {carga.status === "no_tombador" && !aprovado && (
          <BotaoChecklist carga={carga} perguntas={perguntas} refazer={pendencias.length > 0} />
        )}
        {carga.status === "no_tombador" && aprovado && (
          <BotaoAcao acao={acaoIniciarDescarga} id={carga.id}>
            Iniciar descarga
          </BotaoAcao>
        )}
        {carga.status === "em_descarga" && <BotaoFinalizar carga={carga} silos={silos} />}
      </div>
    </li>
  );
}
