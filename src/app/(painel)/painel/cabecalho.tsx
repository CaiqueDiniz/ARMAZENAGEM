"use client";

import type { ReactNode } from "react";
import { useAgora, useConfirmado, useSemConexao } from "@/componentes/ao-vivo";

/** A data vira sozinha à meia-noite, mesmo sem nada gravado. */
export function DataAtual({ fuso }: { fuso: string }) {
  const data = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, weekday: "long", day: "numeric", month: "long" });
  return <span className="inline-block first-letter:uppercase">{data.format(useAgora())}</span>;
}

export function Conexao({ fuso }: { fuso: string }) {
  const semConexao = useSemConexao();
  const confirmado = useConfirmado();
  const antigo = useAgora() - confirmado > 12 * 3600000;
  const hora = new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso,
    ...(antigo && { day: "2-digit", month: "2-digit" }),
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div>
      <p className={`flex items-center gap-2 font-semibold ${semConexao ? "text-ambar" : ""}`}>
        <span className={`size-2.5 flex-none rounded-full ${semConexao ? "bg-ambar-vivo" : "bg-verde-vivo"}`} aria-hidden />
        {semConexao ? "Sem conexão" : "Conectado"}
      </p>
      <p className="tv-suave">
        {semConexao ? "Dados de" : "Atualizado às"} {hora.format(confirmado)}
      </p>
    </div>
  );
}

const DESVIOS = [[0, 0], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/**
 * Muda o painel de lugar em poucos pixels a cada três minutos, para o desenho
 * não ficar marcado na TV. Usa o relógio que a tela já tem.
 */
export function Quadro({ children }: { children: ReactNode }) {
  const [x, y] = DESVIOS[Math.floor(useAgora() / 180000) % DESVIOS.length];
  return (
    <div className="tv-quadro" style={{ translate: `${x * 0.25}rem ${y * 0.25}rem` }}>
      {children}
    </div>
  );
}
