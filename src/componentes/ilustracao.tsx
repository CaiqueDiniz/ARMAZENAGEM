"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CENA_PARADA_S, CILINDRO, EIXO, graos, SILOS, tombador } from "./ilustracao-ciclo";

/** Tempo para os traços terminarem de ser desenhados (ilustracao.css) antes de a operação começar. */
const DESENHO_S = 2.6;
const VISAO = "0 0 1000 532";

const inicio = tombador(0);
const atraso = (ms: number) => ({ "--atraso": `${ms}ms` }) as CSSProperties;

/** Traço que se desenha ao abrir a tela. */
const T = ({ d, a = 0, c = "" }: { d: string; a?: number; c?: string }) => (
  <path d={d} pathLength={1} className={`traco ${c}`} style={atraso(a)} />
);

const ANEIS = Array.from({ length: 12 }, (_, i) => 192 + i * 20);
const TRELICA = Array.from({ length: 12 }, (_, i) => 62 + i * 31);
const MONTANTES = Array.from({ length: 16 }, (_, i) => 516 + i * 28);

function Silo({ x, a }: { x: number; a: number }) {
  return (
    <g>
      <T a={a} c="corpo" d={`M${x - 50} 164V432H${x + 50}V164`} />
      <path className="sombra" style={atraso(a)} d={`M${x + 16} 169Q${x + 36} 168 ${x + 50} 164V432H${x + 16}z`} />
      <T a={a + 120} c="corpo" d={`M${x - 54} 164L${x - 7} 124H${x + 7}L${x + 54} 164Q${x} 174 ${x - 54} 164z`} />
      <T a={a + 200} c="corpo" d={`M${x - 7} 124V115H${x + 7}V124`} />
      {/* chapa corrugada, nervuras do telhado e montantes */}
      <g className="fino detalhe" style={atraso(a + 260)}>
        <path d={ANEIS.map((y) => `M${x - 50} ${y}Q${x} ${y + 9} ${x + 50} ${y}`).join("")} />
        <path d={`M${x - 30} 171V432M${x + 30} 171V432M${x - 3} 124L${x - 22} 168M${x + 3} 124L${x + 22} 168`} />
      </g>
      {/* escada, porta de inspeção e base */}
      <g className="medio detalhe" style={atraso(a + 320)}>
        <path d={`M${x + 38} 167V432M${x + 45} 165V432`} />
        <path d={Array.from({ length: 26 }, (_, i) => `M${x + 38} ${176 + i * 10}h7`).join("")} />
        <path d={`M${x - 14} 432V408a3 3 0 0 1 3-3H${x + 7}a3 3 0 0 1 3 3V432`} />
      </g>
      <T a={a + 80} c="corpo" d={`M${x - 55} 432H${x + 55}V440H${x - 55}z`} />
    </g>
  );
}

/** Tudo o que não se move. Fica em um desenho à parte para o navegador não repintá-lo a cada quadro. */
const Estrutura = () => (
  <svg viewBox={VISAO} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    {/* linhas de eixo, como em prancha de projeto */}
    <g className="eixo detalhe" style={atraso(1700)}>
      <path d={SILOS.map((x) => `M${x} 26V470`).join("")} />
      <path d="M477 4V528M352 396V528" />
    </g>

    {/* chão, com a cava da plataforma */}
    <T c="chao" d="M-700 440H42V458H352V440H360" />
    <T c="chao" d="M430 440H1700" />
    <g className="terra detalhe" style={atraso(300)}>
      <path
        d={Array.from({ length: 20 }, (_, i) => `M${506 + i * 26} 448l-9 9`).join("") + "M28 448l-9 9M2 448l-9 9"}
      />
    </g>
    <T a={150} d="M154 458V512H206V458" />

    {/* moega: grelha, tremonha e saída para o túnel */}
    <T a={300} c="corpo" d="M360 440L386 490V500H406V490L430 440" />
    <g className="medio" style={atraso(500)}>
      <path d="M360 440H430M370 440v7M382 440v7M394 440v7M406 440v7M418 440v7" />
    </g>

    {/* túnel com o transportador */}
    <T a={400} c="corpo" d="M376 499H462V519H376z" />
    <g className="medio detalhe" style={atraso(650)}>
      <path d="M382 513H460" />
      {[388, 406, 424, 442].map((x) => (
        <circle key={x} cx={x} cy="513" r="2.5" />
      ))}
    </g>

    {/* torre treliçada e elevador de canecas */}
    <g className="fino detalhe" style={atraso(900)}>
      <path d="M450 440V52M504 440V82" />
      <path d={TRELICA.map((y, i) => (i % 2 ? `M504 ${y + 31}L450 ${y}` : `M450 ${y + 31}L504 ${y}`)).join("")} />
    </g>
    <T a={600} c="corpo" d="M460 526V48H476V526z" />
    <T a={650} c="corpo" d="M480 526V48H494V526z" />
    <T a={550} c="corpo" d="M455 498H499V528H455z" />
    <T a={950} c="corpo" d="M454 50V36A23 23 0 0 1 477 14A23 23 0 0 1 498 28L512 56V64H494L490 50z" />
    <g className="medio detalhe" style={atraso(1200)}>
      <circle cx="477" cy="36" r="9" />
      <circle cx="477" cy="36" r="2" />
      <circle cx="477" cy="513" r="8" />
      <path d="M454 130H500M454 208H500M454 286H500M454 364H500" />
    </g>

    {/* silos e, por cima deles, a galeria com passarela */}
    {SILOS.map((x, i) => (
      <Silo key={x} x={x} a={900 + i * 130} />
    ))}
    {SILOS.map((x) => (
      <g key={x}>
        <T a={1450} c="corpo" d={`M${x - 5} 80V115H${x + 5}V80`} />
        <g className="fino detalhe" style={atraso(1600)}>
          <path d={`M${x - 30} 80V143M${x + 30} 80V143M${x - 30} 80L${x - 5} 102M${x + 30} 80L${x + 5} 102`} />
        </g>
      </g>
    ))}
    <T a={1150} c="corpo" d="M496 62H944V80H496z" />
    <g className="medio detalhe" style={atraso(1500)}>
      <path d="M512 49H944M512 55.5H944" />
      <path d={MONTANTES.map((x) => `M${x} 49V62`).join("")} />
      <circle cx="934" cy="71" r="5" />
    </g>
  </svg>
);

const RODAS = [120, 184, 208, 286, 310, 334];

/** A unidade em corte: do tombador aos silos, com o caminho dos grãos. */
export function IlustracaoUnidade() {
  const quadro = useRef<HTMLDivElement>(null);
  const pausada = useRef(false);
  const [mostraPausada, setMostraPausada] = useState(false);

  useEffect(() => {
    const raiz = quadro.current!;
    const parte = (nome: string) => raiz.querySelector<SVGElement>(`[data-parte="${nome}"]`)!;
    const [plataforma, caminhao, haste, camisa, carga, tampa] = [
      "plataforma", "caminhao", "haste", "camisa", "carga", "tampa",
    ].map(parte);
    const nuvens = [...raiz.querySelectorAll<SVGPathElement>("[data-graos]")];
    const linha = (el: SVGElement, [x, y]: [number, number]) => {
      el.setAttribute("x2", x.toFixed(2));
      el.setAttribute("y2", y.toFixed(2));
    };

    function desenhar(instante: number, passo: number) {
      const t = tombador(instante);
      plataforma.setAttribute("transform", `rotate(${t.angulo.toFixed(3)} ${EIXO[0]} ${EIXO[1]})`);
      caminhao.setAttribute("transform", `translate(${t.recuo.toFixed(2)} 0)`);
      tampa.setAttribute("transform", `rotate(${t.tampa.toFixed(3)} 344 386)`);
      carga.setAttribute("transform", `translate(0 ${(386 * (1 - t.carga)).toFixed(2)}) scale(1 ${t.carga.toFixed(3)})`);
      linha(haste, t.haste);
      linha(camisa, t.camisa);
      graos(instante, passo).forEach((d, i) => nuvens[i].setAttribute("d", d));
    }

    const semMovimento = matchMedia("(prefers-reduced-motion: reduce)");
    const telaPequena = matchMedia("(max-width: 39.99rem)");
    let pedido = 0;
    let anterior: number | null = null;
    let instante = -DESENHO_S;

    function quadroNovo(agora: number) {
      pedido = requestAnimationFrame(quadroNovo);
      const passou = anterior === null ? 0 : agora - anterior;
      // No celular, metade dos quadros e dos grãos basta.
      if (telaPequena.matches && anterior !== null && passou < 30) return;
      anterior = agora;
      if (pausada.current) return;
      instante += Math.min(passou, 100) / 1000;
      desenhar(instante, telaPequena.matches ? 2 : 1);
    }

    function comecar() {
      cancelAnimationFrame(pedido);
      if (semMovimento.matches) return desenhar(CENA_PARADA_S, 1);
      anterior = null;
      pedido = requestAnimationFrame(quadroNovo);
    }

    comecar();
    semMovimento.addEventListener("change", comecar);
    return () => {
      cancelAnimationFrame(pedido);
      semMovimento.removeEventListener("change", comecar);
    };
  }, []);

  function alternar() {
    pausada.current = !pausada.current;
    setMostraPausada(pausada.current);
  }

  return (
    <>
      <div className="ilustracao" ref={quadro}>
        <Estrutura />
        <svg viewBox={VISAO} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <g className="hidraulico traco-suave" style={atraso(700)}>
            <line data-parte="haste" x1={CILINDRO[0]} y1={CILINDRO[1]} x2={inicio.haste[0]} y2={inicio.haste[1]} />
            <line data-parte="camisa" x1={CILINDRO[0]} y1={CILINDRO[1]} x2={inicio.camisa[0]} y2={inicio.camisa[1]} />
          </g>
          <g data-parte="plataforma">
            <T a={250} c="corpo" d="M46 440H352V448H46z" />
            <g data-parte="caminhao">
              <g transform="translate(-42.2 -52.8) scale(1.12)">
              <path data-parte="carga" className="carga traco-suave" style={atraso(1300)} d="M160 386Q196 374 248 375T336 386z" />
              {/* caçamba graneleira */}
              <T a={600} c="corpo" d="M154 386H344V424H154z" />
              <g className="medio" style={atraso(900)}>
                <path d="M150 386H348M178 386V424M202 386V424M226 386V424M250 386V424M274 386V424M298 386V424M322 386V424" />
              </g>
              <T a={600} d="M98 430H344" />
              {/* cabine */}
              <T a={500} c="corpo" d="M96 430V400L104 375Q106 370 111 370H146V430z" />
              <g className="medio" style={atraso(900)}>
                <path d="M103 398L109 378H124V398zM128 378V424M128 404H134M96 414H104M146 380L150 386M140 370V364H118" />
              </g>
              <g data-parte="tampa">
                <T a={700} d="M344 386V424" />
              </g>
              {RODAS.map((x) => (
                <g key={x}>
                  <circle className="corpo traco" pathLength={1} style={atraso(750)} cx={x} cy="430" r="10" />
                  <circle className="medio" style={atraso(950)} cx={x} cy="430" r="3.5" />
                </g>
              ))}
              </g>
            </g>
          </g>
          {[2.6, 3.2, 3.8].map((largura) => (
            <path key={largura} data-graos className="graos" strokeWidth={largura} />
          ))}
        </svg>
      </div>
      <button
        type="button"
        className="ilustracao-pausa"
        onClick={alternar}
        aria-label={mostraPausada ? "Continuar animação" : "Pausar animação"}
      >
        {mostraPausada ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
      </button>
    </>
  );
}
