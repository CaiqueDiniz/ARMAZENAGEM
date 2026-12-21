"use client";

import { Campo, ErroGeral, useFormulario } from "@/componentes/formulario";
import { CorpoGaveta, Gaveta, RodapeGaveta } from "@/componentes/gaveta";
import { definicaoDe, type Campo as DefinicaoCampo, type TipoCadastro } from "@/lib/cadastros/definicoes";
import type { RegistroCadastro, Valor } from "@/lib/cadastros/valores";
import { acaoSalvarCadastro } from "../acoes";
import type { ProdutoOpcao } from "./painel";

type Props = {
  tipo: TipoCadastro;
  registro: RegistroCadastro | null;
  produtos: ProdutoOpcao[];
  proximaPosicao: number;
  aoFechar: () => void;
  aoSalvar: (mensagem: string) => void;
};

/** Valor como a pessoa digitaria: vírgula decimal e sem separador de milhar. */
function paraEditar(valor: Valor | undefined): string {
  if (valor === null || valor === undefined) return "";
  return typeof valor === "number" ? String(valor).replace(".", ",") : String(valor);
}

export function FormularioCadastro({ tipo, registro, produtos, proximaPosicao, aoFechar, aoSalvar }: Props) {
  const def = definicaoDe(tipo);
  const form = useFormulario(acaoSalvarCadastro.bind(null, tipo, registro?.id ?? null), aoSalvar);
  const artigo = def.feminino ? "Nova" : "Novo";

  return (
    <Gaveta titulo={registro ? `Editar ${registro.nome}` : `${artigo} ${def.singular}`} aoFechar={aoFechar}>
      <form onSubmit={form.onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <CorpoGaveta>
          <ErroGeral>{form.mensagemDeErro}</ErroGeral>
          {def.campos.map((campo) => {
            const inicial = registro ? registro[campo.nome] : campo.nome === "ordem" ? proximaPosicao : undefined;
            if (campo.tipo === "simNao") {
              return (
                <label key={campo.nome} className="flex items-center gap-3 font-medium">
                  <input
                    type="checkbox"
                    name={campo.nome}
                    className="marcador"
                    defaultChecked={registro ? Boolean(inicial) : true}
                  />
                  {campo.rotulo}
                </label>
              );
            }
            const rotulo = campo.tipo === "numero" && campo.unidade ? `${campo.rotulo} (${campo.unidade})` : campo.rotulo;
            return (
              <Campo
                key={campo.nome}
                rotulo={rotulo}
                ajuda={campo.ajuda}
                erro={form.erros[campo.nome]}
                opcional={campo.opcional && campo.tipo !== "produto"}
              >
                {(controle) => (
                  <Controle campo={campo} inicial={inicial} produtos={produtos} {...controle} name={campo.nome} />
                )}
              </Campo>
            );
          })}
          {registro && (
            <div className="border-t border-linha pt-5">
              <label className="flex items-center gap-3 font-medium">
                <input type="checkbox" name="ativo" className="marcador" defaultChecked={registro.ativo} />
                Ativo
              </label>
              <p className="mt-1.5 text-sm text-tinta-suave">
                Desmarque para tirar das opções de uso. O histórico continua guardado.
              </p>
            </div>
          )}
        </CorpoGaveta>
        <RodapeGaveta>
          <button type="button" className="botao botao-secundario" onClick={aoFechar}>
            Cancelar
          </button>
          <button className="botao botao-principal" disabled={form.enviando}>
            {form.enviando ? "Salvando..." : "Salvar"}
          </button>
        </RodapeGaveta>
      </form>
    </Gaveta>
  );
}

type ControleProps = {
  campo: Exclude<DefinicaoCampo, { tipo: "simNao" }>;
  inicial: Valor | undefined;
  produtos: ProdutoOpcao[];
  id: string;
  name: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

function Controle({ campo, inicial, produtos, ...atributos }: ControleProps) {
  const comum = { ...atributos, className: "entrada", defaultValue: paraEditar(inicial) };
  switch (campo.tipo) {
    case "opcao":
      return (
        <select {...comum} defaultValue={comum.defaultValue || campo.opcoes[0].valor}>
          {campo.opcoes.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </select>
      );
    case "produto":
      return (
        <select {...comum}>
          <option value="">{campo.vazio ?? "Escolha o produto"}</option>
          {produtos
            .filter((p) => p.ativo || p.id === inicial)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
        </select>
      );
    case "hora":
      return <input {...comum} type="time" />;
    case "numero":
      return <input {...comum} inputMode={campo.inteiro ? "numeric" : "decimal"} autoComplete="off" />;
    case "texto":
      return (
        <input
          {...comum}
          maxLength={campo.limite}
          autoComplete="off"
          placeholder={campo.exemplo && `Ex.: ${campo.exemplo}`}
        />
      );
  }
}
