import { TriangleAlert, Tv } from "lucide-react";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { MapaUnidade } from "@/componentes/mapa-unidade";
import { exigirUsuario } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { listarCadastro } from "@/lib/cadastros/servico";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { situacaoDasTelas } from "@/lib/alertas";
import { paradasAbertas } from "@/lib/paradas/consulta";
import { FASES } from "@/lib/cargas/etapas";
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
  const agora = new Date();
  const turno = turnoDoHorario(turnos, horaDaUnidade(agora));
  const data = escreverDataExtensa(agora);

  return (
    <>
      <Cabecalho titulo="Unidade agora" descricao={data.charAt(0).toUpperCase() + data.slice(1)}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {turno && (
            <p className="text-lg">
              <span className="font-semibold">{turno.nome}</span>, das {turno.inicio} às {turno.fim}
            </p>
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
          className="mb-6 flex items-center gap-3 rounded-lg bg-vermelho-fundo px-5 py-3.5 text-vermelho hover:underline"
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
          className="mb-6 flex items-center gap-3 rounded-lg bg-ambar-fundo px-5 py-3.5 font-semibold text-ambar hover:underline"
        >
          <TriangleAlert size={22} className="flex-none" aria-hidden />
          A última cópia de segurança não foi gravada.
        </Link>
      )}

      <ul className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-marinho-claro text-white lg:grid-cols-4">
        {FASES.map((fase) => {
          const total = em(cargas, ...fase.status).length;
          const conteudo = (
            <>
              <span className="font-estreita text-4xl font-semibold">{total}</span>
              <span className="text-lg">{fase.rotulo}</span>
            </>
          );
          const estilo = "flex h-full items-baseline gap-3 bg-marinho px-5 py-4";
          return (
            <li key={fase.href} className="sobre-azul">
              {pode(usuario, fase.permissao) ? (
                <Link href={fase.href} className={`${estilo} -outline-offset-4! hover:bg-marinho-claro`}>
                  {conteudo}
                </Link>
              ) : (
                <p className={estilo}>{conteudo}</p>
              )}
            </li>
          );
        })}
      </ul>

      <MapaUnidade
        cargas={cargas}
        paradas={paradas}
        hrefSilo={pode(usuario, "rastreabilidade.ver") ? (id) => `/rastreabilidade?silo=${id}` : undefined}
        tombadores={tombadores.filter((t) => t.ativo)}
        silos={silos.filter((s) => s.ativo)}
        produtos={new Map(produtos.map((p) => [p.id, p.nome]))}
      />

      {recentes.length > 0 && (
        <section className="mt-9">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className="text-xl">Últimas alterações</h2>
            <Link href="/alteracoes" className="font-medium text-azul underline underline-offset-4">
              Ver histórico
            </Link>
          </div>
          <ul className="divide-y divide-linha rounded-lg bg-white ring-1 ring-linha">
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
