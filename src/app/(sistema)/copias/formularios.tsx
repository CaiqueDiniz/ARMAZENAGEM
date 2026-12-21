"use client";

import { useState } from "react";
import { BotaoAcao, GavetaFormulario } from "@/componentes/acoes";
import { Campo } from "@/componentes/formulario";
import { acaoFazerCopia, acaoRestaurarCopia } from "./acoes";

export const BotaoFazerCopia = () => (
  <BotaoAcao acao={acaoFazerCopia} id="">
    Fazer cópia agora
  </BotaoAcao>
);

export function BotaoRestaurar({ nome, data, palavra }: { nome: string; data: string; palavra: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="botao botao-secundario" onClick={() => setAberto(true)}>
        Restaurar
      </button>
      {aberto && (
        <GavetaFormulario
          titulo="Restaurar cópia"
          acao={acaoRestaurarCopia.bind(null, nome)}
          botao="Restaurar cópia"
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              <p>
                O sistema volta a ficar como estava em <span className="font-semibold">{data}</span>. Tudo o que foi
                registrado depois sai das telas: cargas, paradas, cadastros, usuários e senhas.
              </p>
              <p>
                Antes de trocar, o sistema guarda uma cópia dos dados atuais, que aparece nesta lista. Todas as pessoas
                precisarão entrar de novo.
              </p>
              <Campo rotulo={`Digite ${palavra} para confirmar`} erro={erros.confirmacao}>
                {(controle) => (
                  <input {...controle} name="confirmacao" autoComplete="off" autoCapitalize="none" className="entrada" />
                )}
              </Campo>
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}
