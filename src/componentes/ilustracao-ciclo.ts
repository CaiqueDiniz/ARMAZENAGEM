/**
 * Movimento da ilustração do acesso: dado o instante, diz onde está cada coisa. As medidas são as do desenho em
 * ilustracao.tsx. Nada é acumulado entre quadros, então pausar ou perder quadros não estraga a cena.
 */

type Ponto = [x: number, y: number];

export const CICLO_S = 27;
/** Instante em que tudo aparece de uma vez, para quem prefere sem movimento. */
export const CENA_PARADA_S = 14;

/** Traseira da plataforma: é nela que o conjunto gira. */
export const EIXO: Ponto = [352, 440];
export const CILINDRO: Ponto = [180, 500];
const APOIO: Ponto = [180, 446];
const CAMISA = 48;
export const SILOS = [562, 676, 790, 904];

const INCLINACAO = 27;
const DESCARGA = { inicio: 5.4, fim: 14 };
const GRAOS = 132;
const ALTURA_GALERIA = 72;
const X_SUBIDA = 468;

const limitar = (x: number) => Math.min(1, Math.max(0, x));
const rampa = (t: number, inicio: number, fim: number) => {
  const p = limitar((t - inicio) / (fim - inicio));
  return p * p * p * (p * (p * 6 - 15) + 10);
};
/** Variação fixa de cada grão, igual em todos os ciclos. */
const variacao = (i: number, k: number) => {
  const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

/** O caminhão chega carregado, é inclinado, esvazia, desce e vai embora. O próximo encosta de ré. */
export function tombador(instante: number) {
  const t = Math.max(0, instante) % CICLO_S;
  const angulo = INCLINACAO * (rampa(t, 1.4, 5.8) - rampa(t, 14.6, 18));
  const saida = limitar((t - 18.6) / 3.2);
  const chegada = limitar((t - 22) / 4.2);
  const longe = t < 22 ? saida * saida : (1 - chegada) ** 2;

  const rad = (angulo * Math.PI) / 180;
  const [dx, dy] = [APOIO[0] - EIXO[0], APOIO[1] - EIXO[1]];
  const haste: Ponto = [
    EIXO[0] + dx * Math.cos(rad) - dy * Math.sin(rad),
    EIXO[1] + dx * Math.sin(rad) + dy * Math.cos(rad),
  ];
  const parte = CAMISA / Math.hypot(haste[0] - CILINDRO[0], haste[1] - CILINDRO[1]);
  const camisa: Ponto = [
    CILINDRO[0] + (haste[0] - CILINDRO[0]) * parte,
    CILINDRO[1] + (haste[1] - CILINDRO[1]) * parte,
  ];
  return {
    angulo,
    haste,
    camisa,
    recuo: -480 * longe,
    carga: t < 22 ? 1 - rampa(t, DESCARGA.inicio, DESCARGA.fim) : 1,
    /** A tampa é presa em cima e fica a prumo enquanto a caçamba inclina. */
    tampa: -angulo,
  };
}

/** Trechos do caminho, em segundos de percurso. */
function posicao(idade: number, i: number): Ponto | null {
  const [a, b] = [variacao(i, 1), variacao(i, 2)];
  const silo = SILOS[Math.min(3, Math.floor((i / GRAOS) * 4))];
  let t = idade;

  // Cai da caçamba na moega e escorre até a saída dela.
  const queda = 0.5 + b * 0.1;
  if (t < queda) {
    const p = t / queda;
    return [352 + a * 5 + p * (20 + a * 34), 412 + b * 8 + p * p * (54 - b * 8)];
  }
  t -= queda;
  if (t < 0.45) {
    const p = t / 0.45;
    const x = 372 + a * 39;
    return [x + (396 + (a - 0.5) * 8 - x) * p, 466 + p * 41];
  }
  t -= 0.45;

  // Transportador do túnel, elevador e curva da cabeça.
  if (t < 1.2) return [396 + (t / 1.2) * (X_SUBIDA - 396), 507 + (b - 0.5) * 4];
  t -= 1.2;
  if (t < 4.8) return [X_SUBIDA + (a - 0.5) * 6, 507 - (t / 4.8) * 475];
  t -= 4.8;
  if (t < 0.6) {
    const p = t / 0.6;
    return [X_SUBIDA + p * 34, 32 - Math.sin(p * Math.PI) * 9 + p * p * (ALTURA_GALERIA - 32)];
  }
  t -= 0.6;

  // Galeria superior até o silo da vez, e a queda pelo duto.
  const percurso = (silo - 502) / 92;
  if (t < percurso) return [502 + t * 92, ALTURA_GALERIA + (b - 0.5) * 5];
  t -= percurso;
  if (t < 0.5) return [silo + (a - 0.5) * 4, ALTURA_GALERIA + (t / 0.5) ** 1.6 * 48];
  return null;
}

/** Caminhos SVG com os grãos do instante, separados em três tamanhos. "passo" 2 mostra metade deles. */
export function graos(instante: number, passo = 1): [string, string, string] {
  const caminhos: [string, string, string] = ["", "", ""];
  if (instante < 0) return caminhos;
  const ciclo = Math.floor(instante / CICLO_S);
  for (const c of ciclo > 0 ? [ciclo - 1, ciclo] : [ciclo]) {
    for (let i = 0; i < GRAOS; i += passo) {
      const saida = DESCARGA.inicio + ((i + variacao(i, 3)) / GRAOS) * (DESCARGA.fim - DESCARGA.inicio);
      const idade = instante - c * CICLO_S - saida;
      const ponto = idade < 0 ? null : posicao(idade, i);
      if (ponto) caminhos[i % 3] += `M${ponto[0].toFixed(1)} ${ponto[1].toFixed(1)}h.01`;
    }
  }
  return caminhos;
}
