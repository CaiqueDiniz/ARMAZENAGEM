import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Decorrido } from "@/componentes/ao-vivo";
import { Cabecalho } from "@/componentes/cabecalho";
import { Lista, Secao } from "@/componentes/lista-cargas";
import { Selo } from "@/componentes/selo";
import { exigirPermissao } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { lerLimites } from "@/lib/cadastros/alertas";
import { armazenamento } from "@/lib/dados";
import type { Parada } from "@/lib/dados/tipos";
import { diaDaUnidade, escreverDataHora, paraCampoDataHora } from "@/lib/datas";
import { consultarParadas, paradasAbertas, type ResumoParadas } from "@/lib/paradas/consulta";
import { codigoDo, listarLocais } from "@/lib/paradas/locais";
import { enderecoCom, leitorDe, lerPeriodo, type Parametros } from "@/lib/parametros";
import { escreverMinutos, escreverPlaca } from "@/lib/texto";
import { BotaoCorrigir, BotaoEncerrar, BotaoParar, type GrupoOpcoes } from "./formularios";
import { listarMotivos } from "./motivos";

export const metadata: Metadata = { title: "Paradas" };

type Props = { searchParams: Promise<Parametros> };

export default async function PaginaParadas({ searchParams }: Props) {
  const usuario = await exigirPermissao("paradas.registrar");
  const parametros = await searchParams;
  const ler = leitorDe(parametros);
  const hoje = diaDaUnidade(new Date());
  const filtro = {
    ...lerPeriodo(ler),
    local: ler("local"),
    motivo: ler("motivo"),
  };

  const [abertas, r, motivos, locais, limites] = await Promise.all([
    paradasAbertas(armazenamento),
    consultarParadas(armazenamento, filtro),
    listarMotivos(armazenamento),
    listarLocais(armazenamento),
    lerLimites(armazenamento),
  ]);
  const gruposLocais: GrupoOpcoes[] = locais.map((g) => ({
    rotulo: g.rotulo,
    opcoes: g.locais.map((l) => ({ valor: codigoDo(l), rotulo: l.nome })),
  }));
  const limiteDe = (p: Parada) => (p.natureza === "programada" ? null : limites.parada);

  return (
    <>
      <Cabecalho titulo="Paradas" descricao="Interrupções de equipamentos e setores, com motivo e duração.">
        <div className="flex flex-wrap gap-2.5">
          {pode(usuario, "relatorios.ver") && (
            <Link href={enderecoCom("/relatorios", { tipo: "paradas", ...filtro })} className="botao botao-secundario">
              <FileText size={18} aria-hidden />
              PDF ou Excel
            </Link>
          )}
          <BotaoParar motivos={motivos.ativos} locais={gruposLocais} />
        </div>
      </Cabecalho>

      <Secao titulo="Acontecendo agora" total={abertas.length}>
        <Lista vazio="Nenhuma parada em andamento.">
          {abertas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
              <div className="min-w-56 flex-1">
                <p className="text-lg font-semibold">{p.local.nome}</p>
                <p>
                  {p.motivoNome}
                  {p.cargaPlaca && `, com ${escreverPlaca(p.cargaPlaca)} em descarga`}
                </p>
                {p.observacao && <p className="text-sm">{p.observacao}</p>}
                <p className="text-sm text-tinta-suave">
                  Desde {escreverDataHora(p.inicio)}, registrada por {p.abertaPor}
                </p>
              </div>
              <p className="text-lg">
                <span className="sr-only">Há </span>
                <Decorrido desde={p.inicio} limite={limiteDe(p)} />
              </p>
              <BotaoEncerrar id={p.id} local={p.local.nome} motivo={p.motivoNome} />
            </li>
          ))}
        </Lista>
      </Secao>

      <h2 className="mb-4 text-xl">Histórico e indicadores</h2>
      <Form action="/paradas" key={JSON.stringify(filtro)} className="mb-5 flex flex-wrap items-end gap-4">
        <label>
          <span className="mb-1.5 block font-medium">De</span>
          <input type="date" name="de" defaultValue={filtro.de} max={hoje} className="entrada" />
        </label>
        <label>
          <span className="mb-1.5 block font-medium">Até</span>
          <input type="date" name="ate" defaultValue={filtro.ate} max={hoje} className="entrada" />
        </label>
        <label className="w-full sm:w-56">
          <span className="mb-1.5 block font-medium">Equipamento ou setor</span>
          <select name="local" defaultValue={filtro.local ?? ""} className="entrada">
            <option value="">Todos</option>
            {gruposLocais.map((g) => (
              <optgroup key={g.rotulo} label={g.rotulo}>
                {g.opcoes.map((l) => (
                  <option key={l.valor} value={l.valor}>
                    {l.rotulo}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="w-full sm:w-56">
          <span className="mb-1.5 block font-medium">Motivo</span>
          <select name="motivo" defaultValue={filtro.motivo ?? ""} className="entrada">
            <option value="">Todos</option>
            {motivos.todos.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.rotulo}
              </option>
            ))}
          </select>
        </label>
        <button className="botao botao-principal">Filtrar</button>
        {Object.keys(parametros).length > 0 && (
          <Link href="/paradas" className="botao botao-secundario">
            Limpar
          </Link>
        )}
      </Form>

      {r.paradas.length === 0 ? (
        <p className="rounded-lg bg-white px-5 py-6 text-tinta-suave ring-1 ring-linha">Nenhuma parada neste período.</p>
      ) : (
        <>
          <p className="mb-4 text-lg">
            <span className="font-semibold">
              {r.paradas.length === 1 ? "1 parada" : `${r.paradas.length} paradas`}, {escreverMinutos(r.minutos)}
            </span>{" "}
            no total, sendo {escreverMinutos(r.minutosNaoProgramados)} não programados.
          </p>
          <div className="mb-7 grid gap-6 xl:grid-cols-2">
            <Resumo titulo="Por motivo" coluna="Motivo" linhas={r.porMotivo} />
            <Resumo titulo="Por equipamento ou setor" coluna="Local" linhas={r.porLocal} />
          </div>
          <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Local</th>
                  <th scope="col">Motivo</th>
                  <th scope="col">Início e fim</th>
                  <th scope="col">Duração</th>
                  <th scope="col">Registro</th>
                  {pode(usuario, "excecoes.autorizar") && (
                    <th scope="col">
                      <span className="sr-only">Corrigir</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {r.paradas.map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium">
                      {p.local.nome}
                      {p.cargaId && p.cargaPlaca && (
                        <Link
                          href={`/cargas/${p.cargaId}`}
                          className="block text-sm font-medium text-azul underline underline-offset-4"
                        >
                          {escreverPlaca(p.cargaPlaca)}
                        </Link>
                      )}
                    </td>
                    <td className="min-w-52">
                      {p.motivoNome}
                      {p.natureza === "programada" && <span className="text-tinta-suave"> (programada)</span>}
                      {p.observacao && <span className="block text-sm text-tinta-suave">{p.observacao}</span>}
                    </td>
                    <td className="whitespace-nowrap">
                      {escreverDataHora(p.inicio)}
                      <span className="block text-sm text-tinta-suave">
                        {p.fim ? `até ${escreverDataHora(p.fim)}` : ""}
                      </span>
                    </td>
                    <td className="whitespace-nowrap">
                      {p.fim ? (
                        escreverMinutos(Math.floor((Date.parse(p.fim) - Date.parse(p.inicio)) / 60000))
                      ) : (
                        <Selo cor="ambar">Em andamento</Selo>
                      )}
                    </td>
                    <td>{[...new Set([p.abertaPor, p.encerradaPor].filter(Boolean))].join(", ")}</td>
                    {pode(usuario, "excecoes.autorizar") && (
                      <td>
                        <BotaoCorrigir
                          id={p.id}
                          local={p.local.nome}
                          motivoId={p.motivoId}
                          motivos={motivos.todos.filter((m) => m.ativo || m.valor === p.motivoId)}
                          inicio={paraCampoDataHora(new Date(p.inicio))}
                          fim={p.fim && paraCampoDataHora(new Date(p.fim))}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

/** A barra mostra a duração; os números ao lado dizem o mesmo por extenso. */
function Resumo({ titulo, coluna, linhas }: { titulo: string; coluna: string; linhas: ResumoParadas[] }) {
  const maior = Math.max(1, ...linhas.map((l) => l.minutos));
  return (
    <section>
      <h3 className="mb-2.5 text-lg">{titulo}</h3>
      <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">{coluna}</th>
              <th scope="col" className="w-2/5">
                Duração
              </th>
              <th scope="col" className="text-right!">
                Vezes
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i}>
                <td>{l.nome}</td>
                <td>
                  <span className="block whitespace-nowrap">{escreverMinutos(l.minutos)}</span>
                  <span
                    aria-hidden
                    className="mt-1 block h-2 rounded-r bg-azul"
                    style={{ width: `max(2px, ${(l.minutos / maior) * 100}%)` }}
                  />
                </td>
                <td className="text-right">{l.vezes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
