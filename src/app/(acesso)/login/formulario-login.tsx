"use client";

import { ArrowRight, CircleAlert, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Campo, useFormulario } from "@/componentes/formulario";
import { acaoEntrar } from "../acoes";

type Falta = { login?: string; senha?: string };

export function FormularioLogin() {
  const form = useFormulario(acaoEntrar);
  const [falta, setFalta] = useState<Falta>({});
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const [ajudaAberta, setAjudaAberta] = useState(false);
  const idAjuda = useId();

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);
    // Campo vazio não vai ao servidor: contaria como senha errada.
    const novaFalta: Falta = {
      login: String(dados.get("login")).trim() ? undefined : "Informe o seu usuário.",
      senha: dados.get("senha") ? undefined : "Informe a sua senha.",
    };
    setFalta(novaFalta);
    const primeiro = novaFalta.login ? "login" : novaFalta.senha ? "senha" : null;
    if (primeiro) return formulario.querySelector<HTMLInputElement>(`[name="${primeiro}"]`)?.focus();
    // Com a senha à mostra, o navegador poderia guardá-la como texto comum.
    setSenhaVisivel(false);
    form.onSubmit(evento);
  }

  const limpar = (campo: keyof Falta) => () => falta[campo] && setFalta({ ...falta, [campo]: undefined });
  const incompleto = Boolean(falta.login || falta.senha);

  return (
    <form method="post" onSubmit={aoEnviar} aria-busy={form.enviando} className="acesso-campos" noValidate>
      {form.mensagemDeErro && !form.enviando && !incompleto && (
        <p role="alert" className="acesso-erro">
          <CircleAlert size={20} strokeWidth={1.75} aria-hidden />
          {form.mensagemDeErro}
        </p>
      )}

      <Campo rotulo="Usuário" erro={falta.login}>
        {(controle) => (
          <div className="acesso-entrada">
            <UserRound size={20} strokeWidth={1.75} aria-hidden />
            <input
              {...controle}
              name="login"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              onInput={limpar("login")}
            />
          </div>
        )}
      </Campo>

      <div>
        <Campo rotulo="Senha" erro={falta.senha}>
          {(controle) => (
            <div className="acesso-entrada">
              <LockKeyhole size={20} strokeWidth={1.75} aria-hidden />
              <input
                {...controle}
                name="senha"
                type={senhaVisivel ? "text" : "password"}
                autoComplete="current-password"
                autoCapitalize="none"
                spellCheck={false}
                onInput={limpar("senha")}
              />
              <button
                type="button"
                onClick={() => setSenhaVisivel(!senhaVisivel)}
                aria-label={senhaVisivel ? "Ocultar senha" : "Mostrar senha"}
              >
                {senhaVisivel ? <EyeOff size={20} strokeWidth={1.75} /> : <Eye size={20} strokeWidth={1.75} />}
              </button>
            </div>
          )}
        </Campo>
        <div className="acesso-esqueci">
          <button
            type="button"
            onClick={() => setAjudaAberta(!ajudaAberta)}
            aria-expanded={ajudaAberta}
            aria-controls={idAjuda}
          >
            Esqueceu a senha?
          </button>
          <p id={idAjuda} hidden={!ajudaAberta}>
            Peça uma nova ao administrador da unidade.
          </p>
        </div>
      </div>

      <button className="acesso-enviar" aria-disabled={form.enviando}>
        {form.enviando ? (
          <>
            <span className="acesso-girando" aria-hidden />
            Acessando...
          </>
        ) : (
          <>
            Acessar sistema
            <ArrowRight size={20} strokeWidth={2} aria-hidden />
          </>
        )}
      </button>
    </form>
  );
}
