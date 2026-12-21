"use client";

import { useState, type ReactNode } from "react";
import { GavetaFormulario } from "@/componentes/acoes";
import { Opcoes, TextoLongo } from "@/componentes/controles";
import { Campo, type Acao } from "@/componentes/formulario";
import { Placa } from "@/componentes/placa";
import type { Carga } from "@/lib/dados/tipos";
import { acaoConvocar, acaoDevolverAoPatio, acaoMoverNaFila, acaoRedirecionar } from "../cargas/acoes";

export type TombadorOpcao = {
  id: string;
  nome: string;
  operando: boolean;
  parado: boolean;
  livre: boolean;
  resumo: string;
};
type CargaPatio = Pick<Carga, "id" | "placa" | "produtoNome" | "tombadorId">;

/** Botão que abre um formulário com a placa no topo. */
function BotaoFormulario(props: {
  rotulo: string;
  titulo: string;
  confirmar: string;
  placa: string;
  acao: Acao;
  principal?: boolean;
  children: (erros: Record<string, string>) => ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`botao ${props.principal ? "botao-principal" : "botao-secundario"}`}
        onClick={() => setAberto(true)}
      >
        {props.rotulo}
      </button>
      {aberto && (
        <GavetaFormulario
          titulo={props.titulo}
          acao={props.acao}
          botao={props.confirmar}
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              <Placa placa={props.placa} grande />
              {props.children(erros)}
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}

function EscolhaTombador(props: { tombadores: TombadorOpcao[]; inicial: string; atual?: string | null; erro?: string }) {
  const [valor, setValor] = useState(props.inicial);
  return (
    <Opcoes
      titulo="Tombador"
      nome="tombadorId"
      erro={props.erro}
      valor={valor}
      aoEscolher={setValor}
      opcoes={props.tombadores.map((t) => ({
        valor: t.id,
        rotulo: t.nome,
        ajuda: t.id === props.atual ? "Tombador atual" : t.resumo,
        desativada: !t.operando || t.id === props.atual,
      }))}
    />
  );
}

export function BotaoConvocar(props: { carga: CargaPatio; tombadores: TombadorOpcao[]; naFrente: number }) {
  const { carga, tombadores, naFrente } = props;
  return (
    <BotaoFormulario
      rotulo="Convocar"
      titulo="Convocar caminhão"
      confirmar="Convocar"
      placa={carga.placa}
      acao={acaoConvocar.bind(null, carga.id)}
      principal
    >
      {(erros) => (
        <>
          <EscolhaTombador
            tombadores={tombadores}
            inicial={tombadores.find((t) => t.livre)?.id ?? ""}
            erro={erros.tombadorId}
          />
          {(naFrente > 0 || erros.justificativa) && (
            <TextoLongo
              rotulo="Por que este vai antes?"
              nome="justificativa"
              erro={erros.justificativa}
              ajuda={`${naFrente === 1 ? "Há 1 caminhão" : `Há ${naFrente} caminhões`} de ${carga.produtoNome.toLowerCase()} na frente. A explicação fica no histórico.`}
            />
          )}
        </>
      )}
    </BotaoFormulario>
  );
}

export function BotaoMover({ carga, posicao, total }: { carga: CargaPatio; posicao: number; total: number }) {
  return (
    <BotaoFormulario
      rotulo="Mover"
      titulo="Mudar posição na fila"
      confirmar="Mover"
      placa={carga.placa}
      acao={acaoMoverNaFila.bind(null, carga.id)}
    >
      {(erros) => (
        <>
          <Campo rotulo="Nova posição" erro={erros.posicao} ajuda={`Está na posição ${posicao} de ${total}.`}>
            {(controle) => (
              <input {...controle} name="posicao" inputMode="numeric" autoComplete="off" className="entrada max-w-28" />
            )}
          </Campo>
          <TextoLongo rotulo="Motivo" nome="justificativa" erro={erros.justificativa} />
        </>
      )}
    </BotaoFormulario>
  );
}

export function BotaoRedirecionar({ carga, tombadores }: { carga: CargaPatio; tombadores: TombadorOpcao[] }) {
  return (
    <BotaoFormulario
      rotulo="Trocar tombador"
      titulo="Trocar tombador"
      confirmar="Trocar"
      placa={carga.placa}
      acao={acaoRedirecionar.bind(null, carga.id)}
    >
      {(erros) => (
        <>
          <EscolhaTombador tombadores={tombadores} inicial="" atual={carga.tombadorId} erro={erros.tombadorId} />
          <TextoLongo rotulo="Motivo" nome="justificativa" erro={erros.justificativa} />
        </>
      )}
    </BotaoFormulario>
  );
}

export function BotaoDevolver({ carga }: { carga: CargaPatio }) {
  return (
    <BotaoFormulario
      rotulo="Devolver à fila"
      titulo="Devolver à fila"
      confirmar="Devolver"
      placa={carga.placa}
      acao={acaoDevolverAoPatio.bind(null, carga.id)}
    >
      {(erros) => (
        <>
          <p>O caminhão volta para o início da fila do pátio.</p>
          <TextoLongo rotulo="Motivo" nome="justificativa" erro={erros.justificativa} />
        </>
      )}
    </BotaoFormulario>
  );
}
