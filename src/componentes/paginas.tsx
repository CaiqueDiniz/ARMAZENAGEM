import Link from "next/link";

export function Paginas(props: { pagina: number; paginas: number; enderecoDa: (pagina: number) => string }) {
  const { pagina, paginas, enderecoDa } = props;
  if (paginas <= 1) return null;
  return (
    <nav aria-label="Páginas" className="mt-5 flex items-center justify-center gap-5">
      {pagina > 1 && (
        <Link href={enderecoDa(pagina - 1)} className="botao botao-secundario">
          Mais recentes
        </Link>
      )}
      <span>
        Página {pagina} de {paginas}
      </span>
      {pagina < paginas && (
        <Link href={enderecoDa(pagina + 1)} className="botao botao-secundario">
          Mais antigas
        </Link>
      )}
    </nav>
  );
}
