import { Clock, TriangleAlert, Tv } from "lucide-react";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { CartoesSilos } from "@/componentes/cartoes-silos";
import { CartoesTombadores } from "@/componentes/cartoes-tombadores";
import { FluxoRecebimento } from "@/componentes/fluxo-recebimento";
import { exigirUsuario } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { listarCadastro } from "@/lib/cadastros/servico";
import { cargasNaUnidade } from "@/lib/cargas/consulta";
import { montarFluxo, posicoesNoFluxo } from "@/lib/cargas/fluxo";
import { situacaoDasTelas } from "@/lib/alertas";
import { paradasAbertas } from "@/lib/paradas/consulta";
import { armazenamento, copias } from "@/lib/dados";
import type { Silo, Tombador } from "@/lib/dados/tipos";
import { escreverDataExtensa, escreverDataHora, horaDaUnidade, turnoDoHorario } from "@/lib/datas";

export default async function PaginaInicio() {
  const usuario = await exigirUsuario();
  const [tombadores, silos, produtos, turnos, cargas, paradas, { alertas }] = await Promise.all([
    listarCadastro(armazenamento, "tombadores") as Promise<unknown> as Promise<Tombador[]>,
    listarCadastro(armazenamento, "silos") as Promise<unknown> as Promise<Silo[]>,
    armazenamento.listar("produtos"),
    armazenamento.listar("turnos"),
    cargasNaUnidade(armazenamento),
    paradasAbertas(armazenamento),
    situacaoDasTelas(),
  ]);
  const recentes = pode(usuario, "auditoria.ver") ? (await armazenamento.listar("auditoria")).slice(-5).reverse() : [];
  const noFluxo = cargas.map((c) => c.carga);
  const agora = new Date();
  const turno = turnoDoHorario(turnos, horaDaUnidade(agora));
  const data = escreverDataExtensa(agora);

  return (
    <>
      <Cabecalho
        titulo="Visão geral da unidade"
        descricao={
          <span className="flex flex-wrap gap-x-3">
            Monitoramento operacional
            <span className="border-contorno/50 sm:border-l sm:pl-3">{data.charAt(0).toUpperCase() + data.slice(1)}</span>
          </span>
        }
      >
        <div className="flex flex-wrap items-stretch gap-3">
          {turno && (
            <div className="flex items-center gap-3 rounded-lg bg-ceu px-4 py-2 text-marinho">
              <Clock size={20} strokeWidth={1.75} className="flex-none text-azul" aria-hidden />
              <dl className="flex gap-4 leading-tight">
                <div>
                  <dt className="text-sm">Turno atual</dt>
                  <dd className="font-semibold">{turno.nome}</dd>
                </div>
                <div className="border-l border-azul/20 pl-4">
                  <dt className="text-sm">Horário</dt>
                  <dd className="font-semibold">
                    {turno.inicio} às {turno.fim}
                  </dd>
                </div>
              </dl>
            </div>
          )}
          <a href="/painel" target="_blank" className="botao botao-secundario">
            <Tv size={18} aria-hidden />
            Painel de TV
          </a>
        </div>
      </Cabecalho>

      {alertas.length > 0 && (
        <Link
          href="/alertas"
          className="mb-6 flex items-center gap-3 rounded-xl bg-vermelho-fundo px-5 py-3.5 text-vermelho hover:underline"
        >
          <TriangleAlert size={22} className="flex-none" aria-hidden />
          <span>
            <span className="font-semibold">{alertas[0].texto}</span>
            {alertas.length > 1 && ` e mais ${alertas.length - 1}`}
          </span>
        </Link>
      )}

      {pode(usuario, "copias.gerenciar") && copias.falha() && (
        <Link
          href="/copias"
          className="mb-6 flex items-center gap-3 rounded-xl bg-ambar-fundo px-5 py-3.5 font-semibold text-ambar hover:underline"
        >
          <TriangleAlert size={22} className="flex-none" aria-hidden />
          A última cópia de segurança não foi gravada.
        </Link>
      )}

      <FluxoRecebimento
        etapas={montarFluxo(noFluxo, (permissao) => pode(usuario, permissao))}
        posicoes={posicoesNoFluxo(noFluxo)}
      />

      <CartoesTombadores
        tombadores={tombadores.filter((t) => t.ativo)}
        cargas={cargas}
        paradas={paradas}
        href={pode(usuario, "tombador.operar") ? (id) => `/tombadores?t=${id}` : undefined}
      />

      <CartoesSilos
        silos={silos.filter((s) => s.ativo)}
        produtos={new Map(produtos.map((p) => [p.id, p.nome]))}
        paradas={paradas}
        href={pode(usuario, "rastreabilidade.ver") ? (id) => `/rastreabilidade?silo=${id}` : undefined}
      />

      {recentes.length > 0 && (
        <section className="mt-7">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className="text-xl">Últimas alterações</h2>
            <Link href="/alteracoes" className="font-medium text-azul underline underline-offset-4">
              Ver histórico
            </Link>
          </div>
          <ul className="cartao divide-y divide-linha">
            {recentes.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-x-6 px-5 py-3">
                <span>
                  <span className="font-medium">{e.usuarioNome}</span> {e.acao}{" "}
                  <span className="font-medium">{e.registroNome}</span> em {e.entidade}
                </span>
                <span className="text-tinta-suave">{escreverDataHora(e.criadoEm)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
