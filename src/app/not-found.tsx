import Link from "next/link";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto max-w-xl px-6 py-20">
      <h1 className="text-3xl">Página não encontrada</h1>
      <p className="mt-2 mb-6 text-tinta-suave">O endereço pode ter mudado ou estar incompleto.</p>
      <Link href="/" className="botao botao-principal">
        Voltar ao início
      </Link>
    </main>
  );
}
