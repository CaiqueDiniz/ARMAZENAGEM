import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AoVivo, Relogio } from "@/componentes/ao-vivo";
import { FluxoRecebimento } from "@/componentes/fluxo-recebimento";
import logoBunge from "@/componentes/logo-bunge-branco.png";
import { exigirUsuario } from "@/lib/acesso/atual";
import { situacaoDasTelas } from "@/lib/alertas";
import { CONSULTA_MS } from "@/lib/ambiente";
import { listarCadastro } from "@/lib/cadastros/servico";
import { cargasNaUnidade } from "@/lib/cargas/consulta";
import { montarFluxo, posicoesNoFluxo } from "@/lib/cargas/fluxo";
import { armazenamento } from "@/lib/dados";
import type { Silo, Tombador } from "@/lib/dados/tipos";
import { FUSO } from "@/lib/datas";
import { ocorrenciasDoPainel } from "@/lib/painel";
import { paradasAbertas } from "@/lib/paradas/consulta";
import { AlertasDaTv } from "./alertas";
import { Conexao, DataAtual, Quadro } from "./cabecalho";
import { PatioDaTv } from "./patio";
import { SilosDaTv } from "./silos";
import { BotaoTelaCheia } from "./tela-cheia";
import { TombadoresDaTv } from "./tombadores";
import "./painel.css";

export const metadata: Metadata = { title: "Painel" };

/** Tela para as TVs da unidade: só mostra, e cabe inteira sem rolagem. */
export default async function PaginaPainel() {
  await exigirUsuario();
  const [{ versao, alertas, turno }, cargas, tombadores, silos, produtos, paradas] = await Promise.all([
    situacaoDasTelas(),
    cargasNaUnidade(armazenamento),
    listarCadastro(armazenamento, "tombadores") as Promise<unknown> as Promise<Tombador[]>,
    listarCadastro(armazenamento, "silos") as Promise<unknown> as Promise<Silo[]>,
    armazenamento.listar("produtos"),
    paradasAbertas(armazenamento),
  ]);
  const noFluxo = cargas.map((c) => c.carga);

  return (
    <div className="painel-tv sobre-azul">
      <AoVivo versao={versao} agora={new Date().getTime()} consultaMs={CONSULTA_MS}>
        <Quadro>
          <header className="tv-cabecalho">
            <Image src={logoBunge} alt="Bunge" loading="eager" unoptimized className="tv-logo" />
            <h1>Central de monitoramento operacional</h1>
            <div className="tv-controles">
              <Link href="/" className="tv-controle">
                Voltar ao sistema
              </Link>
              <BotaoTelaCheia />
            </div>
            <div className="tv-situacao">
              <Conexao fuso={FUSO} />
              {turno && (
                <div>
                  <p className="font-semibold">{turno.nome}</p>
                  <p className="tv-suave">
                    {turno.inicio} às {turno.fim}
                  </p>
                </div>
              )}
              <div className="tv-relogio">
                <p className="tv-suave">
                  <DataAtual fuso={FUSO} />
                </p>
                <p className="tv-hora">
                  <Relogio fuso={FUSO} />
                </p>
              </div>
            </div>
          </header>

          <main className="tv-conteudo">
            <div className="tv-fluxo">
              <FluxoRecebimento etapas={montarFluxo(noFluxo, () => false)} posicoes={posicoesNoFluxo(noFluxo)} semTitulo />
            </div>
            <TombadoresDaTv tombadores={tombadores.filter((t) => t.ativo)} cargas={cargas} paradas={paradas} />
            <PatioDaTv cargas={cargas} />
            <SilosDaTv
              silos={silos.filter((s) => s.ativo)}
              produtos={new Map(produtos.map((p) => [p.id, p.nome]))}
              paradas={paradas}
            />
            <AlertasDaTv total={alertas.length} ocorrencias={ocorrenciasDoPainel(alertas, paradas)} />
          </main>
        </Quadro>
      </AoVivo>
    </div>
  );
}
