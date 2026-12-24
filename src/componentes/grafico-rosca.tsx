import "./graficos.css";

export type Fatia = { id: string; nome: string; valor: number; texto: string; cor: string };

const CORES = ["#194c97", "#dbb46a", "#059669", "#5b93dc", "#b4530a"];
const COR_OUTROS = "#94a3b8";
const VAO = 0.8;

/**
 * Dá a cada produto a cor da posição dele no cadastro, para não trocar de cor
 * quando muda o período. O que passa de cinco vira "Outros".
 */
export function montarFatias(
  produtos: { id: string; nome: string; valor: number }[],
  cadastro: string[],
  escrever: (valor: number) => string,
): Fatia[] {
  const comValor = produtos.filter((p) => p.valor > 0);
  const cabem = comValor.length <= CORES.length ? comValor : comValor.slice(0, CORES.length - 1);
  const usadas = new Set<number>();
  const cor = new Map<string, number>();
  for (const p of cabem) {
    const i = cadastro.indexOf(p.id);
    if (i >= 0 && i < CORES.length && !usadas.has(i)) {
      cor.set(p.id, i);
      usadas.add(i);
    }
  }
  for (const p of cabem) {
    if (cor.has(p.id)) continue;
    const livre = CORES.findIndex((_, i) => !usadas.has(i));
    cor.set(p.id, livre);
    usadas.add(livre);
  }
  const fatias = cabem.map((p) => ({ ...p, texto: escrever(p.valor), cor: CORES[cor.get(p.id)!] }));
  const resto = comValor.slice(cabem.length).reduce((s, p) => s + p.valor, 0);
  return resto > 0 ? [...fatias, { id: "outros", nome: "Outros", valor: resto, texto: escrever(resto), cor: COR_OUTROS }] : fatias;
}

/** Parte de cada um no total. A legenda traz os números por escrito. */
export function GraficoRosca({ fatias, total, legendaTotal }: { fatias: Fatia[]; total: string; legendaTotal: string }) {
  const soma = fatias.reduce((s, f) => s + f.valor, 0);
  const partes = fatias.map((f, i) => ({
    ...f,
    parte: soma ? (f.valor / soma) * 100 : 0,
    inicio: soma ? (fatias.slice(0, i).reduce((s, x) => s + x.valor, 0) / soma) * 100 : 0,
  }));
  const vao = partes.length > 1 ? VAO : 0;
  return (
    <div className="@container flex flex-1 flex-col justify-center">
      <div className="flex flex-col items-center gap-x-7 gap-y-5 @sm:flex-row">
        <div className="relative size-44 flex-none">
          <svg viewBox="0 0 120 120" className="grafico-rosca size-full -rotate-90" fill="none" strokeWidth="15" aria-hidden>
            <circle cx="60" cy="60" r="51" stroke="var(--color-ardosia-claro)" />
            {partes.map((p) => (
              <circle
                key={p.id}
                cx="60"
                cy="60"
                r="51"
                pathLength="100"
                stroke={p.cor}
                strokeDasharray={`${Math.max(0.3, p.parte - vao)} 100`}
                strokeDashoffset={-p.inicio}
              >
                <title>{`${p.nome}: ${p.texto}`}</title>
              </circle>
            ))}
          </svg>
          <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-estreita text-xl leading-tight font-semibold">{total}</span>
            <span className="text-sm text-tinta-suave">{legendaTotal}</span>
          </p>
        </div>
        {partes.length > 0 && (
          <ul className="w-full min-w-0 flex-1 divide-y divide-linha">
            {partes.map((p) => (
              <li key={p.id} className="flex items-center gap-2.5 py-2">
                <span className="size-3 flex-none rounded-sm" style={{ background: p.cor }} aria-hidden />
                <span className="min-w-0 flex-1 leading-tight font-medium">{p.nome}</span>
                <span className="text-right leading-tight whitespace-nowrap">
                  <span className="block font-semibold">{p.texto}</span>
                  <span className="block text-sm text-tinta-suave">
                    {p.parte.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
