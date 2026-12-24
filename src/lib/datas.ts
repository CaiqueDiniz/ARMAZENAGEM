import type { Turno } from "./dados/tipos";

export const FUSO = process.env.FUSO_HORARIO || "America/Sao_Paulo";

const dataHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });
const dataExtensa = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  weekday: "long",
  day: "numeric",
  month: "long",
});
const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dia = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });

export const escreverDataHora = (iso: string) => dataHora.format(new Date(iso));
export const escreverDataExtensa = (data: Date) => dataExtensa.format(data);
export const horaDaUnidade = (data: Date) => hora.format(data);

/** Dia no calendário da unidade, no formato AAAA-MM-DD. */
export const diaDaUnidade = (data: Date) => dia.format(data);

const partes = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Data e hora na unidade, no formato dos campos do navegador: AAAA-MM-DDTHH:MM. */
export const paraCampoDataHora = (data: Date) => partes.format(data).replace(", ", "T");

/** Lê AAAA-MM-DDTHH:MM como horário da unidade, e não do aparelho ou do servidor. */
export function lerDataHora(texto: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto)) return null;
  const alvo = Date.parse(`${texto}Z`);
  if (Number.isNaN(alvo)) return null;
  let data = new Date(alvo);
  // Duas passadas bastam para acertar a diferença de fuso, mesmo perto do horário de verão.
  for (let i = 0; i < 2; i++) {
    data = new Date(data.getTime() + alvo - Date.parse(`${paraCampoDataHora(data)}Z`));
  }
  return paraCampoDataHora(data) === texto ? data : null;
}

/** Soma dias a uma data AAAA-MM-DD. */
export const somarDias = (dia: string, dias: number) =>
  new Date(Date.parse(`${dia}T00:00Z`) + dias * 86400000).toISOString().slice(0, 10);

/** Limites de um período de dias inteiros no calendário da unidade, o fim sem incluir. */
export function limitesDoPeriodo(de: string, ate: string): { inicio: number; fim: number } {
  const inicio = lerDataHora(`${de}T00:00`)?.getTime() ?? -Infinity;
  const fim = lerDataHora(`${somarDias(ate, 1)}T00:00`)?.getTime() ?? Infinity;
  return { inicio, fim };
}

export const ehDia = (texto: string | undefined): texto is string =>
  Boolean(texto && /^\d{4}-\d{2}-\d{2}$/.test(texto) && !Number.isNaN(Date.parse(texto)));

/** Turno em andamento no horário "HH:MM". Aceita turnos que viram a noite. */
export function turnoDoHorario(turnos: Turno[], agora: string): Turno | null {
  return (
    turnos.find((t) => {
      if (!t.ativo) return false;
      return t.inicio < t.fim ? agora >= t.inicio && agora < t.fim : agora >= t.inicio || agora < t.fim;
    }) ?? null
  );
}

/** Dia em que o turno começou. Depois da meia-noite, o turno que vira a noite ainda é o da véspera. */
export function diaDoTurno(turno: Pick<Turno, "inicio" | "fim">, data: Date): string {
  const dia = diaDaUnidade(data);
  return turno.inicio >= turno.fim && horaDaUnidade(data) < turno.fim ? somarDias(dia, -1) : dia;
}

/** Começo e fim do turno que começa no dia, o fim sem incluir. */
export function limitesDoTurno(turno: Pick<Turno, "inicio" | "fim">, dia: string): { inicio: number; fim: number } | null {
  const inicio = lerDataHora(`${dia}T${turno.inicio}`);
  const fim = lerDataHora(`${turno.inicio < turno.fim ? dia : somarDias(dia, 1)}T${turno.fim}`);
  return inicio && fim ? { inicio: inicio.getTime(), fim: fim.getTime() } : null;
}
