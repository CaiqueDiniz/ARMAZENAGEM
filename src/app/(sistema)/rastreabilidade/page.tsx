import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { Paginas } from "@/componentes/paginas";
import { Placa } from "@/componentes/placa";
import { exigirPermissao } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { listarCadastro } from "@/lib/cadastros/servico";
import { consultarRecebimentos } from "@/lib/cargas/rastreabilidade";
import { armazenamento } from "@/lib/dados";
import { diaDaUnidade, escreverDataHora } from "@/lib/datas";
import { enderecoCom, leitorDe, lerPeriodo, type Parametros } from "@/lib/parametros";
import { escreverNumero, escreverQuilos, escreverToneladas } from "@/lib/texto";

export const metadata: Metadata = { title: "Rastreabilidade" };

type Props = { searchParams: Promise<Parametros> };

export default async function PaginaRastreabilidade({ searchParams }: Props) {
  const usuario = await exigirPermissao("rastreabilidade.ver");
  const parametros = await searchParams;
  const ler = leitorDe(parametros);
  const hoje = diaDaUnidade(new Date());
  const filtro = {
    ...lerPeriodo(ler),
    silo: ler("silo"),
    produto: ler("produto"),
    tombador: ler("tombador"),
    placa: ler("placa"),
  };
  const [r, silos, produtos, tombadores] = await Promise.all([
    consultarRecebimentos(armazenamento, filtro, Number(ler("pagina")) || 1),
    listarCadastro(armazenamento, "silos"),
    listarCadastro(armazenamento, "produtos"),
    listarCadastro(armazenamento, "tombadores"),
  ]);
  const silo = silos.find((s) => s.id === filtro.silo);

  const endereco = (mudanca: Record<string, string>) => enderecoCom("/rastreabilidade", { ...filtro, ...mudanca });
  const maior = Math.max(1, ...r.porSilo.map((s) => s.kg));

  return (
    <>
      <Cabecalho titulo="Rastreabilidade" descricao="O que cada silo recebeu, de qual caminhão e por qual tombador.">
        {pode(usuario, "relatorios.ver") && (
          <Link href={enderecoCom("/relatorios", { tipo: "recebimentos", ...filtro })} className="botao botao-secundario">
            <FileText size={18} aria-hidden />
            PDF ou Excel
          </Link>
        )}
      </Cabecalho>

      <Form action="/rastreabilidade" key={JSON.stringify(filtro)} className="mb-6 flex flex-wrap items-end gap-4">
        <Escolha rotulo="Silo ou armazém" nome="silo" valor={filtro.silo} opcoes={silos} />
        <label>
          <span className="mb-1.5 block font-medium">Descarga de</span>
          <input type="date" name="de" defaultValue={filtro.de} max={hoje} className="entrada" />
        </label>
        <label>
          <span className="mb-1.5 block font-medium">Até</span>
          <input type="date" name="ate" defaultValue={filtro.ate} max={hoje} className="entrada" />
        </label>
        <Escolha rotulo="Produto" nome="produto" valor={filtro.produto} opcoes={produtos} />
        <Escolha rotulo="Tombador" nome="tombador" valor={filtro.tombador} opcoes={tombadores} />
        <label className="w-full sm:w-36">
          <span className="mb-1.5 block font-medium">Placa</span>
          <input type="search" name="placa" defaultValue={filtro.placa} className="entrada uppercase" />
        </label>
        <button className="botao botao-principal">Filtrar</button>
        {Object.keys(parametros).length > 0 && (
          <Link href="/rastreabilidade" className="botao botao-secundario">
            Limpar
          </Link>
        )}
      </Form>

      {r.cargas === 0 ? (
        <p className="rounded-lg bg-white px-5 py-6 text-tinta-suave ring-1 ring-linha">
          Nenhuma descarga com esses filtros no período.
        </p>
      ) : (
        <>
          <p className="mb-5 text-lg">
            {silo ? `${silo.nome} recebeu ` : "Os silos receberam "}
            <span className="font-semibold">
              {escreverToneladas(r.kg)} em {r.cargas === 1 ? "1 carga" : `${r.cargas} cargas`}
            </span>
            .{r.semPeso > 0 && ` Fora da soma: ${r.semPeso === 1 ? "1 carga" : `${r.semPeso} cargas`} sem peso líquido.`}
          </p>

          {!silo && (
            <div className="relative mb-7 overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Silo ou armazém</th>
                    <th scope="col" className="w-1/2">
                      Recebido
                    </th>
                    <th scope="col" className="text-right!">
                      Cargas
                    </th>
                    <th scope="col" className="text-right!">
                      Sem peso
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {r.porSilo.map((s) => (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap">
                        <Link href={endereco({ silo: s.id })} className="rounded font-medium text-azul underline underline-offset-4">
                          {s.nome}
                        </Link>
                      </td>
                      <td>
                        <span className="block whitespace-nowrap">{escreverToneladas(s.kg)}</span>
                        <span
                          aria-hidden
                          className="mt-1 block h-2 rounded-r bg-azul"
                          style={{ width: `max(2px, ${(s.kg / maior) * 100}%)` }}
                        />
                      </td>
                      <td className="text-right">{s.cargas}</td>
                      <td className="text-right">{s.semPeso || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Placa</th>
                  <th scope="col">Carga</th>
                  <th scope="col">Produto</th>
                  <th scope="col">Tombador</th>
                  <th scope="col">Fim da descarga</th>
                  <th scope="col">Destino</th>
                  <th scope="col" className="text-right!">
                    Peso recebido
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.recebimentos.map(({ carga, siloId, siloNome, percentual, kg }) => (
                  <tr key={carga.id + siloId}>
                    <td>
                      <Link
                        href={`/cargas/${carga.id}`}
                        className="inline-block rounded"
                        aria-label={`Abrir carga ${carga.numero}, ${carga.placa}`}
                      >
                        <Placa placa={carga.placa} />
                      </Link>
                    </td>
                    <td>{carga.numero}</td>
                    <td>{carga.produtoNome}</td>
                    <td className="whitespace-nowrap">{carga.tombadorNome}</td>
                    <td className="whitespace-nowrap">{escreverDataHora(carga.marcos.fimDescarga!)}</td>
                    <td className="whitespace-nowrap">
                      {siloNome}
                      {percentual < 100 && `, ${escreverNumero(percentual)}%`}
                    </td>
                    <td className="text-right whitespace-nowrap">{kg === null ? "Sem peso" : escreverQuilos(kg)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginas pagina={r.pagina} paginas={r.paginas} enderecoDa={(p) => endereco({ pagina: String(p) })} />
        </>
      )}
    </>
  );
}

function Escolha(props: { rotulo: string; nome: string; valor?: string; opcoes: { id: string; nome: string }[] }) {
  return (
    <label className="w-full sm:w-48">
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
