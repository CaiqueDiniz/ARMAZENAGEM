import type { Silo } from "@/lib/dados/tipos";
import type { EstadoSilo } from "@/lib/paradas/silo";
import "./armazenagem.css";

const lista = (n: number) => Array.from({ length: n }, (_, i) => i);
const n1 = (n: number) => n.toFixed(1);

type Ponto = [x: number, y: number];
const entre = ([ax, ay]: Ponto, [bx, by]: Ponto, t: number): Ponto => [ax + (bx - ax) * t, ay + (by - ay) * t];
const linha = (a: Ponto, b: Ponto) => `M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])}`;
const plano = (...pontos: Ponto[]) => `M${pontos.map((p) => p.join(" ")).join("L")}z`;

// Silo: cilindro de raio 47 centrado em x = 120, visto um pouco de cima.
const RAIO = 47;
/** Quanto a borda curva desce, em relação às laterais, na posição x. */
const curva = (x: number) => 8 * Math.sqrt(1 - ((x - 120) / RAIO) ** 2);
const anel = (y: number) => `M73 ${n1(y)}A47 8 0 0 0 167 ${n1(y)}`;
const ONDAS = lista(31).map((i) => anel(59 + i * 3));
const EMENDAS = lista(4).map((i) => anel(74 + i * 18));
const MONTANTES = [80, 95, 113, 131].map((x) => `M${x} ${n1(56 + curva(x))}V${n1(150 + curva(x))}`);
const NERVURAS = [-46, -34, -18, 0, 18, 34, 46].map(
  (d) => `M${n1(120 + d * 0.14)} 27L${120 + d} ${n1(56 + 9 * Math.sqrt(1 - (d / 52) ** 2))}`,
);
const DEGRAUS = lista(18).map((i) => `M146 ${71 + i * 5}h8`);

// Armazém: em duas fugas, com o oitão à esquerda e a lateral comprida à direita.
const CUMEEIRA: [Ponto, Ponto] = [[47, 61], [197, 64]];
const BEIRAL: [Ponto, Ponto] = [[90, 104], [231, 100]];
const PAREDE: [Ponto, Ponto] = [[86, 101], [226, 97]];
const MURO: [Ponto, Ponto] = [[86, 146], [226, 137.5]];
const PISO: [Ponto, Ponto] = [[86, 161], [226, 151]];
const TELHAS = lista(37).map((i) => linha(entre(...CUMEEIRA, (i + 1) / 38), entre(...BEIRAL, (i + 1) / 38)));
const CHAPAS = lista(39).map((i) => linha(entre(...PAREDE, (i + 1) / 40), entre(...MURO, (i + 1) / 40)));
const CHAPAS_OITAO = lista(13).map((i) => {
  const x = 19 + i * 5;
  return `M${x} ${n1(66 + Math.abs(x - 49) * 1.03)}V${n1(156 + (x - 14) * 0.069)}`;
});
const PILARES = lista(6).map((i) => linha(entre(...PAREDE, (i + 1) / 7), entre(...PISO, (i + 1) / 7)));
const RIPAS = lista(8).map((i) => linha([33, 121 + i * 4.7], [67, 122 + i * 4.8]));
const JANELAS = lista(9).map((i) => linha(entre([66, 55.5], [184, 58], i / 8), entre([72, 55.6], [190, 58.1], i / 8)));

/**
 * Os desenhos ficam uma vez só na página, e cada cartão aponta para o seu.
 * Mostram as estruturas por fora, fechadas: não indicam quanto há guardado.
 */
export function ModelosArmazenagem() {
  return (
    <svg className="absolute size-0" aria-hidden="true">
      <defs>
        <linearGradient id="ar-cilindro">
          <stop offset="0" stopColor="#9aa9be" />
          <stop offset="0.3" stopColor="#f4f7fa" />
          <stop offset="0.48" stopColor="#ffffff" />
          <stop offset="0.8" stopColor="#bdc8d6" />
          <stop offset="1" stopColor="#8797ae" />
        </linearGradient>
        <linearGradient id="ar-cone">
          <stop offset="0" stopColor="#8b9bb2" />
          <stop offset="0.36" stopColor="#e6ecf3" />
          <stop offset="0.6" stopColor="#ccd6e2" />
          <stop offset="1" stopColor="#75869f" />
        </linearGradient>
        <linearGradient id="ar-telhado" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#e9eef4" />
          <stop offset="1" stopColor="#a9b6c8" />
        </linearGradient>
        <linearGradient id="ar-parede">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#cdd7e3" />
        </linearGradient>
        <linearGradient id="ar-oitao">
          <stop offset="0" stopColor="#c3cedb" />
          <stop offset="1" stopColor="#a8b5c7" />
        </linearGradient>
      </defs>

      <symbol id="ar-silo" viewBox="0 9 240 163">
        <ellipse className="ar-sombra" cx="128" cy="162" rx="66" ry="9" />
        <path className="ar-concreto ar-contorno" d="M66 150V157A54 9 0 0 0 174 157V150z" />
        {/* corpo de chapa ondulada */}
        <path fill="url(#ar-cilindro)" d="M73 56V150A47 8 0 0 0 167 150V56z" />
        <path className="ar-onda" d={ONDAS.join("")} />
        <path className="ar-emenda" d={EMENDAS.join("")} />
        <path className="ar-montante" d={MONTANTES.join("")} />
        <path className="ar-contorno" d="M73 56V150A47 8 0 0 0 167 150V56" />
        {/* cobertura cônica com respiro */}
        <path className="ar-contorno" fill="url(#ar-cone)" d="M68 56L113 27H127L172 56A52 9 0 0 1 68 56z" />
        <path className="ar-emenda" d={NERVURAS.join("")} />
        <path className="ar-contorno" fill="url(#ar-cone)" d="M112 20H128V27A8 2 0 0 1 112 27z" />
        <path className="ar-contorno" fill="#dfe6ee" d="M109 20L120 14L131 20z" />
        {/* escada com patamar e guarda-corpo */}
        <path className="ar-estrutura" d={`M146 65V162M154 65V161${DEGRAUS.join("")}`} />
        <path className="ar-estrutura" fill="#dfe6ee" d="M142 65H172V67.5H142z" />
        <path className="ar-corrimao" d="M142 65V54H172V65M172 59.5H142M152 54V65M162 54V65" />
        {/* porta de acesso */}
        <path className="ar-porta" d="M96 157.5V134Q96 131 99 131.3L112 132.2Q115 132.5 115 135.5V159z" />
        <path className="ar-friso" d="M99.5 136L111.5 136.8V154.5L99.5 153.5z" />
        <path className="ar-concreto ar-estrutura" d="M93 158L118 159.5V164.5L93 163z" />
      </symbol>

      <symbol id="ar-armazem" viewBox="0 9 240 163">
        <path className="ar-sombra" d="M14 156L86 161L226 151L238 156L98 170L10 160z" />
        {/* oitão */}
        <path className="ar-contorno" fill="url(#ar-oitao)" d="M14 156V99L49 63L86 101V161z" />
        <path className="ar-onda" d={CHAPAS_OITAO.join("")} />
        <path className="ar-estrutura" d="M14 101L86 103" />
        <path className="ar-estrutura" fill="#dfe6ee" d="M43 80H56V90H43zM43 83.3H56M43 86.6H56" />
        {/* portão industrial, fechado */}
        <path className="ar-porta" d="M31 157.3V117L69 118.2V159.8z" />
        <path className="ar-friso" d={RIPAS.join("")} />
        <path className="ar-estrutura" d="M28 114L72 115.3V118.5L28 117.2z" fill="#dfe6ee" />
        {/* lateral de chapa sobre muro de concreto */}
        <path fill="url(#ar-parede)" d={plano(PAREDE[0], PAREDE[1], PISO[1], PISO[0])} />
        <path className="ar-onda" d={CHAPAS.join("")} />
        <path className="ar-concreto ar-estrutura" d={plano(MURO[0], MURO[1], PISO[1], PISO[0])} />
        <path className="ar-montante" d={PILARES.join("")} />
        <path className="ar-contorno" d={plano(PAREDE[0], PAREDE[1], PISO[1], PISO[0])} />
        {/* telhado e galeria da cumeeira */}
        <path fill="url(#ar-telhado)" d={plano(CUMEEIRA[0], CUMEEIRA[1], BEIRAL[1], BEIRAL[0])} />
        <path className="ar-onda" d={TELHAS.join("")} />
        <path className="ar-emenda" d={linha(entre(CUMEEIRA[0], BEIRAL[0], 0.5), entre(CUMEEIRA[1], BEIRAL[1], 0.5))} />
        <path className="ar-contorno" d={plano(CUMEEIRA[0], CUMEEIRA[1], BEIRAL[1], BEIRAL[0])} />
        <path className="ar-contorno" strokeWidth="2.5" d="M47 61L9 100" />
        <path className="ar-contorno" fill="#dfe6ee" d="M58 51L192 54.5V65L58 62z" />
        <path className="ar-contorno" fill="#f4f7fa" d="M55 51L60 46.5L190 50.5L195 54.5z" />
        <path className="ar-estrutura" d={JANELAS.join("")} />
      </symbol>
    </svg>
  );
}

/** O desenho segue o tipo do cadastro. "Outro local" usa o de armazém. */
export function IlustracaoArmazenagem({ local, estado }: { local: Silo["local"]; estado: EstadoSilo }) {
  return (
    <svg
      viewBox="0 0 240 163"
      className="armazenagem"
      data-estado={estado}
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <use href={local === "silo" ? "#ar-silo" : "#ar-armazem"} />
    </svg>
  );
}
