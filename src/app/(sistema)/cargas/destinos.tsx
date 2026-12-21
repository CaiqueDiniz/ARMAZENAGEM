"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Campo } from "@/componentes/formulario";
import { escreverNumero, lerNumero } from "@/lib/texto";

export type SiloOpcao = { id: string; nome: string };
type Linha = { chave: number; silo: string; percentual: string };

/** Um silo ou a divisão entre vários. Com um só, o percentual nem aparece. */
export function CamposDestino({ silos, erros }: { silos: SiloOpcao[]; erros: Record<string, string> }) {
  const [linhas, setLinhas] = useState<Linha[]>([{ chave: 0, silo: "", percentual: "" }]);
  const dividido = linhas.length > 1;
  const soma = linhas.reduce((s, l) => s + (lerNumero(l.percentual) ?? 0), 0);
  const mudar = (chave: number, campos: Partial<Linha>) =>
    setLinhas((atuais) => atuais.map((l) => (l.chave === chave ? { ...l, ...campos } : l)));

  return (
    <div className="space-y-4">
      {silos.length === 0 && (
        <p className="font-medium text-vermelho">Nenhum silo em operação recebe este produto. Confira os cadastros.</p>
      )}
      {linhas.map((linha, i) => (
        <div key={linha.chave} className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <Campo rotulo={dividido ? `Destino ${i + 1}` : "Silo de destino"} erro={erros[`silo-${i}`]}>
              {(controle) => (
                <select
                  {...controle}
                  name={`silo-${i}`}
                  value={linha.silo}
                  onChange={(e) => mudar(linha.chave, { silo: e.target.value })}
                  className="entrada text-lg"
                >
                  <option value="" disabled>
                    Escolha o silo
                  </option>
                  {silos.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          </div>
          {dividido && (
            <>
              <div className="w-24">
                <Campo rotulo="Parte (%)" erro={erros[`percentual-${i}`]}>
                  {(controle) => (
                    <input
                      {...controle}
                      name={`percentual-${i}`}
                      value={linha.percentual}
                      onChange={(e) => mudar(linha.chave, { percentual: e.target.value })}
                      inputMode="decimal"
                      autoComplete="off"
                      className="entrada text-lg"
                    />
                  )}
                </Campo>
              </div>
              <button
                type="button"
                aria-label={`Tirar o silo ${i + 1}`}
                onClick={() => setLinhas((atuais) => atuais.filter((l) => l.chave !== linha.chave))}
                className="mt-7.5 rounded-md p-3 text-tinta-suave hover:bg-ceu"
              >
                <Trash2 size={20} aria-hidden />
              </button>
            </>
          )}
        </div>
      ))}
      {dividido && (
        <p className={`font-medium ${Math.abs(soma - 100) < 0.001 ? "text-verde" : "text-tinta-suave"}`}>
          Soma: {escreverNumero(soma)}% de 100%
        </p>
      )}
      {erros.destinos && <p className="font-medium text-vermelho">{erros.destinos}</p>}
      {linhas.length < silos.length && (
        <button
          type="button"
          className="botao botao-secundario"
          onClick={() =>
            setLinhas((atuais) => [...atuais, { chave: atuais[atuais.length - 1].chave + 1, silo: "", percentual: "" }])
          }
        >
          <Plus size={18} aria-hidden />
          Dividir com outro silo
        </button>
      )}
    </div>
  );
}
