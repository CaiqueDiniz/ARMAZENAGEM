import { Printer, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Decorrido } from "@/componentes/ao-vivo";
import { Placa } from "@/componentes/placa";
import { Selo } from "@/componentes/selo";
import { exigirUsuario } from "@/lib/acesso/atual";
import { pode } from "@/lib/acesso/permissoes";
import { lerLimites } from "@/lib/cadastros/alertas";
import { listarCadastro } from "@/lib/cadastros/servico";
import { INTERVALOS, minutosEntre, naUnidade, pesoLiquido, STATUS } from "@/lib/cargas/etapas";
import { minutosInterrompidos } from "@/lib/paradas/consulta";
import { CANCELAVEIS } from "@/lib/cargas/servico";
import { armazenamento } from "@/lib/dados";
import type { Checklist, Silo } from "@/lib/dados/tipos";
import { escreverDataHora } from "@/lib/datas";
import { escreverMedida, escreverMinutos, escreverNumero, escreverQuilos } from "@/lib/texto";
import { REGISTROS, type TipoRegistro } from "@/lib/pdf/registros";
import { silosPara } from "../silos";
import { BotaoCancelar, BotaoCorrigir, BotaoOcorrencia } from "./formularios";

export const metadata: Metadata = { title: "Carga" };

export default async function PaginaCarga({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario();
  const { id } = await params;
  const [carga, eventos, limites, silos, paradas] = await Promise.all([
    armazenamento.buscar("cargas", id),
    armazenamento.listar("eventosCarga"),
    lerLimites(armazenamento),
    listarCadastro(armazenamento, "silos") as Promise<unknown> as Promise<Silo[]>,
    armazenamento.listar("paradas"),
  ]);
  if (!carga) notFound();

  const trajetoria = eventos.filter((e) => e.cargaId === id);
  const autoriza = pode(usuario, "excecoes.autorizar");
  const liquido = pesoLiquido(carga);
  const dentro = naUnidade(carga);
  const { inicioDescarga, fimDescarga } = carga.marcos;
  const interrompida = minutosInterrompidos(carga, paradas);
  const quilos = (n: number | null) => (n === null ? "Não informado" : escreverQuilos(n));
  const destino = carga.destinos
    .map((d) => (carga.destinos.length === 1 ? d.siloNome : `${d.siloNome} ${escreverNumero(d.percentual)}%`))
    .join(", ");

  return (
    <>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-5">
        <div className="flex flex-wrap items-center gap-5">
          <Placa placa={carga.placa} grande />
          <div>
            <h1 className="mb-1.5 text-3xl">
              Carga {carga.numero}, {carga.produtoNome.toLowerCase()}
            </h1>
            <Selo cor={STATUS[carga.status].cor}>{STATUS[carga.status].rotulo}</Selo>
            {carga.motivo && <span className="ml-3">{carga.motivo}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {(Object.keys(REGISTROS) as TipoRegistro[])
            .filter((tipo) => REGISTROS[tipo].pronto(carga))
            .map((tipo) => (
              <a key={tipo} href={`/cargas/${id}/imprimir/${tipo}`} target="_blank" className="botao botao-secundario">
                <Printer size={18} aria-hidden />
                {REGISTROS[tipo].titulo}
              </a>
            ))}
          {autoriza && dentro && CANCELAVEIS.includes(carga.status) && <BotaoCancelar id={id} />}
          {autoriza && destino && <BotaoCorrigir id={id} atual={destino} silos={silosPara(carga, silos)} />}
          {pode(usuario, "ocorrencias.registrar") && <BotaoOcorrencia id={id} />}
        </div>
      </div>

      {carga.ocorrencias.length > 0 && (
        <ul className="mb-7 space-y-1.5 rounded-lg bg-ambar-fundo px-5 py-4 text-ambar">
          {carga.ocorrencias.map((o) => (
            <li key={o.em} className="flex items-start gap-2.5">
              <TriangleAlert size={20} className="mt-0.5 flex-none" aria-hidden />
              <span>
                <span className="font-semibold">{o.texto}</span> {o.por}, {escreverDataHora(o.em)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="grid items-start gap-7 xl:grid-cols-[1.15fr_1fr]">
        <Bloco titulo="Trajetória" depois>
          <ol className="px-5 py-5">
            {trajetoria.map((e, i) => (
              <li key={e.id} className="relative flex gap-4 pb-5 last:pb-0">
                {i < trajetoria.length - 1 && <span className="absolute top-3 bottom-0 left-[5px] w-0.5 bg-linha" />}
                <span className="relative mt-1.5 size-3 flex-none rounded-full bg-azul" />
                <div>
                  <p className="font-semibold">{e.titulo}</p>
                  {e.detalhe && <p>{e.detalhe}</p>}
                  <p className="text-sm text-tinta-suave">
                    {escreverDataHora(e.criadoEm)}, {e.usuarioNome}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Bloco>

        <div className="space-y-7">
          <Bloco titulo="Tempos">
            <Dados>
              {INTERVALOS.map((intervalo) => {
                const inicio = carga.marcos[intervalo.inicio];
                const fim = carga.marcos[intervalo.fim];
                const limite = limites[intervalo.limite];
                const minutos = inicio && fim ? minutosEntre(inicio, fim) : null;
                return (
                  <Dado key={intervalo.rotulo} rotulo={intervalo.rotulo}>
                    {minutos !== null ? (
                      <span className={limite !== null && minutos > limite ? "font-semibold text-vermelho" : ""}>
                        {escreverMinutos(minutos)}
                        {limite !== null && minutos > limite && `, acima do limite de ${escreverMinutos(limite)}`}
                      </span>
                    ) : inicio && dentro ? (
                      <>
                        <Decorrido desde={inicio} limite={limite} /> até agora
                      </>
                    ) : (
                      <span className="text-tinta-suave">Sem registro</span>
                    )}
                  </Dado>
                );
              })}
              {interrompida > 0 && <Dado rotulo="Descarga interrompida">{escreverMinutos(interrompida)}</Dado>}
              {interrompida > 0 && inicioDescarga && fimDescarga && (
                <Dado rotulo="Descarga efetiva">
                  {escreverMinutos(Math.max(0, minutosEntre(inicioDescarga, fimDescarga) - interrompida))}
                </Dado>
              )}
            </Dados>
          </Bloco>

          <Bloco titulo="Dados da carga">
            <Dados>
              <Dado rotulo="Ticket">{carga.ticket ?? "Não informado"}</Dado>
              <Dado rotulo="Transportadora">{carga.transportadora ?? "Não informada"}</Dado>
              <Dado rotulo="Motorista">{carga.motorista ?? "Não informado"}</Dado>
              <Dado rotulo="Peso bruto">{quilos(carga.pesoBruto)}</Dado>
              <Dado rotulo="Tara">{quilos(carga.tara)}</Dado>
              <Dado rotulo="Peso líquido">{quilos(liquido)}</Dado>
              <Dado rotulo="Tombador">{carga.tombadorNome ?? "Não definido"}</Dado>
              <Dado rotulo="Destino">
                {carga.destinos.length === 0 && "Não definido"}
                {carga.destinos.map((d) => (
                  <span key={d.siloId} className="block">
                    {d.siloNome}
                    {carga.destinos.length > 1 && `, ${escreverNumero(d.percentual)}%`}
                    {carga.destinos.length > 1 &&
                      liquido !== null &&
                      `, ${escreverQuilos(Math.round((liquido * d.percentual) / 100))}`}
                  </span>
                ))}
              </Dado>
            </Dados>
          </Bloco>

          {carga.classificacao && (
            <Bloco titulo="Classificação">
              <Dados>
                {carga.classificacao.itens.map((i) => (
                  <Dado key={i.nome} rotulo={i.nome}>
                    <span className={i.foraDoPadrao ? "font-semibold text-vermelho" : ""}>
                      {escreverMedida(i.valor, i.unidade)}
                    </span>
                    {i.limite !== null && (
                      <span className="text-tinta-suave">
                        {" "}
                        {i.foraDoPadrao ? "acima do" : "dentro do"} limite de {escreverMedida(i.limite, i.unidade)}
                      </span>
                    )}
                  </Dado>
                ))}
                {carga.classificacao.observacao && <Dado rotulo="Observação">{carga.classificacao.observacao}</Dado>}
                <Dado rotulo="Responsável">{carga.classificacao.por}</Dado>
              </Dados>
            </Bloco>
          )}

          {carga.checklists.toReversed().map((c) => (
            <BlocoChecklist key={c.em} checklist={c} />
          ))}
        </div>
      </div>
    </>
  );
}

const RESPOSTAS = { conforme: "Conforme", nao_conforme: "Não conforme" };

function BlocoChecklist({ checklist: c }: { checklist: Checklist }) {
  return (
    <Bloco titulo="Checklist de descarga">
      <p className="flex flex-wrap items-center gap-3 border-b border-linha px-5 py-3">
        <Selo cor={c.aprovado ? "verde" : "ambar"}>{c.aprovado ? "Aprovado" : "Com pendência"}</Selo>
        <span className="text-tinta-suave">
          {c.tombador}, {escreverDataHora(c.em)}, {c.por}
        </span>
      </p>
      <Dados>
        {c.respostas.map((r) => (
          <Dado key={r.pergunta} rotulo={r.pergunta}>
            <span className={r.resposta === "nao_conforme" ? "font-semibold text-vermelho" : ""}>
              {r.resposta ? RESPOSTAS[r.resposta] : "Sem resposta"}
            </span>
            {r.observacao && <span className="block">{r.observacao}</span>}
          </Dado>
        ))}
      </Dados>
    </Bloco>
  );
}

/** "depois" manda o bloco para o fim nas telas em que tudo fica em uma coluna. */
function Bloco({ titulo, depois, children }: { titulo: string; depois?: boolean; children: ReactNode }) {
  return (
    <section className={depois ? "max-xl:order-last" : undefined}>
      <h2 className="mb-3 text-xl">{titulo}</h2>
      <div className="rounded-lg bg-white ring-1 ring-linha">{children}</div>
    </section>
  );
}

const Dados = ({ children }: { children: ReactNode }) => <dl className="divide-y divide-linha">{children}</dl>;

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-4 px-5 py-2.5">
      <dt className="text-tinta-suave">{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  );
}
