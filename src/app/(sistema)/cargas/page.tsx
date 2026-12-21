import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { Paginas } from "@/componentes/paginas";
import { Placa } from "@/componentes/placa";
import { Selo } from "@/componentes/selo";
import { exigirUsuario } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { consultarCargas } from "@/lib/cargas/consulta";
import { LISTA_STATUS, STATUS } from "@/lib/cargas/etapas";
import { armazenamento } from "@/lib/dados";
import { escreverDataHora } from "@/lib/datas";
import { enderecoCom, leitorDe, type Parametros } from "@/lib/parametros";

export const metadata: Metadata = { title: "Cargas" };

type Props = { searchParams: Promise<Parametros> };

export default async function PaginaCargas({ searchParams }: Props) {
  const usuario = await exigirUsuario();
  const ler = leitorDe(await searchParams);
  const filtro = { busca: ler("busca"), status: ler("status"), de: ler("de"), ate: ler("ate") };
  const filtrando = Object.values(filtro).some(Boolean);
  const r = await consultarCargas(armazenamento, { ...filtro, pagina: Number(ler("pagina")) || 1 });

  const enderecoDa = (pagina: number) => enderecoCom("/cargas", { ...filtro, pagina: String(pagina) });

  return (
    <>
      <Cabecalho titulo="Cargas" descricao="Todas as cargas, da mais nova para a mais antiga. Abra uma para ver a trajetória.">
        {pode(usuario, "relatorios.ver") && (
          <Link
            href={enderecoCom("/relatorios", { tipo: "cargas", status: filtro.status, de: filtro.de, ate: filtro.ate })}
            className="botao botao-secundario"
          >
            <FileText size={18} aria-hidden />
            PDF ou Excel
          </Link>
        )}
      </Cabecalho>

      <Form action="/cargas" key={JSON.stringify(filtro)} className="mb-5 flex flex-wrap items-end gap-4">
        <label className="w-full sm:w-72">
          <span className="mb-1.5 block font-medium">Buscar</span>
          <input
            type="search"
            name="busca"
            defaultValue={filtro.busca}
            placeholder="Placa, carga, ticket ou motorista"
            className="entrada"
          />
        </label>
        <label className="w-full sm:w-64">
          <span className="mb-1.5 block font-medium">Situação</span>
          <select name="status" defaultValue={filtro.status ?? ""} className="entrada">
            <option value="">Todas</option>
            {LISTA_STATUS.map((s) => (
              <option key={s} value={s}>
                {STATUS[s].rotulo}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1.5 block font-medium">Entrada de</span>
          <input type="date" name="de" defaultValue={filtro.de} className="entrada" />
        </label>
        <label>
          <span className="mb-1.5 block font-medium">Até</span>
          <input type="date" name="ate" defaultValue={filtro.ate} className="entrada" />
        </label>
        <button className="botao botao-principal">Buscar</button>
        {filtrando && (
          <Link href="/cargas" className="botao botao-secundario">
            Limpar
          </Link>
        )}
      </Form>

      <p className="mb-3 text-tinta-suave">{r.total === 1 ? "1 carga" : `${r.total} cargas`}</p>
      <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Placa</th>
              <th scope="col">Carga</th>
              <th scope="col">Produto</th>
              <th scope="col">Situação</th>
              <th scope="col">Entrada e saída</th>
              <th scope="col">Destino</th>
            </tr>
          </thead>
          <tbody>
            {r.cargas.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/cargas/${c.id}`} className="inline-block rounded" aria-label={`Abrir carga ${c.numero}, ${c.placa}`}>
                    <Placa placa={c.placa} />
                  </Link>
                </td>
                <td>
                  {c.numero}
                  {c.ticket && <span className="block text-sm whitespace-nowrap text-tinta-suave">Ticket {c.ticket}</span>}
                </td>
                <td>{c.produtoNome}</td>
                <td>
                  <Selo cor={STATUS[c.status].cor}>{STATUS[c.status].rotulo}</Selo>
                  {c.ocorrencias.length > 0 && (
                    <span className="block text-sm font-medium text-ambar">Com ocorrência</span>
                  )}
                </td>
                <td className="whitespace-nowrap">
                  {escreverDataHora(c.marcos.entrada)}
                  {c.marcos.saida && (
                    <span className="block text-sm text-tinta-suave">Saiu {escreverDataHora(c.marcos.saida)}</span>
                  )}
                </td>
                <td>{c.destinos.map((d) => d.siloNome).join(", ")}</td>
              </tr>
            ))}
            {r.cargas.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10! text-center text-tinta-suave">
                  {filtrando ? "Nenhuma carga com esses filtros." : "Nenhuma carga registrada. A primeira entra pela Portaria."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Paginas pagina={r.pagina} paginas={r.paginas} enderecoDa={enderecoDa} />
    </>
  );
}
