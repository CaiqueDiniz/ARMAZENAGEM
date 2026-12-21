"use client";

import { useState } from "react";
import { GavetaFormulario } from "@/componentes/acoes";
import { Campo } from "@/componentes/formulario";
import { Opcoes, TextoLongo } from "@/componentes/controles";
import { Placa } from "@/componentes/placa";
import type { Carga } from "@/lib/dados/tipos";
import { escreverMedida, lerNumero } from "@/lib/texto";
import { acaoConcluirClassificacao, acaoResolverRetida } from "../cargas/acoes";

type Medicao = { id: string; nome: string; unidade: string; limite: number | null };
type CargaClassificar = Pick<Carga, "id" | "placa" | "produtoNome">;

const LIBERAR = { valor: "liberar", rotulo: "Liberar para o pátio" };
const RETER = { valor: "reter", rotulo: "Reter na classificação" };
const RECUSAR = { valor: "recusar", rotulo: "Recusar a carga" };

export function BotaoConcluir({ carga, medicoes }: { carga: CargaClassificar; medicoes: Medicao[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="botao botao-principal" onClick={() => setAberto(true)}>
        Lançar resultado
      </button>
      {aberto && <FormularioResultado carga={carga} medicoes={medicoes} aoFechar={() => setAberto(false)} />}
    </>
  );
}

function FormularioResultado(props: { carga: CargaClassificar; medicoes: Medicao[]; aoFechar: () => void }) {
  const { carga, medicoes, aoFechar } = props;
  const [valores, setValores] = useState<Record<string, string>>({});
  const [decisao, setDecisao] = useState("");
  const foraDoPadrao = (m: Medicao) => m.limite !== null && (lerNumero(valores[m.id] ?? "") ?? 0) > m.limite;
  const precisaExplicar = decisao === "reter" || decisao === "recusar" || medicoes.some(foraDoPadrao);

  return (
    <GavetaFormulario
      titulo={`Classificação de ${carga.produtoNome.toLowerCase()}`}
      acao={acaoConcluirClassificacao.bind(null, carga.id)}
      botao="Concluir classificação"
      aoFechar={aoFechar}
    >
      {(erros) => (
        <>
          <Placa placa={carga.placa} grande />
          {medicoes.length === 0 && (
            <p className="text-tinta-suave">Este produto não tem itens de classificação cadastrados.</p>
          )}
          {medicoes.map((m) => {
            const fora = foraDoPadrao(m);
            return (
              <Campo
                key={m.id}
                rotulo={`${m.nome} (${m.unidade})`}
                erro={erros[`item-${m.id}`]}
                alerta={fora ? `Fora do padrão. O limite é ${escreverMedida(m.limite!, m.unidade)}.` : undefined}
                ajuda={m.limite === null ? "Sem limite definido." : `Limite ${escreverMedida(m.limite, m.unidade)}.`}
              >
                {(controle) => (
                  <input
                    {...controle}
                    name={`item-${m.id}`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={valores[m.id] ?? ""}
                    onChange={(e) => setValores((v) => ({ ...v, [m.id]: e.target.value }))}
                    className="entrada max-w-40 text-lg"
                  />
                )}
              </Campo>
            );
          })}
          <Opcoes
            titulo="Decisão"
            nome="decisao"
            erro={decisao ? undefined : erros.decisao}
            opcoes={[LIBERAR, RETER, RECUSAR]}
            valor={decisao}
            aoEscolher={setDecisao}
          />
          <TextoLongo
            rotulo={precisaExplicar ? "Motivo" : "Observação"}
            nome="observacao"
            opcional={!precisaExplicar}
            erro={erros.observacao}
          />
        </>
      )}
    </GavetaFormulario>
  );
}

export function BotaoDecidir({ carga }: { carga: Pick<Carga, "id" | "placa" | "motivo"> }) {
  const [aberto, setAberto] = useState(false);
  const [decisao, setDecisao] = useState("");
  return (
    <>
      <button type="button" className="botao botao-secundario" onClick={() => setAberto(true)}>
        Decidir
      </button>
      {aberto && (
        <GavetaFormulario
          titulo="Carga retida"
          acao={acaoResolverRetida.bind(null, carga.id)}
          botao="Salvar decisão"
          aoFechar={() => setAberto(false)}
        >
          {(erros) => (
            <>
              <Placa placa={carga.placa} grande />
              <p>Retida por: {carga.motivo}</p>
              <Opcoes
                titulo="Decisão"
                nome="decisao"
                erro={decisao ? undefined : erros.decisao}
                opcoes={[LIBERAR, RECUSAR]}
                valor={decisao}
                aoEscolher={setDecisao}
              />
              <TextoLongo rotulo="Motivo" nome="motivo" erro={erros.motivo} />
            </>
          )}
        </GavetaFormulario>
      )}
    </>
  );
}
