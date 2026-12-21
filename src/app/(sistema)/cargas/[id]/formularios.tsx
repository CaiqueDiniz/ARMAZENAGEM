"use client";

import { useState, type ReactNode } from "react";
import { GavetaFormulario } from "@/componentes/acoes";
import { TextoLongo } from "@/componentes/controles";
import type { Acao } from "@/componentes/formulario";
import { acaoCancelarCarga, acaoCorrigirDestino, acaoRegistrarOcorrencia } from "../acoes";
import { CamposDestino, type SiloOpcao } from "../destinos";

function BotaoGaveta(props: {
  rotulo: string;
  confirmar: string;
  acao: Acao;
  children: (erros: Record<string, string>) => ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="botao botao-secundario" onClick={() => setAberto(true)}>
        {props.rotulo}
      </button>
      {aberto && (
        <GavetaFormulario
          titulo={props.rotulo}
          acao={props.acao}
          botao={props.confirmar}
          aoFechar={() => setAberto(false)}
        >
          {props.children}
        </GavetaFormulario>
      )}
    </>
  );
}

export const BotaoOcorrencia = ({ id }: { id: string }) => (
  <BotaoGaveta rotulo="Registrar ocorrência" confirmar="Registrar" acao={acaoRegistrarOcorrencia.bind(null, id)}>
    {(erros) => (
      <TextoLongo
        rotulo="O que aconteceu?"
        nome="texto"
        erro={erros.texto}
        ajuda="A carga continua na etapa em que está, com um aviso visível para todos."
      />
    )}
  </BotaoGaveta>
);

export const BotaoCorrigir = ({ id, atual, silos }: { id: string; atual: string; silos: SiloOpcao[] }) => (
  <BotaoGaveta rotulo="Corrigir destino" confirmar="Corrigir destino" acao={acaoCorrigirDestino.bind(null, id)}>
    {(erros) => (
      <>
        <p>
          Destino registrado: <span className="font-semibold">{atual}</span>. Ele continua no histórico da carga.
        </p>
        <CamposDestino silos={silos} erros={erros} />
        <TextoLongo rotulo="Motivo da correção" nome="justificativa" erro={erros.justificativa} />
      </>
    )}
  </BotaoGaveta>
);

export const BotaoCancelar = ({ id }: { id: string }) => (
  <BotaoGaveta rotulo="Cancelar carga" confirmar="Cancelar esta carga" acao={acaoCancelarCarga.bind(null, id)}>
    {(erros) => (
      <>
        <p>A carga sai das filas e não pode ser retomada. Para voltar, será preciso registrar uma nova entrada.</p>
        <TextoLongo rotulo="Motivo" nome="motivo" erro={erros.motivo} />
      </>
    )}
  </BotaoGaveta>
);
