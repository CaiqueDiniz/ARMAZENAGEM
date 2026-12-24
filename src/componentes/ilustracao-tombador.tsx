import type { EstadoTombador } from "@/lib/cargas/tombador";
import "./tombador.css";

const EIXOS = [76, 106, 124, 212, 230, 248];
const COSTELAS = Array.from({ length: 9 }, (_, i) => 114 + i * 16);
/** Treliça do telhado: alterna entre a linha de baixo e a água do telhado. */
const TRELICA = Array.from({ length: 13 }, (_, i) => {
  const x = 20 + (i * 320) / 12;
  return `${x.toFixed(1)} ${i % 2 ? (5 + Math.abs(x - 180) * 0.087).toFixed(1) : 26}`;
}).join("L");

/**
 * O fluxo são duas folhas de grãos que descem sem parar, uma mais rápida que a
 * outra. Cada folha repete o mesmo trecho duas vezes, para a volta não aparecer.
 * Mover a folha inteira, e não grão por grão, é o que mantém a animação leve.
 */
const QUEDA = { x: 25, y: 58 };
const FOLHAS = [0, 1].map((folha) =>
  Array.from({ length: 22 }, (_, i) => {
    const n = i % 11;
    const f = (n + folha * 0.5) / 11 - (i < 11 ? 0 : 1);
    return {
      x: 10 + QUEDA.x * f + (((n * 5 + folha * 3) % 7) - 3) * 0.9,
      y: 1 + QUEDA.y * f + ((n * 3) % 5) * 0.8,
      raio: 1.2 + ((n + folha) % 3) * 0.35,
    };
  }),
);

type Props = { estado: EstadoTombador; caminhao: boolean; inclinado: boolean };

/**
 * Tombador em corte lateral. Representa o estado registrado no sistema, e não
 * uma medição do equipamento. As peças são sempre as mesmas: só mudam os
 * atributos, para o CSS fazer a passagem de um estado para o outro.
 */
export function IlustracaoTombador({ estado, caminhao, inclinado }: Props) {
  return (
    <div
      className="tb"
      data-estado={estado}
      data-caminhao={caminhao || undefined}
      data-inclinado={inclinado || undefined}
      aria-hidden="true"
    >
      <svg className="tb-desenho" viewBox="0 0 360 222">
        {/* cobertura da descarga */}
        <g className="tb-cobertura">
          <path d="M20 26V170M340 26V170M14 170h12M334 170h12" />
          <path d="M20 26H340" />
          <path d="M8 20L180 5L352 20" strokeWidth="3" />
          <path d={`M${TRELICA}`} />
        </g>

        {/* piso em corte, com a cava da plataforma e o poço do cilindro */}
        <path className="tb-piso" d="M0 170H42V192H154V220H200V192H264V170H270L290 208H314L334 170H360V222H0z" />
        <path className="tb-concreto" d="M0 170H42V192H154V220H200V192H264V170H270M334 170H360" />

        {/* cilindro telescópico: base fixa no poço, ponta presa na plataforma */}
        <g transform="translate(174 212)">
          <g className="tb-cilindro">
            <path className="tb-haste" d="M5 0H31" />
            <path className="tb-estagio" d="M4 0H27.5" />
            <path className="tb-camisa" d="M0 0H27" />
            <path className="tb-anel" d="M26 -5.5V5.5" />
          </g>
          <circle className="tb-pino" r="4" />
        </g>

        <g className="tb-plataforma">
          <path className="tb-viga" d="M44 170H262V178H246L236 185H70L60 178H44z" />
          <path className="tb-reforco" d="M72 178V185M96 178V185M120 178V185M144 178V185M188 178V185M212 178V185M234 178V185M46 173.5H260" />
          <circle className="tb-pino" cx="166" cy="182" r="4" />
          <path className="tb-viga" d="M46 170v-6h5v6z" />

          <g className="tb-caminhao">
            {/* carroceria graneleira */}
            <path className="tb-carga" d="M102 119Q124 107 152 110T206 108T258 119z" />
            <path className="tb-carroceria" d="M98 118H262V150H98z" />
            <path className="tb-costela" d={COSTELAS.map((x) => `M${x} 120V149`).join("")} />
            <path className="tb-friso" d="M96 118H264M98 134H262" />
            <path className="tb-tampa" d="M262 118V150" />
            {/* chassi, tanque e proteção lateral */}
            <path className="tb-chassi" d="M66 150H258V155H66z" />
            <path className="tb-chassi" d="M137 156H153V164H137z" />
            <path className="tb-protecao" d="M162 159H202M168 155V164M196 155V164" />
            {/* cabine */}
            <path className="tb-cabine" d="M64 156V135L69 116Q70 112 74 112H92Q94 112 94 114V156z" />
            <path className="tb-vidro" d="M69.5 132L73 117.5H82V132z" />
            <path className="tb-detalhe" d="M85.5 118V150M80 138H84M65 145H71M66 112L78 107H92V112" />
            <path className="tb-escape" d="M96.5 150V106" />
            {EIXOS.map((x) => (
              <g key={x}>
                <circle className="tb-pneu" cx={x} cy="161.5" r="8.5" />
                <circle className="tb-roda" cx={x} cy="161.5" r="3.8" />
              </g>
            ))}
          </g>
        </g>
        <circle className="tb-pino" cx="262" cy="174" r="4.5" />

        {/* moega: frente da tremonha, grelha e saída */}
        <path className="tb-moega" d="M270 170L290 208H314L334 170" />
        <path className="tb-moega" d="M290 208V216H314V208" />
        <path className="tb-grelha" d="M268 170H336M278 170v5M288 170v5M298 170v5M308 170v5M318 170v5M328 170v5" />
      </svg>
      <div className="tb-graos">
        {FOLHAS.map((graos, i) => (
          <svg key={i} viewBox="0 0 44 59">
            {graos.map((g, j) => (
              <circle key={j} cx={g.x.toFixed(1)} cy={g.y.toFixed(1)} r={g.raio} />
            ))}
          </svg>
        ))}
      </div>
    </div>
  );
}
