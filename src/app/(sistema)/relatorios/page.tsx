import { FileSpreadsheet, FileText } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { exigirPermissao } from "@/lib/acesso/atual";
import { armazenamento } from "@/lib/dados";
import { diaDaUnidade } from "@/lib/datas";
import { enderecoCom, leitorDe, type Parametros } from "@/lib/parametros";
import { alinhaDireita, escreverCelula, tituloNaTela } from "@/lib/relatorios/escrever";
import {
  ehRelatorio,
  listarOpcoes,
  montarRelatorio,
  RELATORIOS,
  type CampoFiltro,
  type Opcao,
  type TipoRelatorio,
} from "@/lib/relatorios/montar";
import { MAXIMO_LINHAS_PDF, totalDeLinhas } from "@/lib/relatorios/pdf";
import type { SecaoRelatorio } from "@/lib/relatorios/tipos";
import { lerFiltro } from "./filtro";

export const metadata: Metadata = { title: "Relatórios" };

const LINHAS_NA_PREVIA = 30;

const FILTROS: Record<Exclude<CampoFiltro, "placa">, { rotulo: string; todos: string }> = {
  produto: { rotulo: "Produto", todos: "Todos" },
  silo: { rotulo: "Silo ou armazém", todos: "Todos" },
  tombador: { rotulo: "Tombador", todos: "Todos" },
  status: { rotulo: "Situação", todos: "Todas" },
  local: { rotulo: "Equipamento ou setor", todos: "Todos" },
  motivo: { rotulo: "Motivo", todos: "Todos" },
  turno: { rotulo: "Turno", todos: "Todos" },
};

export default async function PaginaRelatorios({ searchParams }: { searchParams: Promise<Parametros> }) {
  await exigirPermissao("relatorios.ver");
  const ler = leitorDe(await searchParams);
  const pedido = ler("tipo");
  const tipo: TipoRelatorio = ehRelatorio(pedido) ? pedido : "cargas";
  const def = RELATORIOS[tipo];
  const filtro = lerFiltro(ler);
  const [relatorio, opcoes] = await Promise.all([
    montarRelatorio(armazenamento, tipo, filtro),
    listarOpcoes(armazenamento),
  ]);
  const hoje = diaDaUnidade(new Date());
  const linhas = totalDeLinhas(relatorio);
  const arquivo = (formato: string) => enderecoCom("/relatorios/arquivo", { tipo, formato, ...filtro });

  return (
    <>
      <Cabecalho titulo="Relatórios" descricao="Escolha o relatório, filtre e baixe em PDF ou Excel." />

      <nav aria-label="Relatórios" className="mb-6">
        <ul className="flex flex-wrap gap-2">
          {(Object.keys(RELATORIOS) as TipoRelatorio[]).map((t) => (
            <li key={t}>
              <Link
                href={enderecoCom("/relatorios", { tipo: t, de: filtro.de, ate: filtro.ate })}
                aria-current={t === tipo ? "page" : undefined}
                className={`botao ${t === tipo ? "bg-marinho text-white" : "botao-secundario"}`}
              >
                {RELATORIOS[t].titulo}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <p className="mb-4 max-w-prose text-lg">{def.descricao}</p>

      <Form action="/relatorios" key={tipo + JSON.stringify(filtro)} className="mb-6 flex flex-wrap items-end gap-4">
        <input type="hidden" name="tipo" value={tipo} />
        <label>
          <span className="mb-1.5 block font-medium">{def.periodo} de</span>
          <input type="date" name="de" defaultValue={filtro.de} max={hoje} className="entrada" />
        </label>
        <label>
          <span className="mb-1.5 block font-medium">Até</span>
          <input type="date" name="ate" defaultValue={filtro.ate} max={hoje} className="entrada" />
        </label>
        {def.campos.map((campo: CampoFiltro) =>
          campo === "placa" ? (
            <label key={campo} className="w-full sm:w-36">
              <span className="mb-1.5 block font-medium">Placa</span>
              <input type="search" name="placa" defaultValue={filtro.placa} className="entrada uppercase" />
            </label>
          ) : (
            <label key={campo} className="w-full sm:w-52">
              <span className="mb-1.5 block font-medium">{FILTROS[campo].rotulo}</span>
              <select name={campo} defaultValue={filtro[campo] ?? ""} className="entrada">
                <option value="">{FILTROS[campo].todos}</option>
                <Opcoes opcoes={opcoes[campo]} />
              </select>
            </label>
          ),
        )}
        <button className="botao botao-principal">Filtrar</button>
      </Form>

      <div className="mb-7 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-lg bg-marinho px-5 py-4 text-white">
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          {relatorio.resumo.map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt className="text-sm text-ceu">{rotulo}</dt>
              <dd className="font-estreita text-2xl leading-tight font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
        <div className="sobre-azul flex flex-wrap gap-2.5">
          {linhas <= MAXIMO_LINHAS_PDF ? (
            <a href={arquivo("pdf")} target="_blank" className="botao botao-secundario">
              <FileText size={18} aria-hidden />
              Abrir PDF
            </a>
          ) : (
            <p className="max-w-64 text-sm">Este período tem linhas demais para PDF. Diminua o período ou use o Excel.</p>
          )}
          <a href={arquivo("xlsx")} className="botao botao-secundario">
            <FileSpreadsheet size={18} aria-hidden />
            Baixar Excel
          </a>
        </div>
      </div>

      {relatorio.secoes.map((s) => (
        <Previa key={s.titulo} secao={s} />
      ))}
    </>
  );
}

function Opcoes({ opcoes }: { opcoes: Opcao[] }) {
  const grupos = Map.groupBy(opcoes, (o) => o.grupo ?? "");
  return [...grupos].map(([grupo, lista]) => {
    const itens = lista.map((o) => (
      <option key={o.valor} value={o.valor}>
        {o.rotulo}
      </option>
    ));
    return grupo ? (
      <optgroup key={grupo} label={grupo}>
        {itens}
      </optgroup>
    ) : (
      itens
    );
  });
}

function Previa({ secao }: { secao: SecaoRelatorio }) {
  const colunas = secao.colunas.map((c, i) => ({ ...c, i })).filter((c) => !c.soExcel);
  const escondidas = secao.colunas.length - colunas.length;
  const faltam = secao.linhas.length - LINHAS_NA_PREVIA;
  const notas = [
    faltam > 0 && `Aparecem aqui ${LINHAS_NA_PREVIA} de ${secao.linhas.length} linhas; o arquivo traz todas.`,
    escondidas > 0 && `O Excel traz mais ${escondidas} colunas.`,
  ].filter(Boolean);
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-xl">{secao.titulo}</h2>
      {secao.linhas.length === 0 ? (
        <p className="rounded-lg bg-white px-5 py-6 text-tinta-suave ring-1 ring-linha">Nenhum registro com esses filtros.</p>
      ) : (
        <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
          <table className="tabela">
            <thead>
              <tr>
                {colunas.map((c) => (
                  <th key={c.i} scope="col" className={alinhaDireita(c.formato) ? "text-right!" : undefined}>
                    {tituloNaTela(c.titulo, c.formato)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {secao.linhas.slice(0, LINHAS_NA_PREVIA).map((linha, n) => (
                <tr key={n}>
                  {colunas.map((c) => (
                    <td
                      key={c.i}
                      className={c.formato === "texto" ? "min-w-28" : `whitespace-nowrap ${alinhaDireita(c.formato) ? "text-right" : ""}`}
                    >
                      {escreverCelula(linha[c.i], c.formato)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {notas.length > 0 && <p className="mt-2 text-tinta-suave">{notas.join(" ")}</p>}
    </section>
  );
}
