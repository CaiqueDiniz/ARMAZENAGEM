import { Clock, Scale, Timer, Truck, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { FalhaConsulta } from "@/componentes/falha-consulta";
import { GraficoColunas, type Coluna } from "@/componentes/grafico-colunas";
import { GraficoEvolucao } from "@/componentes/grafico-evolucao";
import { GraficoFaixas } from "@/componentes/grafico-faixas";
import { GraficoRosca, montarFatias } from "@/componentes/grafico-rosca";
import { ItemCarga, Lista } from "@/componentes/lista-cargas";
import { Quadro, SemDados } from "@/componentes/quadro";
import { cargasNaUnidade, em } from "@/lib/cargas/consulta";
import { NO_TOMBADOR } from "@/lib/cargas/etapas";
import { armazenamento } from "@/lib/dados";
import { consultarIndicadores, type FiltroIndicadores, type Grupo } from "@/lib/indicadores";
import { consultarParadas } from "@/lib/paradas/consulta";
import { enderecoCom } from "@/lib/parametros";
import { escreverMinutos, escreverToneladas } from "@/lib/texto";
import { Comparacao, Etapas } from "./tabelas";

const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const SEM_DESCARGA = "Nenhuma descarga concluída neste período.";
const SEM_PESO = "As cargas deste período ainda não têm peso líquido.";

async function consultar(filtro: FiltroIndicadores) {
  try {
    return await Promise.all([
      consultarIndicadores(armazenamento, filtro),
      consultarParadas(armazenamento, { de: filtro.de, ate: filtro.ate, turno: filtro.turno }),
      cargasNaUnidade(armazenamento),
    ]);
  } catch (erro) {
    console.error("Falha ao consultar os indicadores:", erro);
    return null;
  }
}

type Props = { filtro: FiltroIndicadores; produtos: string[]; tombador?: { id: string; nome: string } };

export async function Resultados({ filtro, produtos, tombador }: Props) {
  const dados = await consultar(filtro);
  if (!dados) return <FalhaConsulta titulo="Não foi possível carregar os indicadores" />;
  const [r, paradas, naUnidade] = dados;
  const { total } = r;

  const minutosParado = new Map<string, number>();
  for (const p of paradas.paradas) minutosParado.set(p.local.id, (minutosParado.get(p.local.id) ?? 0) + p.minutos);

  const semDescarga = total.descargas === 0 ? SEM_DESCARGA : undefined;
  const semVolume = semDescarga ?? (total.kg === 0 ? SEM_PESO : undefined);
  const umDia = filtro.de === filtro.ate;
  const partes = umDia ? r.porHora : r.porParte;
  const nomeDaParte = umDia ? "Hora" : r.porMes ? "Mês" : "Dia";
  const pico = r.porHora.reduce((a, b) => (b.kg > a.kg ? b : a), r.porHora[0]);
  const hrefDoTombador = (id: string) => enderecoCom("/indicadores", { ...filtro, tombador: id });

  const comparacoes = [
    !tombador && (
      <Quadro key="tombadores" titulo="Descargas por tombador">
        {semDescarga ? (
          <SemDados>{semDescarga}</SemDados>
        ) : (
          <GraficoFaixas
            unidade="Descargas concluídas"
            faixas={r.porTombador.map((g) => ({ id: g.id, nome: g.nome, valor: g.descargas, href: hrefDoTombador(g.id) }))}
          />
        )}
      </Quadro>
    ),
    !filtro.turno && (
      <Quadro key="turnos" titulo="Descargas por turno">
        {semDescarga ? (
          <SemDados>{semDescarga}</SemDados>
        ) : (
          <GraficoFaixas
            unidade="Descargas concluídas"
            faixas={r.porTurno.map((g) => ({ id: g.id, nome: g.nome, valor: g.descargas }))}
          />
        )}
      </Quadro>
    ),
    // Em um dia só, a evolução já é por hora.
    !umDia && (
      <Quadro
        key="horas"
        titulo="Horários de maior recebimento"
        nota={semVolume ? undefined : `Mais volume das ${pico.nome}: ${escreverToneladas(pico.kg)}`}
      >
        <GraficoColunas colunas={r.porHora.map(colunaVolume)} eixoY="Toneladas no período" eixoX="Hora do dia" vazio={semVolume} />
      </Quadro>
    ),
  ].filter(Boolean);

  return (
    <div className="resultados grid gap-5">
      <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-5">
        <Numero
          Icone={Scale}
          cores="bg-ceu text-azul"
          rotulo="Volume recebido"
          valor={escreverToneladas(total.kg)}
          nota={total.semPeso > 0 ? `${plural(total.semPeso, "carga", "cargas")} sem peso, fora da soma` : undefined}
        />
        <Numero
          Icone={Truck}
          cores="bg-verde-claro text-verde-vivo"
          rotulo="Descargas"
          valor={total.descargas.toLocaleString("pt-BR")}
          nota={tombador ? undefined : `${plural(r.entradas, "entrada", "entradas")}, ${plural(r.recusadas, "recusada", "recusadas")}`}
        />
        <Numero
          Icone={Timer}
          cores="bg-ambar-claro text-ambar-vivo"
          rotulo="Descarga média"
          valor={total.medias.descarga === null ? null : escreverMinutos(total.medias.descarga)}
          nota={total.medias.interrupcao ? `${escreverMinutos(total.medias.efetivo ?? 0)} sem as interrupções` : undefined}
        />
        <Numero
          Icone={Clock}
          cores="bg-ardosia-claro text-ardosia"
          rotulo="Permanência média"
          valor={total.medias.permanencia === null ? null : escreverMinutos(total.medias.permanencia)}
          nota="Da entrada à saída"
        />
      </ul>

      {tombador && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Quadro titulo={`Agora no ${tombador.nome}`} semMargem>
            <ListaNoQuadro vazio="Nenhum caminhão no tombador nem a caminho.">
              {em(naUnidade, ...NO_TOMBADOR)
                .filter((i) => i.carga.tombadorId === tombador.id)
                .map((i) => (
                  <ItemCarga key={i.carga.id} item={i} mostrarStatus />
                ))}
            </ListaNoQuadro>
          </Quadro>
          <Quadro titulo="Paradas no período" semMargem>
            <ParadasDo id={tombador.id} paradas={paradas.paradas} />
          </Quadro>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-3">
        <GraficoEvolucao
          className="xl:col-span-2"
          volume={partes.map(colunaVolume)}
          descargas={partes.map(colunaDescargas)}
          eixoX={umDia ? "Hora em que a descarga terminou" : r.porMes ? "Mês" : "Dia"}
          vazio={{ volume: semVolume, descargas: semDescarga }}
        />
        <Quadro titulo="Volume por produto">
          <GraficoRosca
            fatias={montarFatias(
              r.porProduto.map((p) => ({ id: p.id, nome: p.nome, valor: p.kg })),
              produtos,
              escreverToneladas,
            )}
            total={escreverToneladas(total.kg)}
            legendaTotal="recebidas"
          />
          {semVolume && <p className="mt-4 text-center text-balance text-tinta-suave">{semVolume}</p>}
        </Quadro>
      </div>

      {comparacoes.length > 0 && (
        <div className={`grid gap-5 ${GRADE[comparacoes.length]}`}>{comparacoes}</div>
      )}

      {!tombador && (
        <Quadro
          titulo="Desempenho dos tombadores"
          nota="Tempos registrados nas descargas e nas paradas. Abra um tombador para ver a fila e as paradas dele."
          semMargem
        >
          <Comparacao coluna="Tombador" grupos={r.porTombador} hrefDe={hrefDoTombador} parado={minutosParado} />
        </Quadro>
      )}

      <Quadro titulo="Tempo de cada etapa" nota="A barra é a média e o traço é o limite cadastrado." semMargem>
        <Etapas indicadores={r} />
      </Quadro>

      <Quadro titulo="Por turno" nota="O turno é o do horário em que a descarga terminou." semMargem>
        <Comparacao coluna="Turno" grupos={r.porTurno} />
      </Quadro>

      {!semDescarga && (
        <details className="cartao group">
          <summary className="rounded-xl px-4 py-3.5 font-medium text-azul sm:px-5">
            Ver a evolução em tabela, por {nomeDaParte.toLowerCase()}
          </summary>
          <Comparacao coluna={nomeDaParte} grupos={partes} />
        </details>
      )}
    </div>
  );
}

const GRADE: Record<number, string> = {
  1: "",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-2 xl:grid-cols-3 lg:max-xl:[&>:last-child]:col-span-2",
};

/** "02/03/2026" vira "02/03" no eixo, a hora vira "09h" e "03/2026" fica inteiro. */
const base = (g: Grupo) => ({
  id: g.id,
  rotulo: g.nome,
  curto: g.id.length === 2 ? `${g.id}h` : g.nome.length > 7 ? g.nome.slice(0, 5) : g.nome,
});
const descargas = (g: Grupo) => plural(g.descargas, "descarga", "descargas");
const outros = (g: Grupo) => [
  ...(g.medias.descarga === null ? [] : [`Descarga média de ${escreverMinutos(g.medias.descarga)}`]),
  ...(g.semPeso ? [`${plural(g.semPeso, "carga", "cargas")} sem peso`] : []),
];
const colunaVolume = (g: Grupo): Coluna => ({
  ...base(g),
  valor: g.kg / 1000,
  texto: escreverToneladas(g.kg),
  detalhes: [descargas(g), ...outros(g)],
});
const colunaDescargas = (g: Grupo): Coluna => ({
  ...base(g),
  valor: g.descargas,
  texto: descargas(g),
  detalhes: [escreverToneladas(g.kg), ...outros(g)],
});

function Numero(props: { Icone: LucideIcon; cores: string; rotulo: string; valor: string | null; nota?: string }) {
  const { Icone } = props;
  return (
    <li className="cartao flex items-start gap-4 p-4 max-sm:flex-col max-sm:gap-3 sm:p-5">
      <span className={`grid size-11 flex-none place-items-center rounded-lg ${props.cores}`}>
        <Icone size={22} strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="leading-tight font-medium text-tinta-suave">{props.rotulo}</p>
        <p
          className={`mt-1 font-estreita text-2xl leading-tight font-semibold sm:text-3xl ${props.valor === null ? "text-tinta-suave" : ""}`}
        >
          {props.valor ?? "Sem dados"}
        </p>
        {props.nota && <p className="mt-0.5 text-sm leading-snug text-tinta-suave">{props.nota}</p>}
      </div>
    </li>
  );
}

/** A lista comum, sem a borda dela: aqui quem tem borda é o quadro. */
function ListaNoQuadro({ vazio, children }: { vazio: string; children: ReactNode[] }) {
  return (
    <div className="border-t border-linha [&>*]:ring-0">
      <Lista vazio={vazio}>{children}</Lista>
    </div>
  );
}

function ParadasDo({ id, paradas }: { id: string; paradas: Awaited<ReturnType<typeof consultarParadas>>["paradas"] }) {
  const motivos = new Map<string, { vezes: number; minutos: number }>();
  for (const p of paradas.filter((p) => p.local.id === id)) {
    const m = motivos.get(p.motivoNome) ?? { vezes: 0, minutos: 0 };
    motivos.set(p.motivoNome, { vezes: m.vezes + 1, minutos: m.minutos + p.minutos });
  }
  return (
    <ListaNoQuadro vazio="Nenhuma parada neste período.">
      {[...motivos].map(([nome, m]) => (
        <li key={nome} className="flex flex-wrap justify-between gap-x-5 px-5 py-3">
          <span className="font-medium">{nome}</span>
          <span>
            {escreverMinutos(m.minutos)} em {plural(m.vezes, "parada", "paradas")}
          </span>
        </li>
      ))}
    </ListaNoQuadro>
  );
}

/** Ocupa os mesmos lugares do resultado, para a tela não pular quando ele chega. */
export function Carregando() {
  return (
    <div role="status" className="carregando grid gap-5">
      <span className="sr-only">Carregando os indicadores…</span>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-5" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="cartao flex items-start gap-4 p-4 sm:p-5">
            <span className="esqueleto size-11 flex-none" />
            <span className="grid flex-1 gap-2.5">
              <span className="esqueleto h-4 w-3/4" />
              <span className="esqueleto h-8 w-1/2" />
            </span>
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3" aria-hidden>
        {["xl:col-span-2", ""].map((largura) => (
          <div key={largura} className={`cartao h-88 p-5 ${largura}`}>
            <span className="esqueleto block h-5 w-48" />
            <span className="esqueleto mt-6 block h-60" />
          </div>
        ))}
      </div>
    </div>
  );
}
