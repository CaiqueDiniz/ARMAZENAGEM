import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import type { ReactNode } from "react";
import { Cabecalho } from "@/componentes/cabecalho";
import { GraficoColunas } from "@/componentes/grafico-colunas";
import { ItemCarga, Lista } from "@/componentes/lista-cargas";
import { exigirPermissao } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { listarCadastro } from "@/lib/cadastros/servico";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { NO_TOMBADOR } from "@/lib/cargas/etapas";
import { armazenamento } from "@/lib/dados";
import { diaDaUnidade, somarDias } from "@/lib/datas";
import { consultarIndicadores, TEMPOS, type Grupo, type Indicadores } from "@/lib/indicadores";
import { consultarParadas } from "@/lib/paradas/consulta";
import { enderecoCom, leitorDe, lerPeriodo, type Parametros } from "@/lib/parametros";
import { escreverMinutos, escreverToneladas } from "@/lib/texto";

export const metadata: Metadata = { title: "Indicadores" };

const ATALHOS = [
  { rotulo: "Hoje", dias: 1 },
  { rotulo: "7 dias", dias: 7 },
  { rotulo: "30 dias", dias: 30 },
];

const tempo = (minutos: number | null) => (minutos === null ? "" : escreverMinutos(minutos));
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export default async function PaginaIndicadores({ searchParams }: { searchParams: Promise<Parametros> }) {
  const usuario = await exigirPermissao("indicadores.ver");
  const ler = leitorDe(await searchParams);
  const filtro = { ...lerPeriodo(ler, 7), produto: ler("produto"), tombador: ler("tombador") };
  const [r, produtos, tombadores, paradas, naUnidade] = await Promise.all([
    consultarIndicadores(armazenamento, filtro),
    listarCadastro(armazenamento, "produtos"),
    listarCadastro(armazenamento, "tombadores"),
    consultarParadas(armazenamento, filtro),
    cargasNaUnidade(armazenamento),
  ]);
  const hoje = diaDaUnidade(new Date());
  const tombador = tombadores.find((t) => t.id === filtro.tombador);
  const endereco = (mudanca: Record<string, string | undefined>) => enderecoCom("/indicadores", { ...filtro, ...mudanca });

  const minutosParado = new Map<string, number>();
  for (const p of paradas.paradas) {
    minutosParado.set(p.local.id, (minutosParado.get(p.local.id) ?? 0) + p.minutos);
  }
  const noTombador = em(naUnidade, ...NO_TOMBADOR);

  return (
    <>
      <Cabecalho
        titulo={tombador ? `Indicadores de ${tombador.nome}` : "Indicadores"}
        descricao="Cargas descarregadas no período, pela data do fim da descarga."
      >
        {pode(usuario, "relatorios.ver") && (
          <Link href={enderecoCom("/relatorios", { tipo: "desempenho", ...filtro })} className="botao botao-secundario">
            <FileText size={18} aria-hidden />
            PDF ou Excel
          </Link>
        )}
      </Cabecalho>

      <Form action="/indicadores" key={JSON.stringify(filtro)} className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex gap-2">
          {ATALHOS.map((a) => {
            const de = somarDias(hoje, 1 - a.dias);
            const atual = filtro.ate === hoje && filtro.de === de;
            return (
              <Link
                key={a.dias}
                href={endereco({ de, ate: hoje })}
                aria-current={atual || undefined}
                className={`botao ${atual ? "bg-marinho text-white" : "botao-secundario"}`}
              >
                {a.rotulo}
              </Link>
            );
          })}
        </div>
        <label>
          <span className="mb-1.5 block font-medium">De</span>
          <input type="date" name="de" defaultValue={filtro.de} max={hoje} className="entrada" />
        </label>
        <label>
          <span className="mb-1.5 block font-medium">Até</span>
          <input type="date" name="ate" defaultValue={filtro.ate} max={hoje} className="entrada" />
        </label>
        <Escolha rotulo="Produto" nome="produto" valor={filtro.produto} opcoes={produtos} />
        <Escolha rotulo="Tombador" nome="tombador" valor={filtro.tombador} opcoes={tombadores} />
        <button className="botao botao-principal">Filtrar</button>
      </Form>

      <dl className="mb-7 grid grid-cols-2 gap-px overflow-hidden rounded-lg bg-marinho-claro text-white lg:grid-cols-4">
        <Numero
          rotulo="Recebido"
          valor={escreverToneladas(r.total.kg)}
          nota={r.total.semPeso > 0 ? `${plural(r.total.semPeso, "carga", "cargas")} sem peso, fora da soma` : undefined}
        />
        <Numero
          rotulo="Descargas"
          valor={String(r.total.descargas)}
          nota={tombador ? undefined : `${plural(r.entradas, "entrada", "entradas")}, ${plural(r.recusadas, "recusada", "recusadas")}`}
        />
        <Numero
          rotulo="Descarga média"
          valor={tempo(r.total.medias.descarga) || "Sem dados"}
          nota={r.total.medias.interrupcao ? `${tempo(r.total.medias.efetivo)} sem as interrupções` : undefined}
        />
        <Numero rotulo="Permanência média" valor={tempo(r.total.medias.permanencia) || "Sem dados"} nota="Da entrada à saída" />
      </dl>

      {tombador && (
        <div className="mb-8 grid items-start gap-7 xl:grid-cols-2">
          <Secao titulo="Agora neste tombador">
            <Lista vazio="Nenhum caminhão no tombador nem a caminho.">
              {noTombador
                .filter((i) => i.carga.tombadorId === tombador.id)
                .map((i) => (
                  <ItemCarga key={i.carga.id} item={i} mostrarStatus />
                ))}
            </Lista>
          </Secao>
          <Secao titulo="Paradas no período">
            <ParadasDo id={tombador.id} paradas={paradas.paradas} />
          </Secao>
        </div>
      )}

      {r.total.descargas === 0 ? (
        <p className="rounded-lg bg-white px-5 py-6 text-tinta-suave ring-1 ring-linha">
          Nenhuma descarga terminou neste período com esses filtros.
        </p>
      ) : (
        <>
          {r.porParte.length > 1 && (
            <Secao titulo={r.porMes ? "Mês a mês" : "Dia a dia"}>
              <div className="grid gap-5 xl:grid-cols-2">
                <GraficoColunas
                  titulo="Toneladas recebidas"
                  colunas={r.porParte.map((d) => ({ ...rotulos(d), valor: d.kg / 1000, texto: escreverToneladas(d.kg) }))}
                />
                <GraficoColunas
                  titulo="Descargas"
                  inteiro
                  colunas={r.porParte.map((d) => ({
                    ...rotulos(d),
                    valor: d.descargas,
                    texto: plural(d.descargas, "descarga", "descargas"),
                  }))}
                />
              </div>
              <details className="mt-4">
                <summary className="inline-block rounded font-medium text-azul underline underline-offset-4">
                  Ver os números em tabela
                </summary>
                <div className="mt-3">
                  <Comparacao coluna={r.porMes ? "Mês" : "Dia"} grupos={r.porParte} />
                </div>
              </details>
            </Secao>
          )}

          <Secao titulo="Tempo de cada etapa">
            <Etapas indicadores={r} />
          </Secao>

          <Secao titulo="Por turno" nota="O turno é o do horário em que a descarga terminou.">
            <Comparacao coluna="Turno" grupos={r.porTurno} />
          </Secao>

          {!tombador && (
            <Secao titulo="Por tombador" nota="Abra um tombador para ver a fila e as paradas dele.">
              <Comparacao
                coluna="Tombador"
                grupos={r.porTombador}
                hrefDe={(id) => endereco({ tombador: id })}
                parado={minutosParado}
              />
            </Secao>
          )}
        </>
      )}
    </>
  );
}

/** "02/03/2026" vira "02/03" no eixo; "03/2026" fica inteiro. */
const rotulos = (g: Grupo) => ({ rotulo: g.nome, curto: g.nome.length > 7 ? g.nome.slice(0, 5) : g.nome });

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <div className="bg-marinho px-5 py-4">
      <dt>{rotulo}</dt>
      <dd>
        <span className="block font-estreita text-3xl leading-tight font-semibold">{valor}</span>
        {nota && <span className="text-sm text-ceu">{nota}</span>}
      </dd>
    </div>
  );
}

function Secao({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="text-xl">{titulo}</h2>
      {nota && <p className="text-tinta-suave">{nota}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** A barra é a média e o traço é o limite: dá para ver de longe qual etapa segura a fila. */
function Etapas({ indicadores: { total, limites } }: { indicadores: Indicadores }) {
  const linhas = TEMPOS.map((t) => ({
    ...t,
    media: total.medias[t.chave],
    limite: t.chave === "interrupcao" || t.chave === "efetivo" ? null : limites[t.chave],
    acima: total.acima[t.chave],
  }));
  const maior = Math.max(1, ...linhas.flatMap((l) => [l.media ?? 0, l.limite ?? 0]));
  return (
    <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">Etapa</th>
            <th scope="col" className="w-2/5">
              Tempo médio
            </th>
            <th scope="col">Limite</th>
            <th scope="col">Acima do limite</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => {
            const passou = l.media !== null && l.limite !== null && l.media > l.limite;
            return (
              <tr key={l.chave}>
                <td className="font-medium whitespace-nowrap">{l.rotulo}</td>
                <td>
                  <span className={`block whitespace-nowrap ${passou ? "font-semibold text-vermelho" : ""}`}>
                    {tempo(l.media) || <span className="text-tinta-suave">Sem registro</span>}
                  </span>
                  <span aria-hidden className="relative mt-1 block h-2">
                    <span
                      className={`block h-2 rounded-r ${passou ? "bg-vermelho" : "bg-azul"}`}
                      style={{ width: `${((l.media ?? 0) / maior) * 100}%` }}
                    />
                    {l.limite !== null && (
                      <span
                        className="absolute -inset-y-1 w-0.5 -translate-x-full bg-tinta"
                        style={{ left: `${(l.limite / maior) * 100}%` }}
                      />
                    )}
                  </span>
                </td>
                <td className="whitespace-nowrap">{tempo(l.limite)}</td>
                <td className="whitespace-nowrap">
                  {l.acima && l.acima.de > 0 && (
                    <>
                      {l.acima.cargas} de {l.acima.de}{" "}
                      <span className="text-tinta-suave">({Math.round((l.acima.cargas / l.acima.de) * 100)}%)</span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Comparacao(props: {
  coluna: string;
  grupos: Grupo[];
  hrefDe?: (id: string) => string;
  parado?: Map<string, number>;
}) {
  const { coluna, grupos, hrefDe, parado } = props;
  const colunas = TEMPOS.filter((t) => t.chave !== "classificacao" && t.chave !== "interrupcao");
  return (
    <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
      <table className="tabela [&_td]:px-3 [&_th]:px-3">
        <thead>
          <tr>
            <th scope="col">{coluna}</th>
            <th scope="col" className="text-right!">
              Descargas
            </th>
            <th scope="col" className="text-right!">
              Recebido
            </th>
            {colunas.map((t) => (
              <th key={t.chave} scope="col" className="text-right!">
                {t.rotulo}
              </th>
            ))}
            {parado && (
              <th scope="col" className="text-right!">
                Parado
              </th>
            )}
          </tr>
        </thead>
        <tbody className="[&_td]:whitespace-nowrap">
          {grupos.map((g) => (
            <tr key={g.id}>
              <td className="font-medium">
                {hrefDe ? (
                  <Link href={hrefDe(g.id)} className="rounded text-azul underline underline-offset-4">
                    {g.nome}
                  </Link>
                ) : (
                  g.nome
                )}
              </td>
              <td className="text-right">{g.descargas}</td>
              <td className="text-right">
                {g.descargas > 0 && escreverToneladas(g.kg)}
                {g.semPeso > 0 && <span className="block text-sm text-tinta-suave">{g.semPeso} sem peso</span>}
              </td>
              {colunas.map((t) => (
                <td key={t.chave} className="text-right">
                  {tempo(g.medias[t.chave])}
                </td>
              ))}
              {parado && <td className="text-right">{tempo(parado.get(g.id) ?? null)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ParadasDo({ id, paradas }: { id: string; paradas: Awaited<ReturnType<typeof consultarParadas>>["paradas"] }) {
  const motivos = new Map<string, { vezes: number; minutos: number }>();
  for (const p of paradas.filter((p) => p.local.id === id)) {
    const m = motivos.get(p.motivoNome) ?? { vezes: 0, minutos: 0 };
    motivos.set(p.motivoNome, { vezes: m.vezes + 1, minutos: m.minutos + p.minutos });
  }
  return (
    <Lista vazio="Nenhuma parada neste período.">
      {[...motivos].map(([nome, m]) => (
        <li key={nome} className="flex flex-wrap justify-between gap-x-5 px-5 py-3">
          <span className="font-medium">{nome}</span>
          <span>
            {escreverMinutos(m.minutos)} em {plural(m.vezes, "parada", "paradas")}
          </span>
        </li>
      ))}
    </Lista>
  );
}

function Escolha(props: { rotulo: string; nome: string; valor?: string; opcoes: { id: string; nome: string }[] }) {
  return (
    <label className="w-full sm:w-44">
      <span className="mb-1.5 block font-medium">{props.rotulo}</span>
      <select name={props.nome} defaultValue={props.valor ?? ""} className="entrada">
        <option value="">Todos</option>
        {props.opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
