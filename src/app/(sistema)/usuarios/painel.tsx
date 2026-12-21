"use client";

import { KeyRound, Pencil, UserPlus } from "lucide-react";
import { useCallback, useState } from "react";
import { useAvisar } from "@/componentes/aviso";
import { Cabecalho } from "@/componentes/cabecalho";
import { Campo, ErroGeral, useFormulario } from "@/componentes/formulario";
import { CorpoGaveta, Gaveta, RodapeGaveta } from "@/componentes/gaveta";
import { Selo } from "@/componentes/selo";
import { NOMES_PERFIS, PERFIS } from "@/lib/acesso/permissoes";
import type { Perfil } from "@/lib/dados/tipos";
import { acaoRedefinirSenha, acaoSalvarUsuario } from "./acoes";

type Linha = {
  id: string;
  nome: string;
  login: string;
  perfis: Perfil[];
  ativo: boolean;
  senhaProvisoria: boolean;
  ultimoAcesso: string | null;
};

type Aberta = { tela: "novo" } | { tela: "editar" | "senha"; usuario: Linha };

export function PainelUsuarios({ usuarios, idAtual }: { usuarios: Linha[]; idAtual: string }) {
  const [aberta, setAberta] = useState<Aberta | null>(null);
  const avisar = useAvisar();
  const fechar = useCallback(() => setAberta(null), []);
  const aoSalvar = (mensagem: string) => {
    fechar();
    avisar(mensagem);
  };
  const acao = "inline-flex min-h-11 items-center gap-2 rounded-md px-3 font-medium text-azul hover:bg-ceu";

  return (
    <>
      <Cabecalho titulo="Usuários" descricao="Quem entra no sistema e o que cada pessoa pode fazer.">
        <button type="button" className="botao botao-principal" onClick={() => setAberta({ tela: "novo" })}>
          <UserPlus size={20} aria-hidden />
          Novo usuário
        </button>
      </Cabecalho>

      <div className="relative overflow-x-auto rounded-lg bg-white ring-1 ring-linha">
        <table className="tabela">
          <thead>
            <tr>
              <th scope="col">Nome</th>
              <th scope="col">Usuário</th>
              <th scope="col">Perfis</th>
              <th scope="col">Último acesso</th>
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id} className={u.ativo ? "" : "text-tinta-suave"}>
                <td className="min-w-44">
                  <span className="font-medium">{u.nome}</span>
                  {!u.ativo && (
                    <span className="ml-2.5">
                      <Selo cor="neutro">Inativo</Selo>
                    </span>
                  )}
                </td>
                <td>{u.login}</td>
                <td>
                  <span className="flex flex-wrap gap-1.5">
                    {u.perfis.map((p) => (
                      <Selo key={p} cor="azul">
                        {PERFIS[p].rotulo}
                      </Selo>
                    ))}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {u.ultimoAcesso ?? "Nunca entrou"}
                  {u.ativo && u.senhaProvisoria && (
                    <span className="block text-sm text-tinta-suave">Senha provisória</span>
                  )}
                </td>
                <td className="w-0 py-1.5! whitespace-nowrap">
                  <button type="button" className={acao} onClick={() => setAberta({ tela: "editar", usuario: u })}>
                    <Pencil size={16} aria-hidden />
                    Editar<span className="sr-only"> {u.nome}</span>
                  </button>
                  {u.id !== idAtual && u.ativo && (
                    <button type="button" className={acao} onClick={() => setAberta({ tela: "senha", usuario: u })}>
                      <KeyRound size={16} aria-hidden />
                      Nova senha<span className="sr-only"> para {u.nome}</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {aberta?.tela === "novo" && <FormularioUsuario usuario={null} aoFechar={fechar} aoSalvar={aoSalvar} />}
      {aberta?.tela === "editar" && (
        <FormularioUsuario
          usuario={aberta.usuario}
          proprio={aberta.usuario.id === idAtual}
          aoFechar={fechar}
          aoSalvar={aoSalvar}
        />
      )}
      {aberta?.tela === "senha" && <FormularioSenha usuario={aberta.usuario} aoFechar={fechar} aoSalvar={aoSalvar} />}
    </>
  );
}

type Saida = { aoFechar: () => void; aoSalvar: (mensagem: string) => void };

function SenhaProvisoria({ erro }: { erro?: string }) {
  return (
    <Campo
      rotulo="Senha provisória"
      erro={erro}
      ajuda="Pelo menos 8 caracteres. A pessoa escolhe outra quando entrar."
    >
      {(controle) => <input {...controle} name="senha" type="password" autoComplete="new-password" className="entrada" />}
    </Campo>
  );
}

function Rodape({ enviando, aoFechar }: { enviando: boolean; aoFechar: () => void }) {
  return (
    <RodapeGaveta>
      <button type="button" className="botao botao-secundario" onClick={aoFechar}>
        Cancelar
      </button>
      <button className="botao botao-principal" disabled={enviando}>
        {enviando ? "Salvando..." : "Salvar"}
      </button>
    </RodapeGaveta>
  );
}

function FormularioUsuario({
  usuario,
  proprio,
  aoFechar,
  aoSalvar,
}: Saida & { usuario: Linha | null; proprio?: boolean }) {
  const form = useFormulario(acaoSalvarUsuario.bind(null, usuario?.id ?? null), aoSalvar);
  return (
    <Gaveta titulo={usuario ? `Editar ${usuario.nome}` : "Novo usuário"} aoFechar={aoFechar}>
      <form onSubmit={form.onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <CorpoGaveta>
          <ErroGeral>{form.mensagemDeErro}</ErroGeral>
          <Campo rotulo="Nome completo" erro={form.erros.nome}>
            {(controle) => (
              <input {...controle} name="nome" defaultValue={usuario?.nome} autoComplete="off" className="entrada" />
            )}
          </Campo>
          <Campo rotulo="Usuário" erro={form.erros.login} ajuda="Usado para entrar. Sem espaços, como ana.souza.">
            {(controle) => (
              <input
                {...controle}
                name="login"
                defaultValue={usuario?.login}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="entrada"
              />
            )}
          </Campo>
          {!usuario && <SenhaProvisoria erro={form.erros.senha} />}
          <fieldset>
            <legend className="mb-1.5 font-medium">Perfis</legend>
            <p className={`mb-3 text-sm ${form.erros.perfis ? "font-medium text-vermelho" : "text-tinta-suave"}`}>
              {form.erros.perfis ?? "Marque todas as funções que a pessoa exerce."}
            </p>
            <div className="space-y-3">
              {NOMES_PERFIS.map((p) => (
                <label key={p} className="flex gap-3">
                  <input
                    type="checkbox"
                    name="perfis"
                    value={p}
                    defaultChecked={usuario?.perfis.includes(p)}
                    className="marcador mt-0.5"
                  />
                  <span>
                    <span className="block font-medium">{PERFIS[p].rotulo}</span>
                    <span className="block text-sm text-tinta-suave">{PERFIS[p].descricao}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {usuario && proprio && <input type="hidden" name="ativo" value="on" />}
          {usuario && !proprio && (
            <div className="border-t border-linha pt-5">
              <label className="flex items-center gap-3 font-medium">
                <input type="checkbox" name="ativo" className="marcador" defaultChecked={usuario.ativo} />
                Ativo
              </label>
              <p className="mt-1.5 text-sm text-tinta-suave">
                Ao desmarcar, a pessoa é desconectada na hora e não consegue mais entrar.
              </p>
            </div>
          )}
        </CorpoGaveta>
        <Rodape enviando={form.enviando} aoFechar={aoFechar} />
      </form>
    </Gaveta>
  );
}

function FormularioSenha({ usuario, aoFechar, aoSalvar }: Saida & { usuario: Linha }) {
  const form = useFormulario(acaoRedefinirSenha.bind(null, usuario.id), aoSalvar);
  return (
    <Gaveta titulo={`Nova senha para ${usuario.nome}`} aoFechar={aoFechar}>
      <form onSubmit={form.onSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <CorpoGaveta>
          <ErroGeral>{form.mensagemDeErro}</ErroGeral>
          <p>A senha atual deixa de funcionar e a pessoa é desconectada de todos os aparelhos.</p>
          <SenhaProvisoria erro={form.erros.senha} />
        </CorpoGaveta>
        <Rodape enviando={form.enviando} aoFechar={aoFechar} />
      </form>
    </Gaveta>
  );
}
