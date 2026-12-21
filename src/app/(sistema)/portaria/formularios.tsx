"use client";

import { LogIn } from "lucide-react";
import { useState } from "react";
import { BotaoAcao, GavetaFormulario } from "@/componentes/acoes";
import { Campo } from "@/componentes/formulario";
import { Placa } from "@/componentes/placa";
import type { Carga } from "@/lib/dados/tipos";
import { escreverQuilos, lerNumero, lerPlaca } from "@/lib/texto";
import { acaoBuscarVeiculo, acaoRegistrarEntrada, acaoRegistrarSaida } from "../cargas/acoes";

export function BotaoEntrada({ produtos }: { produtos: { id: string; nome: string }[] }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="botao botao-principal" onClick={() => setAberto(true)}>
        <LogIn size={20} aria-hidden />
        Registrar entrada
      </button>
      {aberto && <FormularioEntrada produtos={produtos} aoFechar={() => setAberto(false)} />}
    </>
  );
}

function FormularioEntrada({ produtos, aoFechar }: { produtos: { id: string; nome: string }[]; aoFechar: () => void }) {
  const [pessoas, setPessoas] = useState({ transportadora: "", motorista: "" });
  const [conhecido, setConhecido] = useState(false);

  async function aoDigitarPlaca(texto: string) {
    setConhecido(false);
    if (!lerPlaca(texto)) return;
    const veiculo = await acaoBuscarVeiculo(texto);
    if (!veiculo) return;
    setConhecido(true);
    // Não troca o que a pessoa já tiver digitado.
    setPessoas((p) => ({
      transportadora: p.transportadora || veiculo.transportadora || "",
      motorista: p.motorista || veiculo.motorista || "",
    }));
  }

  return (
    <GavetaFormulario titulo="Registrar entrada" acao={acaoRegistrarEntrada} botao="Registrar entrada" aoFechar={aoFechar}>
      {(erros) => (
        <>
          <Campo
            rotulo="Placa"
            erro={erros.placa}
            ajuda={conhecido ? "Este caminhão já veio antes. Confira a transportadora e o motorista." : undefined}
          >
            {(controle) => (
              <input
                {...controle}
                name="placa"
                maxLength={8}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="ABC1D23"
                onChange={(e) => aoDigitarPlaca(e.target.value)}
                className="entrada font-estreita text-2xl font-semibold uppercase placeholder:font-medium placeholder:opacity-40"
              />
            )}
          </Campo>
          <Campo rotulo="Produto" erro={erros.produtoId}>
            {(controle) => (
              <select {...controle} name="produtoId" defaultValue="" className="entrada">
                <option value="" disabled>
                  Escolha o produto
                </option>
                {produtos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            )}
          </Campo>
          <Campo rotulo="Ticket" opcional erro={erros.ticket} ajuda="Número do documento da carga, se houver.">
            {(controle) => <input {...controle} name="ticket" autoComplete="off" className="entrada" />}
          </Campo>
          <Campo rotulo="Transportadora" opcional erro={erros.transportadora}>
            {(controle) => (
              <input
                {...controle}
                name="transportadora"
                autoComplete="off"
                value={pessoas.transportadora}
                onChange={(e) => setPessoas((p) => ({ ...p, transportadora: e.target.value }))}
                className="entrada"
              />
            )}
          </Campo>
          <Campo rotulo="Motorista" opcional erro={erros.motorista}>
            {(controle) => (
              <input
                {...controle}
                name="motorista"
                autoComplete="off"
                value={pessoas.motorista}
                onChange={(e) => setPessoas((p) => ({ ...p, motorista: e.target.value }))}
                className="entrada"
              />
            )}
          </Campo>
          <Campo rotulo="Peso bruto (kg)" opcional erro={erros.pesoBruto} ajuda="Também pode ser informado na saída.">
            {(controle) => (
              <input {...controle} name="pesoBruto" inputMode="numeric" autoComplete="off" className="entrada" />
            )}
          </Campo>
        </>
      )}
    </GavetaFormulario>
  );
}

type CargaSaida = Pick<Carga, "id" | "placa" | "status" | "pesoBruto">;

export function BotaoSaida({ carga }: { carga: CargaSaida }) {
  const [aberto, setAberto] = useState(false);
  if (carga.status === "recusada") {
    return (
      <BotaoAcao acao={acaoRegistrarSaida} id={carga.id}>
        Registrar saída
      </BotaoAcao>
    );
  }
  return (
    <>
      <button type="button" className="botao botao-principal" onClick={() => setAberto(true)}>
        Registrar saída
      </button>
      {aberto && <FormularioSaida carga={carga} aoFechar={() => setAberto(false)} />}
    </>
  );
}

function FormularioSaida({ carga, aoFechar }: { carga: CargaSaida; aoFechar: () => void }) {
  const [bruto, setBruto] = useState("");
  const [tara, setTara] = useState("");
  const pesoBruto = carga.pesoBruto ?? lerNumero(bruto);
  const pesoTara = lerNumero(tara);
  const liquido = pesoBruto && pesoTara && pesoTara < pesoBruto ? pesoBruto - pesoTara : null;

  return (
    <GavetaFormulario
      titulo="Registrar saída"
      acao={acaoRegistrarSaida.bind(null, carga.id)}
      botao="Registrar saída"
      aoFechar={aoFechar}
    >
      {(erros) => (
        <>
          <Placa placa={carga.placa} grande />
          {carga.pesoBruto !== null ? (
            <p>
              Peso bruto: <span className="font-semibold">{escreverQuilos(carga.pesoBruto)}</span>
            </p>
          ) : (
            <Campo rotulo="Peso bruto (kg)" opcional erro={erros.pesoBruto} ajuda="Não foi informado na entrada.">
              {(controle) => (
                <input
                  {...controle}
                  name="pesoBruto"
                  inputMode="numeric"
                  autoComplete="off"
                  value={bruto}
                  onChange={(e) => setBruto(e.target.value)}
                  className="entrada"
                />
              )}
            </Campo>
          )}
          <Campo rotulo="Tara (kg)" opcional erro={erros.tara} ajuda="Peso do caminhão vazio.">
            {(controle) => (
              <input
                {...controle}
                name="tara"
                inputMode="numeric"
                autoComplete="off"
                value={tara}
                onChange={(e) => setTara(e.target.value)}
                className="entrada"
              />
            )}
          </Campo>
          <p className="rounded-md bg-ceu px-4 py-3">
            Peso líquido:{" "}
            <span className="font-semibold">{liquido ? escreverQuilos(liquido) : "precisa do bruto e da tara"}</span>
          </p>
        </>
      )}
    </GavetaFormulario>
  );
}
