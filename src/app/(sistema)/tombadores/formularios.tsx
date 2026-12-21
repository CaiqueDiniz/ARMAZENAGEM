"use client";

import { useState } from "react";
import { GavetaFormulario } from "@/componentes/acoes";
import { Opcoes, TextoLongo } from "@/componentes/controles";
import { Placa } from "@/componentes/placa";
import type { Carga } from "@/lib/dados/tipos";
import { acaoFinalizarDescarga, acaoSalvarChecklist } from "../cargas/acoes";
import { CamposDestino, type SiloOpcao } from "../cargas/destinos";

export type { SiloOpcao };
export type Pergunta = { id: string; nome: string; obrigatorio: boolean };
type CargaTombador = Pick<Carga, "id" | "placa">;

export function BotaoChecklist(props: { carga: CargaTombador; perguntas: Pergunta[]; refazer: boolean }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="botao botao-principal" onClick={() => setAberto(true)}>
        {props.refazer ? "Refazer checklist" : "Fazer checklist"}
      </button>
      {aberto && (
        <GavetaFormulario
          titulo="Checklist de descarga"
          acao={acaoSalvarChecklist.bind(null, props.carga.id)}
          botao="Salvar checklist"
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              <Placa placa={props.carga.placa} grande />
              {props.perguntas.length === 0 && <p>Nenhuma pergunta cadastrada. Salve para continuar.</p>}
              {props.perguntas.map((p) => (
                <ItemChecklist key={p.id} pergunta={p} erros={erros} />
              ))}
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}

function ItemChecklist({ pergunta, erros }: { pergunta: Pergunta; erros: Record<string, string> }) {
  const [resposta, setResposta] = useState("");
  return (
    <div className="space-y-3 border-t border-linha pt-5">
      <Opcoes
        titulo={pergunta.obrigatorio ? pergunta.nome : `${pergunta.nome} (opcional)`}
        nome={`resposta-${pergunta.id}`}
        erro={resposta ? undefined : erros[`resposta-${pergunta.id}`]}
        valor={resposta}
        aoEscolher={setResposta}
        lado
        opcoes={[
          { valor: "conforme", rotulo: "Conforme" },
          { valor: "nao_conforme", rotulo: "Não conforme" },
        ]}
      />
      {resposta === "nao_conforme" && (
        <TextoLongo
          rotulo="Qual é o problema?"
          nome={`observacao-${pergunta.id}`}
          erro={erros[`observacao-${pergunta.id}`]}
        />
      )}
    </div>
  );
}

export function BotaoFinalizar({ carga, silos }: { carga: CargaTombador; silos: SiloOpcao[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="botao botao-principal" onClick={() => setAberto(true)}>
        Finalizar descarga
      </button>
      {aberto && (
        <GavetaFormulario
          titulo="Finalizar descarga"
          acao={acaoFinalizarDescarga.bind(null, carga.id)}
          botao="Finalizar descarga"
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              <Placa placa={carga.placa} grande />
              <p>Informe o silo que realmente recebeu o produto.</p>
              <CamposDestino silos={silos} erros={erros} />
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}
