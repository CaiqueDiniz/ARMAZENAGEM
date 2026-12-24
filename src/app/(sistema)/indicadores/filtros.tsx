import { X } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { diaDaUnidade, diaDoTurno, horaDaUnidade, somarDias, turnoDoHorario } from "@/lib/datas";
import type { Turno } from "@/lib/dados/tipos";
import type { FiltroIndicadores } from "@/lib/indicadores";
import { enderecoCom } from "@/lib/parametros";

type Opcao = { id: string; nome: string };

const ATALHOS = [
  { rotulo: "Hoje", dias: 1 },
  { rotulo: "7 dias", dias: 7 },
  { rotulo: "30 dias", dias: 30 },
];

export function Filtros(props: {
  filtro: FiltroIndicadores;
  /** Há algo escolhido além do que a tela já abre mostrando. */
  escolhido: boolean;
  produtos: Opcao[];
  tombadores: Opcao[];
  turnos: Turno[];
}) {
  const { filtro, turnos } = props;
  const agora = new Date();
  const hoje = diaDaUnidade(agora);
  const turnoAtual = turnoDoHorario(turnos, horaDaUnidade(agora));
  const diaAtual = turnoAtual && diaDoTurno(turnoAtual, agora);
  const noTurnoAtual = Boolean(turnoAtual && filtro.turno === turnoAtual.id && filtro.de === diaAtual && filtro.ate === diaAtual);
  const viraANoite = turnos.find((t) => t.id === filtro.turno && t.inicio >= t.fim);

  const atalhos = [
    ...ATALHOS.map(({ rotulo, dias }) => {
      const de = somarDias(hoje, 1 - dias);
      return {
        rotulo,
        atual: !noTurnoAtual && filtro.ate === hoje && filtro.de === de,
        // Sair do turno atual para um período solta o turno; o turno escolhido na lista continua.
        filtro: { ...filtro, de, ate: hoje, turno: noTurnoAtual ? undefined : filtro.turno },
      };
    }),
    ...(turnoAtual && diaAtual
      ? [{ rotulo: "Turno atual", atual: noTurnoAtual, filtro: { ...filtro, de: diaAtual, ate: diaAtual, turno: turnoAtual.id } }]
      : []),
  ];

  return (
    <section aria-label="Filtros" className="cartao mb-5 p-4 sm:px-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <ul className="flex flex-wrap gap-1 rounded-lg bg-gelo p-1 ring-1 ring-linha">
          {atalhos.map((a) => (
            <li key={a.rotulo}>
              <Link
                href={enderecoCom("/indicadores", a.filtro)}
                aria-current={a.atual || undefined}
                className={`block rounded-md px-3.5 py-2 leading-5 font-semibold whitespace-nowrap ${
                  a.atual ? "bg-marinho text-white" : "text-azul hover:bg-ceu"
                }`}
              >
                {a.rotulo}
              </Link>
            </li>
          ))}
        </ul>
        {props.escolhido && (
          <Link href="/indicadores" className="flex items-center gap-1.5 rounded py-2 font-semibold text-azul hover:underline">
            <X size={16} aria-hidden />
            Limpar filtros
          </Link>
        )}
      </div>
      <Form
        action="/indicadores"
        key={JSON.stringify(filtro)}
        className="grid grid-cols-2 items-end gap-3 md:grid-cols-3 xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)_auto]"
      >
        <CampoData rotulo="Data inicial" nome="de" valor={filtro.de} maximo={hoje} />
        <CampoData rotulo="Data final" nome="ate" valor={filtro.ate} maximo={hoje} />
        <Escolha rotulo="Produto" nome="produto" valor={filtro.produto} opcoes={props.produtos} />
        <Escolha rotulo="Tombador" nome="tombador" valor={filtro.tombador} opcoes={props.tombadores} />
        <Escolha
          rotulo="Turno"
          nome="turno"
          valor={filtro.turno}
          opcoes={turnos.map((t) => ({ id: t.id, nome: `${t.nome}, ${t.inicio} às ${t.fim}` }))}
        />
        <button className="botao botao-principal">Filtrar</button>
      </Form>
      {viraANoite && (
        <p className="mt-3 text-sm text-tinta-suave">
          O {viraANoite.nome} termina no dia seguinte. As descargas depois da meia-noite contam no dia em que o turno começou.
        </p>
      )}
    </section>
  );
}

const ROTULO = "mb-1 block text-sm font-medium";

function CampoData(props: { rotulo: string; nome: string; valor: string; maximo: string }) {
  return (
    <label className="min-w-0">
      <span className={ROTULO}>{props.rotulo}</span>
      {/* O mínimo barra o ano digitado com dois dígitos, que o navegador entende como 0026. */}
      <input type="date" name={props.nome} defaultValue={props.valor} min="2000-01-01" max={props.maximo} className="entrada" />
    </label>
  );
}

function Escolha(props: { rotulo: string; nome: string; valor?: string; opcoes: Opcao[] }) {
  return (
    <label className="min-w-0">
      <span className={ROTULO}>{props.rotulo}</span>
      <select name={props.nome} defaultValue={props.valor ?? ""} className="entrada">
        <option value="">Todos</option>
        {props.opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
