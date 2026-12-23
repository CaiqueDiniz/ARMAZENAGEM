import { Download, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { Cabecalho } from "@/componentes/cabecalho";
import { exigirPermissao } from "@/lib/acesso/atual";
import { CONFIRMACAO } from "@/lib/copias";
import { copias } from "@/lib/dados";
import type { OrigemCopia } from "@/lib/dados/tipos";
import { escreverDataHora } from "@/lib/datas";
import { BotaoFazerCopia, BotaoRestaurar } from "./formularios";

export const metadata: Metadata = { title: "Cópias de segurança" };

const ORIGENS: Record<OrigemCopia, string> = {
  automatica: "Automática",
  manual: "Feita por uma pessoa",
  "antes-de-restaurar": "Guardada antes de uma restauração",
};

const tamanho = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;

export default async function PaginaCopias() {
  await exigirPermissao("copias.gerenciar");
  const lista = await copias.listar().catch(() => null);
  const falha = copias.falha() ?? (lista ? null : "a lista de cópias não pôde ser lida");

  return (
    <>
      <Cabecalho
        titulo="Cópias de segurança"
        descricao={`O sistema faz uma cópia sozinho a cada 6 horas com movimento e guarda as ${copias.maximoAutomaticas} últimas. As feitas por uma pessoa nunca são apagadas.`}
      >
        <BotaoFazerCopia />
      </Cabecalho>

      {falha && (
        <div className="mb-6 flex items-start gap-3 rounded-lg bg-vermelho-fundo px-5 py-4 text-vermelho">
          <TriangleAlert size={22} className="mt-0.5 flex-none" aria-hidden />
          <p className="min-w-0 break-words">
            <span className="font-semibold">A última cópia não foi gravada.</span>{" "}
            {copias.pasta && "Confira se a pasta existe e tem espaço. "}Detalhe técnico: {falha}
          </p>
        </div>
      )}

      <div className="mb-6 rounded-lg bg-white px-5 py-4 ring-1 ring-linha">
        {copias.pasta ? (
          <p>
            As cópias ficam em <span className="font-medium break-all">{copias.pasta}</span>, no computador que roda o
            sistema.
          </p>
        ) : (
          <p>As cópias ficam no mesmo banco de dados do sistema.</p>
        )}
        <p className="mt-1 text-tinta-suave">
          {copias.pasta
            ? "Se esse disco estragar, as cópias vão junto. Baixe uma de vez em quando para outro lugar, ou peça para configurar uma pasta de rede."
            : "Se o banco for perdido, as cópias vão junto. Baixe uma por semana e guarde em outro lugar."}{" "}
          O arquivo tem dados de pessoas: guarde em local protegido.
        </p>
      </div>

      <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Origem</th>
              <th scope="col" className="text-right!">
                Tamanho
              </th>
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {(lista ?? []).map((c) => (
              <tr key={c.nome}>
                <td className="font-medium whitespace-nowrap">{escreverDataHora(c.criadaEm)}</td>
                <td>{ORIGENS[c.origem]}</td>
                <td className="text-right whitespace-nowrap">{tamanho(c.tamanho)}</td>
                <td>
                  <div className="flex justify-end gap-2.5">
                    <a href={`/copias/arquivo?nome=${encodeURIComponent(c.nome)}`} className="botao botao-secundario">
                      <Download size={18} aria-hidden />
                      Baixar
                    </a>
                    <BotaoRestaurar nome={c.nome} data={escreverDataHora(c.criadaEm)} palavra={CONFIRMACAO} />
                  </div>
                </td>
              </tr>
            ))}
            {lista?.length === 0 && (
              <tr>
                <td colSpan={4} className="py-10! text-center text-tinta-suave">
                  Nenhuma cópia ainda. A primeira sai junto com o próximo registro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
