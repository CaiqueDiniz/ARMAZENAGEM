import Link from "next/link";
import type { Parada, Silo, Situacao, Tombador } from "@/lib/dados/tipos";
import { escreverNumero } from "@/lib/texto";
import { em } from "@/lib/cargas/consulta";
import { paradaAbertaEm } from "@/lib/paradas/consulta";
import { Decorrido } from "./ao-vivo";
import type { CargaNaTela } from "./lista-cargas";
import { Placa } from "./placa";
import { Selo } from "./selo";

function SeloSituacao({ situacao }: { situacao: Situacao }) {
  return situacao === "operando" ? <Selo cor="verde">Operando</Selo> : <Selo cor="ambar">Em manutenção</Selo>;
}

const traco = (situacao: Situacao) => (situacao === "operando" ? "text-marinho" : "text-contorno");

/** O caminhão só aparece quando há um no tombador, e só fica erguido durante a descarga. */
export function DesenhoTombador({ situacao, caminhao }: { situacao: Situacao; caminhao: "nenhum" | "parado" | "erguido" }) {
  return (
    <svg viewBox="0 0 120 76" className={`h-19 w-30 flex-none ${traco(situacao)}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M4 70H116" />
      <g className="plataforma" style={{ transform: caminhao === "erguido" ? "rotate(22deg)" : undefined }}>
        <path d="M14 66H104" strokeWidth="4" />
        {caminhao !== "nenhum" && (
          <>
            <path d="M40 34H102V58H40z" fill="var(--color-ceu)" />
            <path d="M36 58H18V46l6-11h12z" fill="var(--color-white)" />
          </>
        )}
      </g>
      {caminhao === "erguido" && <path d="M42 70l7-21" strokeWidth="4" />}
    </svg>
  );
}

function DesenhoLocal({ silo }: { silo: Silo }) {
  const armazem = silo.local !== "silo";
  const largura = armazem ? 150 : 84;
  const topo = armazem ? 62 : 36;
  return (
    <svg viewBox={`0 0 ${largura} 132`} className={`h-33 ${traco(silo.situacao)}`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" aria-hidden="true">
      <path d={`M3 ${topo}L${largura / 2} ${armazem ? 24 : 6}L${largura - 3} ${topo}z`} fill="var(--color-white)" />
      <path d={`M3 ${topo}H${largura - 3}V130H3z`} fill="var(--color-ceu)" />
      {[0.2, 0.4, 0.6, 0.8].map((f) => (
        <path key={f} d={`M3 ${topo + (130 - topo) * f}H${largura - 3}`} strokeWidth="1" opacity=".5" />
      ))}
    </svg>
  );
}

function AvisoParada({ parada }: { parada: Parada }) {
  return (
    <div className="max-w-64">
      <Selo cor="ambar">
        Parado há <Decorrido desde={parada.inicio} />
      </Selo>
      <p className="mt-1 text-sm">{parada.motivoNome}</p>
    </div>
  );
}

const SituacaoSilo = ({ silo, parada }: { silo: Silo; parada: Parada | undefined }) =>
  parada ? <AvisoParada parada={parada} /> : <SeloSituacao situacao={silo.situacao} />;

/** Os equipamentos, na ordem em que o grão passa por eles, com o que está acontecendo em cada um. */
export function MapaUnidade(props: {
  tombadores: Tombador[];
  silos: Silo[];
  produtos: Map<string, string>;
  cargas: CargaNaTela[];
  paradas: Parada[];
  /** Para onde o silo leva, para quem pode consultar o que ele recebeu. */
  hrefSilo?: (id: string) => string;
}) {
  const { tombadores, silos, produtos, cargas, paradas, hrefSilo } = props;
  return (
    <div className="grid rounded-lg bg-white ring-1 ring-linha xl:grid-cols-[minmax(17rem,1fr)_2.4fr]">
      <section className="p-6 max-xl:border-b xl:border-r border-linha">
        <h2 className="mb-5 text-xl">Tombadores</h2>
        {tombadores.length === 0 && <p className="text-tinta-suave">Nenhum tombador ativo.</p>}
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
          {tombadores.map((t) => {
            const dele = cargas.filter((c) => c.carga.tombadorId === t.id);
            const parada = paradaAbertaEm(paradas, t.id);
            const descarga = em(dele, "em_descarga").at(0);
            const atual = descarga ?? em(dele, "no_tombador").at(0);
            const chegando = em(dele, "convocado", "encaminhado", "no_tombador").filter((c) => c !== atual).length;
            return (
              <li key={t.id} className="flex items-center gap-5">
                <DesenhoTombador situacao={t.situacao} caminhao={descarga ? "erguido" : atual ? "parado" : "nenhum"} />
                <div>
                  <p className="text-lg font-semibold">{t.nome}</p>
                  {atual?.espera ? (
                    <div className="mt-1">
                      <Placa placa={atual.carga.placa} />
                      <p>
                        {descarga ? "Descarregando há " : "Esperando há "}
                        <Decorrido {...atual.espera} />
                      </p>
                    </div>
                  ) : (
                    t.situacao === "operando" && !parada && <p>Livre</p>
                  )}
                  {parada && <AvisoParada parada={parada} />}
                  {chegando > 0 && <p className="text-sm text-tinta-suave">{chegando} a caminho ou na fila</p>}
                  {t.situacao !== "operando" && <SeloSituacao situacao={t.situacao} />}
                  {t.observacao && <p className="mt-1 text-sm text-tinta-suave">{t.observacao}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="p-6">
        <h2 className="mb-5 text-xl">Silos e armazéns</h2>
        {silos.length === 0 && <p className="text-tinta-suave">Nenhum local de armazenagem ativo.</p>}
        <ul className="flex flex-wrap items-end gap-x-9 gap-y-8">
          {silos.map((s) => (
            <li key={s.id}>
              <DesenhoLocal silo={s} />
              <p className="mt-3 text-lg font-semibold">
                {hrefSilo ? (
                  <Link href={hrefSilo(s.id)} className="rounded underline-offset-4 hover:underline">
                    {s.nome}
                  </Link>
                ) : (
                  s.nome
                )}
              </p>
              <p>{s.produtoId ? produtos.get(s.produtoId) : "Qualquer produto"}</p>
              <p className="mb-1.5 text-tinta-suave">
                {s.capacidade ? `${escreverNumero(s.capacidade)} t` : "Capacidade não informada"}
              </p>
              <SituacaoSilo silo={s} parada={paradaAbertaEm(paradas, s.id)} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
