import Image from "next/image";
import logoBunge from "./logo-bunge-branco.png";

/** Logotipo e nome do sistema, para fundo azul. */
export function Marca({ className = "" }: { className?: string }) {
  return (
    <span className={`block font-estreita leading-tight ${className}`}>
      <Image src={logoBunge} alt="Bunge" loading="eager" unoptimized className="h-8 w-auto" />
      <span className="mt-1.5 block text-base">Recebimento de grãos</span>
    </span>
  );
}
