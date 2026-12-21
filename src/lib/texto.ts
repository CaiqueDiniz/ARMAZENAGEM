export function limpar(texto: unknown): string {
  return typeof texto === "string" ? texto.trim().replace(/\s+/g, " ") : "";
}

/** Para comparar e buscar sem diferenciar acentos nem maiúsculas. */
export function simplificar(texto: string): string {
  return limpar(texto)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/** Lê números no formato brasileiro: "14,5", "1.500" e "1.500,75". */
export function lerNumero(texto: string): number | null {
  const t = texto.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replaceAll(".", "").replace(",", "."));
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(",", "."));
  return null;
}

export function escreverNumero(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/** Número com a unidade: "12,5%", "780 kg/hl". */
export const escreverMedida = (valor: number, unidade: string) =>
  escreverNumero(valor) + (unidade === "%" ? "" : " ") + unidade;

export function escreverMinutos(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export const escreverQuilos = (kg: number) => `${kg.toLocaleString("pt-BR")} kg`;

/** Aceita a placa antiga (ABC1234) e a Mercosul (ABC1D23), com ou sem traço. */
export function lerPlaca(texto: string): string | null {
  const placa = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa) ? placa : null;
}

export function escreverPlaca(placa: string): string {
  return /^[A-Z]{3}\d{4}$/.test(placa) ? `${placa.slice(0, 3)}-${placa.slice(3)}` : placa;
}

export const escreverToneladas = (kg: number) => `${escreverNumero(kg / 1000)} t`;
