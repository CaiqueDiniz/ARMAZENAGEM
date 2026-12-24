"use client";

import { WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { escreverMinutos } from "@/lib/texto";

const DESTAQUE_MS = 2 * 60000;
const Agora = createContext(0);
const SemConexao = createContext(false);
const Confirmado = createContext(0);

/** Hora da unidade em milissegundos, acertada pelo servidor. Anda a cada dez segundos. */
export const useAgora = () => useContext(Agora);

/** Verdadeiro quando as últimas perguntas ao servidor falharam. */
export const useSemConexao = () => useContext(SemConexao);

/** Minuto em que o servidor confirmou pela última vez que a tela está em dia. */
export const useConfirmado = () => useContext(Confirmado);

const minutoDe = (ms: number) => ms - (ms % 60000);

type Props = { versao: string; agora: number; consultaMs: number; children: ReactNode };

/**
 * Mantém as telas atualizadas: pergunta ao servidor se algo foi gravado e, se
 * foi, recarrega os dados sem perder o que a pessoa está digitando. Também
 * fornece a hora do servidor, porque o relógio do aparelho pode estar errado.
 */
export function AoVivo({ versao, agora, consultaMs, children }: Props) {
  const router = useRouter();
  const conhecida = useRef(versao);
  const [hora, setHora] = useState(agora);
  const [semConexao, setSemConexao] = useState(false);
  const [confirmado, setConfirmado] = useState(minutoDe(agora));
  const diferenca = useRef(0);

  useEffect(() => {
    conhecida.current = versao;
  }, [versao]);

  useEffect(() => {
    diferenca.current = agora - Date.now();
  }, [agora]);

  // Separado do acerto acima: se recomeçasse a cada atualização, a hora pararia quando há muitas seguidas.
  useEffect(() => {
    const relogio = setInterval(() => setHora(Date.now() + diferenca.current), 10000);
    return () => clearInterval(relogio);
  }, []);

  useEffect(() => {
    let falhas = 0;
    let ocupado = false;

    async function consultar() {
      if (document.hidden || ocupado) return;
      ocupado = true;
      try {
        const resposta = await fetch("/api/versao", { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (resposta.status === 401) return router.refresh();
        if (!resposta.ok) throw new Error(`Resposta ${resposta.status}`);
        const { versao: atual } = (await resposta.json()) as { versao: string };
        if (atual !== conhecida.current) {
          conhecida.current = atual;
          router.refresh();
        }
        falhas = 0;
        setSemConexao(false);
        setConfirmado(minutoDe(Date.now() + diferenca.current));
      } catch {
        falhas += 1;
        if (falhas >= 2) setSemConexao(true);
      } finally {
        ocupado = false;
      }
    }

    const relogio = setInterval(consultar, consultaMs);
    document.addEventListener("visibilitychange", consultar);
    return () => {
      clearInterval(relogio);
      document.removeEventListener("visibilitychange", consultar);
    };
  }, [router, consultaMs]);

  return (
    <Agora value={hora}>
      <div role="status" data-sem-conexao={semConexao || undefined}>
        {semConexao && (
          <p className="mb-5 flex items-center gap-3 rounded-md bg-ambar-fundo px-4 py-3 font-medium text-ambar">
            <WifiOff size={20} aria-hidden />
            Sem conexão com o sistema. O que aparece aqui pode estar desatualizado.
          </p>
        )}
      </div>
      <SemConexao value={semConexao}>
        <Confirmado value={confirmado}>{children}</Confirmado>
      </SemConexao>
    </Agora>
  );
}

/** Hora da unidade, acertada pelo servidor. */
export function Relogio({ fuso }: { fuso: string }) {
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit" });
  return <time>{hora.format(useContext(Agora))}</time>;
}

/** Destaca o que aconteceu há pouco, como um caminhão que acabou de ser chamado. */
export function Recente({ desde, children }: { desde: string; children: ReactNode }) {
  const recente = useContext(Agora) - Date.parse(desde) < DESTAQUE_MS;
  return (
    <div data-recente={recente || undefined} className="group">
      {children}
    </div>
  );
}

/** Há quanto tempo algo começou. Destaca quando passa do limite, em minutos. */
export function Decorrido({ desde, limite = null }: { desde: string; limite?: number | null }) {
  const minutos = Math.max(0, Math.floor((useContext(Agora) - Date.parse(desde)) / 60000));
  const atrasado = limite !== null && minutos > limite;
  return (
    <span className={`whitespace-nowrap ${atrasado ? "rounded bg-vermelho-fundo px-1.5 py-0.5 font-semibold text-vermelho" : ""}`}>
      {escreverMinutos(minutos)}
      {atrasado && <span className="sr-only"> (acima do limite de {escreverMinutos(limite)})</span>}
    </span>
  );
}
