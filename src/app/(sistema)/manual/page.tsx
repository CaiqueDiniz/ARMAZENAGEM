import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/componentes/cabecalho";
import { exigirUsuario } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { BotaoImprimir } from "./botao-imprimir";
import { CAPITULOS, type Capitulo } from "./conteudo";

export const metadata: Metadata = { title: "Manual" };

export default async function PaginaManual() {
  const usuario = await exigirUsuario();
  const meu = (c: Capitulo) => !c.permissao || pode(usuario, c.permissao);
  const meus = CAPITULOS.filter(meu);
  const outros = CAPITULOS.filter((c) => !meu(c));

  return (
    <>
      <Cabecalho titulo="Manual" descricao="Como usar cada tela. O que é do seu perfil vem primeiro.">
        <BotaoImprimir />
      </Cabecalho>

      <div className="grid items-start gap-x-12 gap-y-7 xl:grid-cols-[15rem_minmax(0,1fr)] print:block">
        <nav aria-label="Assuntos do manual" className="xl:sticky xl:top-9 print:hidden">
          <Indice capitulos={meus} />
          {outros.length > 0 && (
            <>
              <p className="mt-5 mb-1.5 text-tinta-suave">Outros perfis</p>
              <Indice capitulos={outros} />
            </>
          )}
        </nav>
        <div className="max-w-3xl space-y-10">
          {[...meus, ...outros].map((c) => (
            <section key={c.id} id={c.id} className="scroll-mt-24 lg:scroll-mt-9">
              <h2 className="text-2xl">
                {c.href && meu(c) ? (
                  <Link href={c.href} className="rounded text-azul underline underline-offset-4">
                    {c.titulo}
                  </Link>
                ) : (
                  c.titulo
                )}
              </h2>
              <p className="mt-1 text-lg">{c.resumo}</p>
              <ol className="mt-4 list-decimal space-y-2 pl-6 marker:font-semibold marker:text-azul">
                {c.passos.map((p) => (
                  <li key={p} className="pl-1">
                    {p}
                  </li>
                ))}
              </ol>
              {c.duvidas && (
                <dl className="mt-5 space-y-3 rounded-lg bg-white px-5 py-4 ring-1 ring-linha">
                  {c.duvidas.map(([pergunta, resposta]) => (
                    <div key={pergunta} className="break-inside-avoid">
                      <dt className="font-semibold">{pergunta}</dt>
                      <dd>{resposta}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}

const Indice = ({ capitulos }: { capitulos: Capitulo[] }) => (
  <ul className="flex flex-wrap gap-x-5 xl:flex-col">
    {capitulos.map((c) => (
      <li key={c.id}>
        <a href={`#${c.id}`} className="block rounded py-1.5 font-medium text-azul hover:underline">
          {c.titulo}
        </a>
      </li>
    ))}
  </ul>
);
