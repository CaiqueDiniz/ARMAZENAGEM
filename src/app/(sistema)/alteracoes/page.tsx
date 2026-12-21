import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { Paginas } from "@/componentes/paginas";
import { exigirPermissao } from "@/lib/acesso/atual";
import { consultar } from "@/lib/auditoria";
import { armazenamento } from "@/lib/dados";
import { escreverDataHora } from "@/lib/datas";

export const metadata: Metadata = { title: "Histórico de alterações" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PaginaAlteracoes({ searchParams }: Props) {
  await exigirPermissao("auditoria.ver");
  const parametros = await searchParams;
  const ler = (nome: string) => {
    const valor = parametros[nome];
    return typeof valor === "string" && valor ? valor : undefined;
  };
  const filtro = { entidade: ler("cadastro"), usuarioId: ler("pessoa"), de: ler("de"), ate: ler("ate") };
  const filtrando = Object.values(filtro).some(Boolean);
  const r = await consultar(armazenamento, { ...filtro, pagina: Number(ler("pagina")) || 1 });

  const enderecoDa = (pagina: number) => {
    const q = new URLSearchParams();
    if (filtro.entidade) q.set("cadastro", filtro.entidade);
    if (filtro.usuarioId) q.set("pessoa", filtro.usuarioId);
    if (filtro.de) q.set("de", filtro.de);
    if (filtro.ate) q.set("ate", filtro.ate);
    q.set("pagina", String(pagina));
    return `/alteracoes?${q}`;
  };

  return (
    <>
      <Cabecalho
        titulo="Histórico de alterações"
        descricao="Quem mudou o quê, com o valor anterior e o novo. Este registro não pode ser editado nem apagado pelo sistema."
      />

      <Form action="/alteracoes" key={JSON.stringify(filtro)} className="mb-5 flex flex-wrap items-end gap-4">
        <label className="w-full sm:w-56">
          <span className="mb-1.5 block font-medium">Cadastro</span>
          <select name="cadastro" defaultValue={filtro.entidade ?? ""} className="entrada">
            <option value="">Todos</option>
            {r.entidades.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </label>
        <label className="w-full sm:w-56">
          <span className="mb-1.5 block font-medium">Pessoa</span>
          <select name="pessoa" defaultValue={filtro.usuarioId ?? ""} className="entrada">
            <option value="">Todas</option>
            {r.autores.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1.5 block font-medium">De</span>
          <input type="date" name="de" defaultValue={filtro.de} className="entrada" />
        </label>
        <label>
          <span className="mb-1.5 block font-medium">Até</span>
          <input type="date" name="ate" defaultValue={filtro.ate} className="entrada" />
        </label>
        <button className="botao botao-principal">Filtrar</button>
        {filtrando && (
          <Link href="/alteracoes" className="botao botao-secundario">
            Limpar
          </Link>
        )}
      </Form>

      <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Quando</th>
              <th scope="col">Pessoa</th>
              <th scope="col">Ação</th>
              <th scope="col">O que mudou</th>
            </tr>
          </thead>
          <tbody>
            {r.entradas.map((e) => (
              <tr key={e.id} className="*:align-top!">
                <td className="whitespace-nowrap">{escreverDataHora(e.criadoEm)}</td>
                <td className="font-medium">{e.usuarioNome}</td>
                <td className="min-w-56">
                  {e.acao} <span className="font-medium">{e.registroNome}</span>
                  <span className="block text-sm text-tinta-suave">{e.entidade}</span>
                </td>
                <td className="min-w-72">
                  <ul className="space-y-0.5">
                    {e.mudancas.map((m) => (
                      <li key={m.campo}>
                        <span className="text-tinta-suave">{m.campo}: </span>
                        {e.acao === "criou" ? (
                          m.depois
                        ) : (
                          <>
                            de <span className="font-medium">{m.antes || "vazio"}</span> para{" "}
                            <span className="font-medium">{m.depois || "vazio"}</span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
            {r.entradas.length === 0 && (
              <tr>
                <td colSpan={4} className="py-10! text-center text-tinta-suave">
                  {filtrando ? "Nenhuma alteração com esses filtros." : "Nenhuma alteração registrada ainda."}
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
