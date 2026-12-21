"use client";

import { OctagonPause } from "lucide-react";
import { useState } from "react";
import { GavetaFormulario } from "@/componentes/acoes";
import { TextoLongo } from "@/componentes/controles";
import { Campo } from "@/componentes/formulario";
import { acaoCorrigirParada, acaoEncerrarParada, acaoRegistrarParada } from "./acoes";

export type Opcao = { valor: string; rotulo: string };
export type GrupoOpcoes = { rotulo: string; opcoes: Opcao[] };

function CampoMotivo({ motivos, inicial = "", erro }: { motivos: Opcao[]; inicial?: string; erro?: string }) {
  return (
    <Campo rotulo="Motivo" erro={erro}>
      {(controle) => (
        <select {...controle} name="motivoId" defaultValue={inicial} className="entrada">
          <option value="" disabled>
            Escolha o motivo
          </option>
          {motivos.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.rotulo}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}

function CampoMomento(props: {
  rotulo: string;
  nome: string;
  erro?: string;
  ajuda?: string;
  inicial?: string;
  opcional?: boolean;
}) {
  return (
    <Campo rotulo={props.rotulo} erro={props.erro} ajuda={props.ajuda} opcional={props.opcional}>
      {(controle) => (
        <input {...controle} type="datetime-local" name={props.nome} defaultValue={props.inicial} className="entrada" />
      )}
    </Campo>
  );
}

/** Com "fixo", o local já está decidido, como no cartão de um tombador. */
export function BotaoParar(props: {
  motivos: Opcao[];
  locais?: GrupoOpcoes[];
  fixo?: Opcao;
  rotulo?: string;
  secundario?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`botao ${props.secundario ? "botao-secundario" : "botao-principal"}`}
        onClick={() => setAberto(true)}
      >
        <OctagonPause size={20} aria-hidden />
        {props.rotulo ?? "Registrar parada"}
      </button>
      {aberto && (
        <GavetaFormulario
          titulo={props.fixo ? `Parada de ${props.fixo.rotulo}` : "Registrar parada"}
          acao={acaoRegistrarParada}
          botao="Registrar parada"
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              {props.fixo ? (
                <input type="hidden" name="local" value={props.fixo.valor} />
              ) : (
                <Campo rotulo="O que parou" erro={erros.local}>
                  {(controle) => (
                    <select {...controle} name="local" defaultValue="" className="entrada">
                      <option value="" disabled>
                        Escolha o equipamento ou setor
                      </option>
                      {props.locais?.map((g) => (
                        <optgroup key={g.rotulo} label={g.rotulo}>
                          {g.opcoes.map((l) => (
                            <option key={l.valor} value={l.valor}>
                              {l.rotulo}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  )}
                </Campo>
              )}
              <CampoMotivo motivos={props.motivos} erro={erros.motivoId} />
              <TextoLongo rotulo="Observação" nome="observacao" opcional erro={erros.observacao} />
              <CampoMomento
                rotulo="Começou em"
                nome="inicio"
                opcional
                erro={erros.inicio}
                ajuda="Deixe vazio se parou agora."
              />
              <CampoMomento
                rotulo="Terminou em"
                nome="fim"
                opcional
                erro={erros.fim}
                ajuda="Preencha só se a parada já acabou."
              />
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}

export function BotaoEncerrar({ id, local, motivo }: { id: string; local: string; motivo: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="botao botao-principal" onClick={() => setAberto(true)}>
        Encerrar parada
      </button>
      {aberto && (
        <GavetaFormulario
          titulo={`Encerrar parada de ${local}`}
          acao={acaoEncerrarParada.bind(null, id)}
          botao="Encerrar parada"
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              <p>
                Motivo: <span className="font-semibold">{motivo}</span>
              </p>
              <TextoLongo rotulo="O que foi feito" nome="observacao" opcional erro={erros.observacao} />
              <CampoMomento
                rotulo="Terminou em"
                nome="fim"
                opcional
                erro={erros.fim}
                ajuda="Deixe vazio se voltou agora."
              />
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}

export function BotaoCorrigir(props: {
  id: string;
  local: string;
  motivoId: string;
  motivos: Opcao[];
  inicio: string;
  fim: string | null;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        className="rounded font-medium text-azul underline underline-offset-4"
        onClick={() => setAberto(true)}
      >
        Corrigir<span className="sr-only"> parada de {props.local}</span>
      </button>
      {aberto && (
        <GavetaFormulario
          titulo={`Corrigir parada de ${props.local}`}
          acao={acaoCorrigirParada.bind(null, props.id)}
          botao="Salvar correção"
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              <CampoMotivo motivos={props.motivos} inicial={props.motivoId} erro={erros.motivoId} />
              <CampoMomento rotulo="Começou em" nome="inicio" inicial={props.inicio} erro={erros.inicio} />
              <CampoMomento
                rotulo="Terminou em"
                nome="fim"
                inicial={props.fim ?? undefined}
                opcional={!props.fim}
                erro={erros.fim}
              />
              <TextoLongo
                rotulo="Motivo da correção"
                nome="justificativa"
                erro={erros.justificativa}
                ajuda="Os valores anteriores ficam no histórico de alterações."
              />
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}
