"use client";

import { Pencil, Plus, Search } from "lucide-react";
import { Fragment, useCallback, useState } from "react";
import { useAvisar } from "@/componentes/aviso";
import { Cabecalho } from "@/componentes/cabecalho";
import { Selo } from "@/componentes/selo";
import { definicaoDe, type Campo, type TipoCadastro } from "@/lib/cadastros/definicoes";
import { escreverValor, type RegistroCadastro } from "@/lib/cadastros/valores";
import { simplificar } from "@/lib/texto";
import { FormularioCadastro } from "./formulario";

export type ProdutoOpcao = { id: string; nome: string; ativo: boolean };

type Props = {
  tipo: TipoCadastro;
  registros: RegistroCadastro[];
  produtos: ProdutoOpcao[];
  podeEditar: boolean;
};

export function PainelCadastro({ tipo, registros, produtos, podeEditar }: Props) {
  const def = definicaoDe(tipo);
  const [busca, setBusca] = useState("");
  const [verInativos, setVerInativos] = useState(false);
  const [editando, setEditando] = useState<RegistroCadastro | "novo" | null>(null);
  const avisar = useAvisar();
  const fechar = useCallback(() => setEditando(null), []);

  const colunas = def.campos.filter((c) => !c.foraDaTabela);
  const inativos = registros.filter((r) => !r.ativo).length;
  const visiveis = registros.filter(
    (r) => (verInativos || r.ativo) && simplificar(r.nome).includes(simplificar(busca)),
  );
  const grupos = def.porProduto
    ? produtos
        .map((p) => ({ titulo: p.nome, itens: visiveis.filter((r) => r.produtoId === p.id) }))
        .filter((g) => g.itens.length)
    : [{ titulo: null, itens: visiveis }];
  const totalColunas = colunas.length + (podeEditar ? 1 : 0);

  return (
    <>
      <Cabecalho titulo={def.titulo} descricao={def.descricao}>
        {podeEditar && (
          <button type="button" className="botao botao-principal" onClick={() => setEditando("novo")}>
            <Plus size={20} aria-hidden />
            {def.feminino ? "Nova" : "Novo"} {def.singular}
          </button>
        )}
      </Cabecalho>

      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="relative w-full sm:w-72">
          <Search size={18} className="absolute top-3.5 left-3 text-tinta-suave" aria-hidden />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar pelo nome"
            aria-label="Buscar pelo nome"
            className="entrada pl-10"
          />
        </div>
        {inativos > 0 && (
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              className="marcador"
              checked={verInativos}
              onChange={(e) => setVerInativos(e.target.checked)}
            />
            Mostrar inativos ({inativos})
          </label>
        )}
      </div>

      <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
        <table className="tabela">
          <thead>
            <tr>
              {colunas.map((c) => (
                <th key={c.nome} scope="col">
                  {c.rotulo}
                </th>
              ))}
              {podeEditar && (
                <th scope="col">
                  <span className="sr-only">Ações</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {grupos.map((grupo) => (
              <Fragment key={grupo.titulo ?? "todos"}>
                {grupo.titulo && (
                  <tr>
                    <th
                      scope="colgroup"
                      colSpan={totalColunas}
                      className="border-t border-linha bg-ceu text-base! text-marinho!"
                    >
                      {grupo.titulo}
                    </th>
                  </tr>
                )}
                {grupo.itens.map((r) => (
                  <tr key={r.id} className={r.ativo ? "" : "text-tinta-suave"}>
                    {colunas.map((c) => (
                      <td key={c.nome} className={c.nome === "nome" ? "min-w-44 font-medium" : ""}>
                        <Celula campo={c} registro={r} produtos={produtos} />
                        {c.nome === "nome" && !r.ativo && (
                          <span className="ml-2.5">
                            <Selo cor="neutro">Inativo</Selo>
                          </span>
                        )}
                      </td>
                    ))}
                    {podeEditar && (
                      <td className="w-0 py-1.5!">
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 font-medium text-azul hover:bg-ceu"
                          onClick={() => setEditando(r)}
                        >
                          <Pencil size={16} aria-hidden />
                          Editar<span className="sr-only"> {r.nome}</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </Fragment>
            ))}
            {visiveis.length === 0 && (
              <tr>
                <td colSpan={totalColunas} className="py-10! text-center text-tinta-suave">
                  {busca ? `Nada encontrado para "${busca}".` : "Nenhum cadastro ativo aqui ainda."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editando && (
        <FormularioCadastro
          tipo={tipo}
          registro={editando === "novo" ? null : editando}
          produtos={produtos}
          proximaPosicao={Math.max(0, ...registros.map((r) => Number(r.ordem) || 0)) + 1}
          aoFechar={fechar}
          aoSalvar={(mensagem) => {
            fechar();
            avisar(mensagem);
          }}
        />
      )}
    </>
  );
}

function Celula({ campo, registro, produtos }: { campo: Campo; registro: RegistroCadastro; produtos: ProdutoOpcao[] }) {
  const valor = registro[campo.nome];
  const texto = escreverValor(campo, valor, produtos);
  if (campo.nome === "situacao") return <Selo cor={valor === "operando" ? "verde" : "ambar"}>{texto}</Selo>;
  if (!texto) return <span className="text-tinta-suave">Não informado</span>;
  return texto;
}
